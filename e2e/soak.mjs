// Drive the existing browser reference through a synthetic, loopback-only listening session.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { launchBrowser } from './launch.mjs';
import { start } from './library.mjs';
import { sanitizeEvidence } from './sanitize.mjs';
import { observeSession, summarize } from './soak-metrics.mjs';

const { values } = parseArgs({ options: {
  duration: { type: 'string', default: 'baseline' },
  viewport: { type: 'string', default: 'desktop' },
  effects: { type: 'string', default: 'off' },
  network: { type: 'string', default: 'healthy' },
} });
const { duration, viewport, effects, network } = values;
const viewports = {
  desktop: { width: 1280, height: 800 },
  tablet: { width: 768, height: 1024 },
  phone: { width: 390, height: 844 },
};
const lengths = { smoke: 10, baseline: 60, warm: 600 };
if (!Object.hasOwn(viewports, viewport) || !Object.hasOwn(lengths, duration)
  || !['off', 'visuals', 'enrichment', 'both'].includes(effects)
  || !['healthy', 'impaired'].includes(network)) {
  throw Error('Unknown profile. See docs/features/performance-soak.md.');
}
const seconds = lengths[duration];
const visuals = effects === 'visuals' || effects === 'both';
const enrichment = effects === 'enrichment' || effects === 'both';
const profile = { duration, viewport, ...viewports[viewport], effects, network };
const output = 'dist/soak/' + [viewport, network, effects, duration].join('-') + '.json';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
async function referenceDigest() {
  const files = await readdir('public', { recursive: true, withFileTypes: true });
  const names = files.filter(f => f.isFile()).map(f =>
    resolve(f.parentPath, f.name).slice(resolve('public').length + 1).replaceAll('\\', '/')).sort();
  const entries = await Promise.all(names.map(async name => [name, sha(await readFile('public/' + name))]));
  return 'sha256:' + sha(JSON.stringify(entries));
}

async function playAlbum(page, index) {
  await page.locator('#libraryBtn').click();
  const card = page.locator('.albumcard').nth(index);
  await card.waitFor();
  const selected = performance.now();
  await card.click();
  await page.locator('#library').waitFor({ state: 'hidden' });
  const started = performance.now();
  await page.locator('#play').click();
  await page.waitForFunction(() => {
    const media = document.querySelector('#audio');
    return !media.paused && media.currentTime > 0;
  });
  const end = performance.now();
  return { selectToAdvanceMs: Math.round(end - selected), playToAdvanceMs: Math.round(end - started) };
}

async function measure(browser, origin) {
  const context = await browser.newContext({
    viewport: viewports[viewport],
    reducedMotion: visuals ? 'no-preference' : 'reduce',
    serviceWorkers: 'block',
  });
  let contextRequests = 0;
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (/^\/api\/(v1\/context\/|card-status$)/.test(url.pathname)) {
      if (!enrichment) return route.fulfill({ status: 503, json: {} });
      contextRequests++;
    }
    if (url.pathname.startsWith('/api/stream/')) {
      if (network === 'impaired') await delay(400);
    } else if (enrichment && url.pathname.startsWith('/api/')) await delay(40);
    await route.continue().catch(() => {});
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  let errors = 0, peakWorkers = 0;
  page.on('pageerror', () => errors++);
  page.on('worker', () => { peakWorkers = Math.max(peakWorkers, page.workers().length); });
  const cdp = await context.newCDPSession(page);
  await page.goto(origin, { waitUntil: 'domcontentloaded' });
  const startup = await playAlbum(page, 1);
  await page.evaluate(observeSession);
  const trace = [], switches = [];
  const started = performance.now();
  const cycle = seconds === 10 ? 8 : 45;
  let album = 1;
  for (let tick = 0; tick <= seconds; tick++) {
    await delay(Math.max(0, started + tick * 1000 - performance.now()));
    const offset = tick % cycle;
    if (tick > 0 && tick < seconds && (tick + 2 < seconds || offset === 0)) {
      if (offset === 1 || offset === 3) await page.locator('#notesButton').click();
      if (offset === 4 || offset === 6) {
        await page.evaluate(type => window.dispatchEvent(
          new PageTransitionEvent(type, { persisted: true })), offset === 4 ? 'pagehide' : 'pageshow');
      }
      if (offset === 0) {
        album = (album + 1) % 5;
        switches.push(await playAlbum(page, album));
      }
    }
    const sample = await page.evaluate(() => window.readSoak());
    const heap = await cdp.send('Runtime.getHeapUsage');
    trace.push({ ...sample, jsHeapBytes: heap.usedSize, workers: page.workers().length });
  }
  const metrics = await page.evaluate(() => window.finishSoak());
  return { profile, startup, switches, contextRequests, peakWorkers, errors, trace, ...metrics };
}

const sourceRevision = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const dirty = !!execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trim();
const artifactDigest = await referenceDigest();
const browser = await launchBrowser();
try {
  const { urls, stop } = await start();
  try {
    const measurement = await measure(browser, urls.reference);
    const report = {
      schema: 1, sourceRevision, dirty, artifactDigest, surface: 'reference',
      environment: { browser: browser.version(), platform: process.platform, arch: process.arch,
        mode: 'headless-chromium-software', physical: false, thermal: null, energy: null, audibleFailures: null },
      ...measurement,
      summary: summarize(measurement),
    };
    await mkdir('dist/soak', { recursive: true });
    await writeFile(output, JSON.stringify(sanitizeEvidence(report), null, 2) + '\n');
    console.log(JSON.stringify({ output, ...report.summary }));
    if (report.summary.disruptions.length) process.exitCode = 1;
  } finally {
    stop();
  }
} finally {
  await browser.close();
}
