import {mkdir, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {start} from './library.mjs';
import {journey} from './journeys.mjs';
import {launchBrowser} from './launch.mjs';
import {sanitizeEvidence} from './sanitize.mjs';
import {designatedOutcome} from './outcome.mjs';

const names = ['browse', 'context', 'settings', 'playback', 'reference', 'immersive', 'immersive-wide'];
const selected = process.argv.slice(2);
if (!selected.length || selected.some(name => !names.includes(name))) throw Error('Invalid scenario');
const dir = resolve(process.env.PREVIEW_DIR || 'dist/preview');
await mkdir(dir, {recursive: true});

const browser = await launchBrowser();
const results = [];
try {
  const {urls, stop} = await start();
  try {
    for (const name of selected) {
      for (let pass = 1; pass <= 2; pass++) {
        const wide = ['reference', 'settings', 'immersive-wide'].includes(name);
        const viewport = wide ? {width: 1280, height: 800} : {width: 430, height: 880};
        const origin = wide && name === 'reference' ? urls.reference : urls.expo;
        const context = await browser.newContext({viewport, reducedMotion: 'reduce', serviceWorkers: 'block'});
        const outcome = {name, pass, viewport, assertions: 'failed', recording: 'skipped'};
        results.push(outcome);
        const page = await context.newPage();
        await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
        try {
          await journey(page, origin, name, {pace: false});
          outcome.assertions = 'passed';
        } catch (error) {
          outcome.error = sanitizeEvidence(String(error.message || error).slice(0, 600));
          console.error(name, pass, outcome.error);
          await page.screenshot({path: join(dir, name + '-' + pass + '.png'), timeout: 3000}).catch(() => {});
        } finally {
          await context.close();
        }
        console.log(outcome);
      }
    }
  } finally {
    stop();
  }
} finally {
  await browser.close();
}

const clean = sanitizeEvidence(results);
await writeFile(join(dir, 'journeys.json'), JSON.stringify(clean, null, 2));
process.exitCode = designatedOutcome(results).exitCode;
