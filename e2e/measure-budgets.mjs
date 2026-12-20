// Synthetic browser budget measurement. Clock progress is not audible output.
import {mkdir, writeFile} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {start} from './library.mjs';
import {launchBrowser} from './launch.mjs';
import {sanitizeEvidence} from './sanitize.mjs';

const args = process.argv.slice(2);
const smoke = args.includes('--smoke');
const startsOnly = args.includes('--starts');
const queueOnly = args.includes('--queue');
const shouldStarts = smoke || startsOnly || (!startsOnly && !queueOnly);
const shouldQueue = smoke || queueOnly || (!startsOnly && !queueOnly);
const startCount = smoke ? 2 : 30;
const queueMs = smoke ? 15000 : 30 * 60 * 1000;
const outFlag = args.indexOf('--out');
const outPath = resolve(outFlag >= 0 ? args[outFlag + 1] : 'dist/preview/playback-budgets.json');

function now() {
  return Math.round(performance.now());
}

async function attachMedia(page) {
  await page.addInitScript(() => {
    window.playedMedia = new Set();
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      window.playedMedia.add(this);
      window.activeMedia = this;
      return play.call(this);
    };
  });
}

async function waitPlaying(page, timeout = 15000) {
  await page.waitForFunction(
    () => {
      const playing = [...(window.playedMedia || [])].find(item => item && !item.paused && item.currentTime > 0);
      const media = playing || window.activeMedia || document.querySelector('#audio');
      if (media) window.activeMedia = media;
      return media && !media.paused && media.currentTime > 0;
    },
    null,
    {timeout}
  );
}

async function startExpo(page, origin) {
  await page.goto(origin, {waitUntil: 'domcontentloaded'});
  await page.getByRole('button', {name: 'Explore your albums', exact: true}).click();
  await page.getByRole('button', {name: 'Explore Juniper Relay, 2 albums', exact: true}).click();
  const started = now();
  await page.getByRole('button', {name: 'Listen to Magnetic Fields by Juniper Relay'}).filter({hasText: '2024'}).click();
  await waitPlaying(page);
  return now() - started;
}

async function startReference(page, origin) {
  await page.goto(origin, {waitUntil: 'domcontentloaded'});
  await page.locator('#libraryBtn').click();
  await page.locator('.albumcard').filter({hasText: 'Magnetic Fields'}).nth(1).waitFor();
  await page.locator('.albumcard').filter({hasText: 'Magnetic Fields'}).nth(1).click();
  await page.locator('#library').waitFor({state: 'hidden'});
  await page.locator('#play').waitFor();
  const started = now();
  await page.locator('#play').click();
  await waitPlaying(page);
  return now() - started;
}

async function warmRestart(page) {
  await page.evaluate(() => {
    const playing = [...(window.playedMedia || [])].find(item => item && !item.paused);
    const media = playing || window.activeMedia || document.querySelector('#audio');
    if (!media) throw new Error('missing media');
    window.activeMedia = media;
    media.pause();
    media.currentTime = 0;
  });
  const started = now();
  await page.evaluate(async () => {
    await window.activeMedia.play();
  });
  await waitPlaying(page);
  return now() - started;
}

async function measureSeek(page) {
  const started = now();
  await page.evaluate(() => {
    const playing = [...(window.playedMedia || [])].find(item => item && !item.paused);
    const media = playing || window.activeMedia || document.querySelector('#audio');
    window.activeMedia = media;
    media.currentTime = Math.min(8, (media.duration || 10) / 3);
  });
  await page.waitForFunction(() => {
    const media = window.activeMedia || document.querySelector('#audio');
    return media && media.currentTime >= 7.5;
  }, null, {timeout: 10000});
  return now() - started;
}

async function measureHandoff(page, surface) {
  const before = await page.evaluate(() => {
    const playing = [...(window.playedMedia || [])].find(item => item && !item.paused);
    const media = playing || window.activeMedia || document.querySelector('#audio');
    return media?.currentSrc || '';
  });
  const started = now();
  if (surface === 'expo') {
    await page.getByRole('button', {name: 'Next ›', exact: true}).click();
  } else {
    await page.locator('#next').click();
  }
  await page.waitForFunction(prev => {
    const media = [...(window.playedMedia || [])].find(item => item && item.currentSrc && item.currentSrc !== prev && !item.paused && item.currentTime > 0)
      || ((window.activeMedia || document.querySelector('#audio'))?.currentSrc !== prev
        ? (window.activeMedia || document.querySelector('#audio'))
        : null);
    if (media) window.activeMedia = media;
    return media && media.currentSrc && media.currentSrc !== prev && !media.paused && media.currentTime > 0;
  }, before, {timeout: 15000});
  return now() - started;
}

async function applyProfile(context, origin, {impaired, enrichment}) {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (impaired && url.pathname.startsWith('/api/stream/')) await delay(400);
    else if (enrichment && url.pathname.startsWith('/api/') && !url.pathname.startsWith('/api/stream/')) await delay(40);
    await route.continue().catch(() => {});
  });
}

