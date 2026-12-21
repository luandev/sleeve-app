import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {start} from './library.mjs';
import {launchBrowser} from './launch.mjs';
import {longTrackTitle, missingCoverAlbum} from '../apps/listener/tests/track-row-fixture.mjs';

const browser = await launchBrowser();
const {urls, stop} = await start();
const evidenceDir = process.env.TRACK_ROW_EVIDENCE || 'dist/track-row-evidence';
await mkdir(evidenceDir, {recursive: true});
try {
  for (const width of [320, 1311]) {
    const page = await browser.newPage({viewport: {width, height: 900}, reducedMotion: 'reduce'});
    try {
      await page.addInitScript(() => {
        window.trackRowPlays = 0;
        const play = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function () { window.trackRowPlays++; return play.call(this); };
      });
      await page.goto(urls.expo);
      await page.getByRole('button', {name: 'Explore your albums'}).click();
      await page.getByRole('button', {name: 'Explore Cloud Loom, 1 album'}).click();
      await page.getByRole('button', {name: `Listen to ${missingCoverAlbum} by Cloud Loom`}).click();
      const inspect = page.getByRole('button', {name: `Inspect ${longTrackTitle}, disc 1, playing`});
      await inspect.waitFor();
      const play = page.getByRole('button', {name: `Play ${longTrackTitle}, disc 1`});
      await inspect.scrollIntoViewIfNeeded();
      const geometry = await inspect.evaluate(el => {
        const title = [...el.querySelectorAll('*')].find(node => node.textContent === el.getAttribute('aria-label')?.slice(8).replace(/, disc 1, playing$/, '') && node.children.length === 0);
        const r = el.getBoundingClientRect();
        const t = title?.getBoundingClientRect();
        return {row: {left: r.left, right: r.right}, title: t && {width: t.width, height: t.height}, scroll: document.documentElement.scrollWidth};
      });
      const action = await play.boundingBox();
      assert.ok(geometry.title && geometry.title.width >= 65 && geometry.title.height <= 50, JSON.stringify(geometry));
      assert.ok(action && action.width >= 44 && action.height >= 44 && action.x + action.width <= width, JSON.stringify(action));
      assert.ok(geometry.row.left >= 0 && geometry.row.right <= width && geometry.scroll <= width, JSON.stringify(geometry));
      for (const name of [width < 600 ? 'Library' : 'Browse records', 'Immersive', 'Settings', '‹ Previous', 'Ⅱ Pause', 'Stop', 'Next ›']) {
        const box = await page.getByRole('button', {name, exact: true}).boundingBox();
        assert.ok(box && box.width >= 44 && box.height >= 44 && box.x >= 0 && box.x + box.width <= width, `${name}: ${JSON.stringify(box)}`);
      }
      assert.equal(await inspect.getByText('0:30', {exact: true}).count(), 1);
      assert.equal(await inspect.getByText('Playing', {exact: true}).count(), 1);
      assert.equal(await page.getByText('Cover unavailable', {exact: true}).count(), 1);
      const before = await page.evaluate(() => window.trackRowPlays);
      await page.getByRole('button', {name: 'Inspect Paper Satellites (Original), disc 1'}).click();
      assert.equal(await page.evaluate(() => window.trackRowPlays), before, 'inspection must not start playback');
      await page.screenshot({path: join(evidenceDir, `row-${width}.png`)});
      await page.getByRole('button', {name: 'Play Paper Satellites (Original), disc 1'}).click();
      await page.getByRole('button', {name: 'Inspect Paper Satellites (Original), disc 1, playing'}).waitFor();
      console.log(JSON.stringify({width, geometry, action, inspectionPlayCalls: 0}));
    } finally { await page.close(); }
  }
} finally { stop(); await browser.close(); }
