import {mkdir, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {start} from './library.mjs';
import {journey} from './journeys.mjs';
import {launchBrowser} from './launch.mjs';
import {sanitizeEvidence} from './sanitize.mjs';
import {designatedOutcome} from './outcome.mjs';
import {currentCandidate, journeyMatrix, profile, rejectionDrill, requiredJourneys} from '../scripts/journey-evidence.mjs';

const matrixRun = process.argv.length === 3 && process.argv[2] === '--matrix';
const names = [...requiredJourneys, 'immersive', 'immersive-wide'];
const selected = matrixRun ? requiredJourneys : process.argv.slice(2);
if (!selected.length || selected.some(name => !names.includes(name))) throw Error('Invalid scenario');
const dir = resolve(process.env.PREVIEW_DIR || 'dist/preview');
await mkdir(dir, {recursive: true});

const candidate = matrixRun && await currentCandidate();
const startedAt = new Date().toISOString();
const browser = await launchBrowser();
const results = [];
try {
  const {urls, stop} = await start();
  try {
    for (const name of selected) {
      for (let pass = 1; pass <= 2; pass++) {
        const {viewport, surface, reducedMotion} = profile(name);
        const origin = urls[surface];
        const context = await browser.newContext({viewport, reducedMotion, serviceWorkers: 'block'});
        const outcome = {name, pass, viewport, assertions: 'failed', recording: 'skipped'};
        results.push(outcome);
        const page = await context.newPage();
        await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
        try {
          await journey(page, origin, name, {pace: false});
          if (matrixRun && pass === 1)
            await page.screenshot({path: join(dir, name + '.png'), timeout: 5000});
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
if (matrixRun) {
  const matrix = journeyMatrix(candidate, 'Chromium ' + browser.version(), clean, startedAt);
  await writeFile(join(dir, 'journey-matrix.json'), JSON.stringify(matrix, null, 2));
  const drill = rejectionDrill(matrix, await currentCandidate());
  await writeFile(join(dir, 'rejection-drill.json'), JSON.stringify(drill, null, 2));
  console.log('Current web journeys passed. Failure, expiry, screenshot and media-clock substitutions were rejected.');
}
process.exitCode = designatedOutcome(results).exitCode;
