import {createServer} from 'node:http';
import {createReadStream, existsSync} from 'node:fs';
import {mkdir, writeFile, readFile} from 'node:fs/promises';
import {extname, join, resolve} from 'node:path';
import {once} from 'node:events';
import {tmpdir} from 'node:os';
import {launchBrowser} from './launch.mjs';
import {exportGallery} from './export-gallery.mjs';
import {comparePng} from './png-compare.mjs';

const root = resolve(import.meta.dirname, '..');
const fixture = JSON.parse(await readFile(resolve(root, 'tests/fixtures/visual-scenes.json'), 'utf8'));
const dir = resolve(process.env.PREVIEW_DIR || join(root, 'dist/visual-regression'));
const galleryDir = resolve(process.env.SLEEVE_GALLERY_DIR || join(tmpdir(), 'sleeve-gallery-export'));
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

function serve(directory) {
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const relative = url.pathname === '/' ? '/index.html' : url.pathname;
    const file = resolve(directory, '.' + relative);
    if (!file.startsWith(directory) || !existsSync(file)) {
      res.writeHead(404).end('missing');
      return;
    }
    res.writeHead(200, {'content-type': types[extname(file)] || 'application/octet-stream'});
    createReadStream(file).pipe(res);
  });
  return new Promise(resolvePromise => {
    server.listen(0, '127.0.0.1', () => {
      resolvePromise({
        origin: 'http://127.0.0.1:' + server.address().port,
        stop: () => server.close()
      });
    });
  });
}

async function ready(page, origin, viewportName) {
  await page.goto(origin + '/', {waitUntil: 'networkidle'});
  await page.getByLabel('SLEEVE_FIXTURE_GALLERY').waitFor({timeout: 15000});
  if (viewportName === 'wide') {
    await page.getByRole('button', {name: 'Use wide viewport'}).click();
    await page.getByRole('button', {name: 'Use compact viewport'}).waitFor({timeout: 5000});
  }
  await page.evaluate(() => document.fonts.ready);
}

async function capture(browser, origin, viewportName, viewport) {
  const context = await browser.newContext({
    viewport,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
    colorScheme: 'dark'
  });
  const page = await context.newPage();
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  try {
    await ready(page, origin, viewportName);
    const baseline = await page.screenshot({type: 'png'});
    return {context, page, baseline};
  } catch (error) {
    await context.close();
    throw error;
  }
}

async function writeFrame(name, buffer) {
  await writeFile(join(dir, name), buffer);
}

if (fixture.artwork !== 'amber-cover') throw new Error('synthetic artwork required');
if (fixture.clock !== '2026-12-20T00:00:00Z') throw new Error('fixed clock required');

await mkdir(dir, {recursive: true});
if (!existsSync(join(galleryDir, 'index.html'))) {
  await exportGallery(galleryDir);
}

const {origin, stop} = await serve(galleryDir);
const browser = await launchBrowser();
const results = [];
try {
  for (const [name, viewport] of Object.entries(fixture.viewports)) {
    const first = await capture(browser, origin, name, viewport);
    const second = await capture(browser, origin, name, viewport);
    try {
      const clean = comparePng(first.baseline, second.baseline);
      await writeFrame(`${name}-expected.png`, first.baseline);
      await writeFrame(`${name}-current.png`, second.baseline);
      results.push({name: `${name}-clean`, ...clean, accepted: clean.accepted});
      if (!clean.accepted) throw new Error(`${name} clean runs differed`);

      await first.page.getByText('action-play-focused-compact').locator('..').getByRole('button', {name: 'Play Amber'}).evaluate(node => {
        node.style.maxWidth = '48px';
        node.style.overflow = 'hidden';
        node.style.whiteSpace = 'nowrap';
      });
      const clipped = await first.page.screenshot({type: 'png'});
      const clippedDiff = comparePng(first.baseline, clipped);
      await writeFrame(`${name}-clipped.png`, clipped);
      results.push({name: `${name}-clipped-label`, ...clippedDiff, accepted: !clippedDiff.accepted});
      if (clippedDiff.accepted) throw new Error(`${name} clipped label produced no reviewable diff`);

      const focusRun = await capture(browser, origin, name, viewport);
      try {
        await focusRun.page.getByText('action-play-focused-compact').locator('..').getByRole('button', {name: 'Play Amber'}).focus();
        const focused = await focusRun.page.screenshot({type: 'png'});
        await focusRun.page.addStyleTag({content: '*:focus, *:focus-visible { outline: none !important; box-shadow: none !important; border-color: inherit !important; }'});
        await focusRun.page.getByText('action-play-focused-compact').locator('..').getByRole('button', {name: 'Play Amber'}).evaluate(node => {
          node.style.borderColor = 'inherit';
          node.style.borderWidth = '1px';
          node.style.outline = 'none';
        });
        const unfocused = await focusRun.page.screenshot({type: 'png'});
        const focusDiff = comparePng(focused, unfocused);
        await writeFrame(`${name}-focused.png`, focused);
        await writeFrame(`${name}-lost-focus.png`, unfocused);
        results.push({name: `${name}-lost-focus`, ...focusDiff, accepted: !focusDiff.accepted});
        if (focusDiff.accepted) throw new Error(`${name} lost focus indicator produced no reviewable diff`);
      } finally {
        await focusRun.context.close();
      }
    } finally {
      await first.context.close();
      await second.context.close();
    }
  }
} finally {
  await browser.close();
  stop();
}

await writeFile(join(dir, 'results.json'), JSON.stringify({
  clock: fixture.clock,
  artwork: fixture.artwork,
  expiryDays: 7,
  approvalOwner: 'repository-maintainer',
  results: results.map(({diff, ...rest}) => rest)
}, null, 2));

if (results.some(result => !result.accepted)) {
  console.error(results);
  process.exit(1);
}
console.log(results.map(result => `${result.name} ${result.reason} ${result.ratio}`).join('\n'));
