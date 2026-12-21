// Keep only numeric checkpoints and allowlisted build/environment fields in the review copy.
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { nearestRank } from '../scripts/playback-budgets.mjs';
import { summarize } from './soak-metrics.mjs';

const columns = ['elapsedMs', 'mediaMs', 'plays', 'handoffs', 'queueTracks', 'covers', 'cacheBytes', 'jsHeapBytes', 'workers'];
const nonNegative = value => Number.isFinite(value) && value >= 0;

function check(condition) {
  if (!condition) throw Error('Invalid, incomplete or mismatched synthetic performance evidence');
}

function identity(run) {
  const { sourceRevision, artifactDigest, environment: env } = run;
  check(run.schema === 1 && run.surface === 'reference' && run.dirty === false);
  check(typeof sourceRevision === 'string' && typeof artifactDigest === 'string');
  check(/^[a-f0-9]{40}$/.test(sourceRevision) && /^sha256:[a-f0-9]{64}$/.test(artifactDigest));
  check(env?.physical === false && env.mode === 'headless-chromium-software'
    && env.energy === null && env.thermal === null && env.audibleFailures === null);
  check(typeof env.browser === 'string' && /^\d+(\.\d+){1,4}$/.test(env.browser) && ['win32', 'darwin', 'linux'].includes(env.platform)
    && ['x64', 'arm64'].includes(env.arch));
  return {
    sourceRevision, artifactDigest, surface: 'reference',
    environment: { browser: env.browser, platform: env.platform, arch: env.arch, mode: env.mode,
      physical: false, thermal: null, energy: null, audibleFailures: null },
  };
}

// Lower envelope over successive 180 s blocks after the first minute. Growth is a signal to
// repeat a matched control, not a leak diagnosis or a device-wide memory measurement.
function increasingAfterWarmup(trace, key) {
  const minima = [60, 240, 420].map(start =>
    Math.min(...trace.filter(p => p.elapsedMs >= start * 1000 && p.elapsedMs < (start + 180) * 1000)
      .map(p => p[key])));
  if (minima.some(n => !Number.isFinite(n))) return null;
  return minima[0] < minima[1] && minima[1] < minima[2];
}

function compact(run) {
  const { trace, profile: { viewport, network, effects, duration } } = run;
  check(['desktop', 'phone', 'tablet'].includes(viewport) && ['healthy', 'impaired'].includes(network)
    && ['off', 'visuals', 'enrichment', 'both'].includes(effects) && ['baseline', 'warm'].includes(duration));
  check(run.terminalWait === undefined || typeof run.terminalWait === 'boolean');
  const dimensions = { desktop: [1280, 800], phone: [390, 844], tablet: [768, 1024] };
  check(run.profile.width === dimensions[viewport][0] && run.profile.height === dimensions[viewport][1]);
  const seconds = duration === 'warm' ? 600 : 60;
  check(trace.length === seconds + 1 && trace.every((point, i) =>
    columns.every(key => nonNegative(point[key])) && typeof point.paused === 'boolean'
      && (!i || point.elapsedMs >= trace[i - 1].elapsedMs)));
  check(run.elapsedMs >= seconds * 1000 && trace.at(-1).elapsedMs <= run.elapsedMs);
  check(['frames', 'missed', 'errors', 'mediaErrors', 'stalls', 'stalledMs', 'zeroMsWaits', 'handoffs',
    'contextRequests', 'peakWorkers', 'elapsedMs'].every(key => nonNegative(run[key])));
  check(typeof run.fluid === 'boolean' && (run.frames === 0 ? run.p95FrameMs === null : nonNegative(run.p95FrameMs)));
  check([run.startup, ...run.switches].every(s => nonNegative(s.selectToAdvanceMs) && nonNegative(s.playToAdvanceMs)));
  const summary = summarize(run);
  const growth = {
    heap: increasingAfterWarmup(trace, 'jsHeapBytes'),
    cache: increasingAfterWarmup(trace, 'cacheBytes'),
  };
  return {
    viewport, network, effects, duration,
    ...summary,
    frames: run.frames, missed: run.missed,
    startupMs: run.startup.playToAdvanceMs,
    switchP95Ms: nearestRank(run.switches.map(s => s.selectToAdvanceMs), 95),
    contextRequests: run.contextRequests, peakWorkers: run.peakWorkers,
    stalledMs: run.stalledMs, zeroMsWaits: run.zeroMsWaits, terminalWait: run.terminalWait ?? null, growth,
    samples: trace.filter((_, i) => i % (seconds === 600 ? 60 : 15) === 0)
      .map(point => columns.map(key => point[key])),
  };
}

export function buildReport(runs) {
  check(runs.length > 0);
  const matched = identity(runs[0]);
  const seen = new Set();
  const profiles = runs.map(run => {
    check(JSON.stringify(identity(run)) === JSON.stringify(matched));
    const { viewport, network, effects, duration } = run.profile;
    const key = [viewport, network, effects, duration].join('/');
    check(!seen.has(key));
    seen.add(key);
    return compact(run);
  });
  return { schema: 1, ...matched, columns, profiles };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const runs = await Promise.all(process.argv.slice(2).map(async file => JSON.parse(await readFile(file, 'utf8'))));
  const report = buildReport(runs);
  const compactRows = JSON.stringify(report, null, 2).replace(/\[[\s\d,.]+\]/g, row => row.replace(/\s/g, ''));
  await writeFile('dist/soak/review.json', compactRows + '\n');
  if (report.profiles.some(p => p.disruptions.length)) process.exitCode = 1;
}
