import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {mkdir, readFile, stat, writeFile} from 'node:fs/promises';
import {extname, join, resolve, sep} from 'node:path';
import {execFileSync} from 'node:child_process';
import {exportGallery} from './export-gallery.mjs';
import {launchBrowser} from './launch.mjs';
import {comparePng} from './png-compare.mjs';
import {measureHardwareGeometry} from './hardware-geometry.mjs';

const root = resolve(import.meta.dirname, '..');
const registry = JSON.parse(await readFile(join(root, 'tests/fixtures/visual-scenes.json'), 'utf8'));
const {hardware, viewports} = registry;
assert.deepEqual(hardware.masks, [], 'hardware controls, typography and focus must remain unmasked');
assert.equal(registry.artwork, 'amber-cover');
assert.deepEqual(hardware.scenes.map(scene => scene.name), ['resting', 'focused', 'pressed', 'missing-data', 'long-title', 'enlarged-text']);
const output = resolve(process.env.PREVIEW_DIR || join(root, 'dist/hardware-scenes'));
const gallery = join(root, 'dist/hardware-gallery');
await mkdir(output, {recursive: true});
await exportGallery(gallery); // Always build this revision; never reuse stale exports.
const types = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.ico': 'image/x-icon', '.ttf': 'font/ttf'};
const server = createServer(async (req, res) => {
  const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
  const file = resolve(gallery, '.' + (pathname === '/' ? '/index.html' : pathname));
  if (!file.startsWith(gallery + sep) || !(await stat(file).catch(() => null))?.isFile()) {
    res.writeHead(404).end(); return;
  }
  res.writeHead(200, {'content-type': types[extname(file)] || 'application/octet-stream'});
  createReadStream(file).pipe(res);
});
await new Promise(resolvePromise => server.listen(0, '127.0.0.1', resolvePromise));
const origin = 'http://127.0.0.1:' + server.address().port;
let browser;
const results = [];
const report = {
  revision: execFileSync('git', ['rev-parse', 'HEAD'], {cwd: root, encoding: 'utf8'}).trim(),
  workingTreeDirty: Boolean(execFileSync('git', ['status', '--porcelain'], {cwd: root, encoding: 'utf8'}).trim()),
  platform: process.platform, artwork: registry.artwork, clock: registry.clock,
  discAngle: hardware.discAngle, audioDbfs: hardware.audioDbfs, visualDrive: hardware.visualDrive,
  masks: [], expiryDays: 7, approvalOwner: 'repository-maintainer', results,
};