async function collectStarts(browser, origin, surface, profile) {
  const coldStarts = [];
  const warmStarts = [];
  const seeks = [];
  const handoffs = [];
  let stallCount = 0;
  for (let i = 0; i < startCount; i++) {
    const context = await browser.newContext({
      viewport: surface === 'reference' ? {width: 1280, height: 800} : {width: 430, height: 880},
      reducedMotion: 'reduce',
      serviceWorkers: 'block'
    });
    await applyProfile(context, origin, profile);
    const page = await context.newPage();
    await attachMedia(page);
    try {
      const cold = surface === 'expo' ? await startExpo(page, origin) : await startReference(page, origin);
      coldStarts.push(cold);
      const warm = await warmRestart(page);
      warmStarts.push(warm);
      seeks.push(await measureSeek(page));
      handoffs.push(await measureHandoff(page, surface));
      const stalled = await page.evaluate(() => window.activeMedia && window.activeMedia.readyState < 3 && !window.activeMedia.paused);
      if (stalled) stallCount += 1;
    } finally {
      await context.close();
    }
    console.log(JSON.stringify({surface, ...profile, sample: i + 1, cold: coldStarts.at(-1), warm: warmStarts.at(-1)}));
  }
  return {coldStarts, warmStarts, seeks, handoffs, stallCount};
}

async function runQueue(browser, origin, surface) {
  const context = await browser.newContext({
    viewport: surface === 'reference' ? {width: 1280, height: 800} : {width: 430, height: 880},
    reducedMotion: 'reduce',
    serviceWorkers: 'block'
  });
  await applyProfile(context, origin, {impaired: false, enrichment: false});
  const page = await context.newPage();
  await attachMedia(page);
  if (surface === 'expo') await startExpo(page, origin);
  else await startReference(page, origin);
  const started = Date.now();
  let stallCount = 0;
  let lastSrc = await page.evaluate(() => window.activeMedia?.currentSrc || '');
  let lastTime = 0;
  let lostQueuePosition = false;
  let duplicatePlayback = false;
  while (Date.now() - started < queueMs) {
    const state = await page.evaluate(() => {
      const playing = [...(window.playedMedia || [])].filter(item => item && !item.paused);
      const media = playing[0] || window.activeMedia || document.querySelector('#audio');
      if (media) window.activeMedia = media;
      return {
        src: media?.currentSrc || '',
        time: media?.currentTime || 0,
        paused: media ? media.paused : true,
        ended: media ? media.ended : false,
        waiting: media ? media.readyState < 3 && !media.paused : false,
        playingCount: playing.length
      };
    });
    if (state.waiting) stallCount += 1;
    if (state.playingCount > 1) duplicatePlayback = true;
    if (state.src && lastSrc && state.src === lastSrc && state.time + 1 < lastTime && !state.paused) {
      lostQueuePosition = true;
    }
    if (state.ended || (state.paused && state.time > 0 && Date.now() - started > 2000)) {
      if (surface === 'expo') {
        const next = page.getByRole('button', {name: 'Next ›', exact: true});
        if (await next.count()) await next.click().catch(() => {});
      } else {
        await page.locator('#next').click().catch(() => {});
      }
      await waitPlaying(page).catch(() => {});
    }
    lastSrc = state.src || lastSrc;
    lastTime = state.time;
    await delay(1000);
  }
  const elapsed = Date.now() - started;
  await context.close();
  return {queueMs: elapsed, stallCount, lostQueuePosition, duplicatePlayback, surface};
}

const browser = await launchBrowser();
const report = {
  revision: process.env.SLEEVE_BUDGET_REVISION || null,
  deviceClass: 'linux-x64-headless-chromium',
  clock: 'performance.now',
  capturedOutput: false,
  smoke,
  startCount,
  profiles: [],
  queues: []
};

try {
  const {urls, stop} = await start();
  try {
    const surfaces = [
      {name: 'reference', origin: urls.reference},
      {name: 'expo', origin: urls.expo}
    ];
    const profiles = [
      {healthy: true, impaired: false, enrichment: false},
      {healthy: true, impaired: false, enrichment: true},
      {healthy: false, impaired: true, enrichment: false},
      {healthy: false, impaired: true, enrichment: true}
    ];
    if (shouldStarts) {
      for (const surface of surfaces) {
        for (const profile of profiles) {
          const samples = await collectStarts(browser, surface.origin, surface.name, profile);
          report.profiles.push({
            name: `${surface.name}-${profile.impaired ? 'impaired' : 'healthy'}-enrichment-${profile.enrichment ? 'on' : 'off'}`,
            surface: surface.name,
            impaired: profile.impaired,
            enrichment: profile.enrichment,
            capturedOutput: false,
            audibleGap: 'clock-only',
            ...samples
          });
        }
      }
    }
    if (shouldQueue) {
      report.queues.push(await runQueue(browser, urls.reference, 'reference'));
    }
  } finally {
    stop();
  }
} finally {
  await browser.close();
}

await mkdir(dirname(outPath), {recursive: true});
await writeFile(outPath, JSON.stringify(sanitizeEvidence(report), null, 2));
console.log(JSON.stringify({wrote: outPath, profiles: report.profiles.length, queues: report.queues.length}));