async function capture(scene, viewport) {
  const context = await browser.newContext({viewport, deviceScaleFactor: 1, reducedMotion: 'reduce',
    colorScheme: 'dark', locale: 'en-US', timezoneId: 'UTC', serviceWorkers: 'block'});
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await context.addInitScript(({scene, clock}) => {
      window.__SLEEVE_HARDWARE_SCENE__ = scene;
      const NativeDate = Date;
      window.Date = class extends NativeDate {
        constructor(...args) { super(...(args.length ? args : [clock])); }
        static now() { return clock; }
      };
    }, {scene: {...scene, discAngle: hardware.discAngle, audioDbfs: hardware.audioDbfs, visualDrive: hardware.visualDrive}, clock: Date.parse(registry.clock)});
    const page = await context.newPage();
    await page.goto(origin, {waitUntil: 'networkidle'});
    await page.getByTestId('hardware-frame').waitFor();
    await page.evaluate(() => document.fonts.ready);
    // Emulate text enlargement without changing the viewport or scaling hit targets.
    if (scene.textScale !== 1) await page.evaluate(scale => {
      const nodes = [...document.querySelectorAll('[data-testid="hardware-frame"] *')]
        .filter(el => !(el instanceof SVGElement) && [...el.childNodes].some(n => n.nodeType === Node.TEXT_NODE && n.textContent.trim()))
        .map(el => ({el, size: parseFloat(getComputedStyle(el).fontSize), line: parseFloat(getComputedStyle(el).lineHeight)}));
      for (const {el, size, line} of nodes) {
        el.style.fontSize = size * scale + 'px';
        if (Number.isFinite(line)) el.style.lineHeight = line * scale + 'px';
      }
    }, scene.textScale);
    const action = page.getByTestId('hardware-action').getByRole('button');
    if (scene.name === 'focused') {
      await action.focus();
      await page.waitForFunction(() => getComputedStyle(document.activeElement).borderTopWidth === '2px');
    }
    if (scene.name === 'pressed') {
      await action.scrollIntoViewIfNeeded();
      const rect = await action.boundingBox();
      await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
      await page.mouse.down();
      await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-testid="hardware-action"] [role="button"]')).opacity === '0.72');
    }
    assert.equal(await page.getByTestId('hardware-disc').getAttribute('data-angle'), String(hardware.discAngle));
    assert.deepEqual(await page.getByTestId('hardware-reading').allTextContents(), scene.missing ? ['Unavailable', 'Unavailable'] : ['-18 dBFS', '65%']);
    const geometry = await page.evaluate(measureHardwareGeometry);
    const image = await page.screenshot({fullPage: true, animations: 'disabled'});
    if (!geometry.accepted) {
      await writeFile(join(output, `hardware-${viewport.width}-${scene.name}-geometry-failed.png`), image);
      report.failure = {scene: scene.name, viewport, geometry};
    }
    assert.ok(geometry.accepted, JSON.stringify(geometry));
    return {context, page, image, geometry};
  } catch (error) { await context.close(); throw error; }
}

try {
  browser = await launchBrowser();
  report.browser = browser.version();
  for (const [viewportName, viewport] of Object.entries(viewports)) {
    for (const scene of hardware.scenes) {
      const name = `${viewportName}-${scene.name}`;
      const first = await capture(scene, viewport);
      let second;
      try {
        second = await capture(scene, viewport);
        const {diff, ...comparison} = comparePng(first.image, second.image);
        await writeFile(join(output, `hardware-${name}-expected.png`), first.image);
        await writeFile(join(output, `hardware-${name}-current.png`), second.image);
        assert.ok(comparison.accepted, `${name}: clean runs differ`);
        const result = {name, runs: 2, geometry: first.geometry, secondGeometry: second.geometry, comparison};
        results.push(result);
        if (scene.name === 'resting') {
          const row = first.page.getByTestId('hardware-row');
          const original = await row.getAttribute('style');
          try {
            await row.evaluate(el => { el.style.height = '20px'; el.style.overflow = 'hidden'; });
            const rejected = await first.page.evaluate(measureHardwareGeometry);
            await writeFile(join(output, `hardware-${name}-clipped.png`), await first.page.screenshot({fullPage: true}));
            assert.equal(rejected.accepted, false, 'clipped row must fail geometry');
            assert.ok(rejected.violations.some(reason => reason.startsWith('clipped vertically:')));
            result.clippingDrill = rejected;
          } finally {
            await row.evaluate((el, value) => value === null ? el.removeAttribute('style') : el.setAttribute('style', value), original);
          }
          result.restored = await first.page.evaluate(measureHardwareGeometry);
          assert.ok(result.restored.accepted, 'removing clipping mutation must restore passing geometry');
        }
        console.log(JSON.stringify({name, runs: 2, geometry: 'passed', comparison: comparison.reason,
          changedPixels: comparison.changed, clippingDrill: result.clippingDrill ? 'rejected then restored' : undefined}));
      } finally {
        await first.context.close();
        await second?.context.close();
      }
    }
  }
  assert.equal(results.length, 12);
  report.passed = true;
} finally {
  await browser?.close();
  await new Promise(resolvePromise => server.close(resolvePromise));
  await writeFile(join(output, 'hardware-results.json'), JSON.stringify(report, null, 2) + '\n');
}
