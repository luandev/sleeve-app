import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

const observations = {
  browse: 'Persistent filter, edition selection and sourced credits',
  playback: 'Three distinct artists after ten seconds, seek, skip and missing stream recovery',
  settings: 'Keyboard volume, Studio mapping reset and per-track palette restoration',
  context: 'Credits unavailable while the original track keeps playing',
  reference: 'Library, mapping reset, stream recovery and Escape dismissal',
  response: 'Nonzero signal reaches fluid surface and two media levels overlap then settle',
};
export const requiredJourneys = Object.keys(observations);
const validity = 7 * 24 * 60 * 60 * 1000;
const missing = [
  'Captured output across a handoff, audible gap and clipping',
  'Physical Android and iOS lock, repeated album boundaries, calls, Bluetooth and headset removal',
  'Physical TV remote and assistive technology navigation',
];
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

// Hash names and bytes independently of checkout path, traversal order and timestamps.
export async function artifactDigest(root) {
  const files = [];
  async function visit(prefix) {
    for (const item of await readdir(join(root, prefix), { withFileTypes: true })) {
      const name = prefix + item.name;
      if (item.isDirectory()) await visit(name + '/');
      else if (item.isFile()) files.push([name, sha256(await readFile(join(root, name)))]);
      else throw Error('Unexpected web artifact entry');
    }
  }
  await visit('');
  if (!files.some(([name]) => name === 'index.html')) throw Error('Missing web entrypoint');
  files.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  return 'sha256:' + sha256(JSON.stringify(files));
}

export async function currentCandidate() {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
  const sourceRevision = git('rev-parse', 'HEAD');
  if (git('status', '--porcelain') || (process.env.GITHUB_SHA && process.env.GITHUB_SHA !== sourceRevision))
    throw Error('Journey evidence requires a clean checkout of the expected revision');
  const run = process.env.GITHUB_ACTIONS === 'true'
    ? process.env.GITHUB_RUN_ID + '/' + process.env.GITHUB_RUN_ATTEMPT : 'local';
  return {
    sourceRevision, run,
    expo: await artifactDigest('apps/listener/dist'),
    reference: await artifactDigest('public'),
  };
}

export function profile(name) {
  const wide = ['reference', 'settings', 'immersive-wide'].includes(name);
  return {
    surface: name === 'reference' ? 'reference' : 'expo',
    viewport: wide ? { width: 1280, height: 800 } : { width: 430, height: 880 },
    reducedMotion: name === 'response' ? 'no-preference' : 'reduce',
  };
}

function row(candidate, name, pass, assertions) {
  const environment = profile(name);
  return {
    name, pass, ...environment,
    sourceRevision: candidate.sourceRevision,
    artifactDigest: candidate[environment.surface],
    kind: 'synthetic-browser-assertions',
    expected: observations[name],
    result: assertions === 'passed' ? 'pass' : 'fail',
    missingObservation: assertions === 'passed' ? 'Audible and physical behavior unmeasured' : 'Incomplete browser assertions',
  };
}

export function journeyMatrix(candidate, browser, results, startedAt) {
  return {
    schema: 1, candidate, startedAt,
    expiresAt: new Date(Date.parse(startedAt) + validity).toISOString(),
    platform: { browser, os: process.platform, fixture: 'WAV PCM 16-bit mono 16 kHz' },
    limits: { recording: 'Separate advisory video', decodedContinuity: 'missing', physical: 'missing', missing: [...missing] },
    // No arbitrary Playwright text, error bodies, screenshots or local paths.
    journeys: results.map(({ name, pass, assertions }) => row(candidate, name, pass, assertions)),
  };
}

function validIdentity({ sourceRevision, run, expo, reference }) {
  return /^[a-f0-9]{40}$/.test(sourceRevision) && /^(local|[1-9]\d*\/[1-9]\d*)$/.test(run) &&
    [expo, reference].every(value => /^sha256:[a-f0-9]{64}$/.test(value));
}

// Always compare to a separately supplied candidate. Never use the report as its own expectation.
export function verifyJourneys(matrix, expected, now = Date.now()) {
  if (!validIdentity(expected) || !isDeepStrictEqual(matrix?.candidate, expected))
    throw Error('Wrong journey revision, artifact or run');
  const start = Date.parse(matrix.startedAt);
  if (!Number.isFinite(now) || !Number.isFinite(start) || start > now || now >= start + validity ||
      new Date(start).toISOString() !== matrix.startedAt || new Date(start + validity).toISOString() !== matrix.expiresAt)
    throw Error('Stale or invalid journey evidence');
  if (!/^Chromium \d+(?:\.\d+){1,3}$/.test(matrix.platform?.browser) ||
      !['win32', 'darwin', 'linux'].includes(matrix.platform?.os))
    throw Error('Invalid browser environment');
  const required = requiredJourneys.flatMap(name => [1, 2].map(pass => ({ name, pass, assertions: 'passed' })));
  const template = journeyMatrix(expected, matrix.platform.browser, required, matrix.startedAt);
  template.platform.os = matrix.platform.os;
  if (!Array.isArray(matrix.journeys) || matrix.journeys.length !== required.length)
    throw Error('Missing or unexpected journey evidence');
  for (const [i, expectedRow] of template.journeys.entries()) {
    if (!isDeepStrictEqual(matrix.journeys[i], expectedRow))
      throw Error('Incomplete journey: ' + expectedRow.name + ' pass ' + expectedRow.pass);
  }
  if (!isDeepStrictEqual(matrix, template)) throw Error('Unexpected journey metadata');
}

// Exercise the exact verification path on a copy, never change the recorded run.
export function rejectionDrill(matrix, candidate, now = Date.now()) {
  verifyJourneys(matrix, candidate, now);
  const simulated = structuredClone(matrix);
  const playback = simulated.journeys.find(r => r.name === 'playback' && r.pass === 2);
  playback.result = 'fail';
  playback.missingObservation = 'Incomplete browser assertions';
  const cases = [
    ['failed-playback', simulated, now, 'Incomplete journey: playback pass 2'],
    ['expired-matrix', matrix, Date.parse(matrix.expiresAt), 'Stale or invalid journey evidence'],
    ...['screenshot', 'media-clock'].map(kind => {
      const substitute = structuredClone(matrix);
      substitute.journeys.find(r => r.name === 'playback' && r.pass === 2).kind = kind;
      return [kind, substitute, now, 'Incomplete journey: playback pass 2'];
    }),
  ];
  const challenges = [];
  for (const [name, report, at, expected] of cases) {
    try {
      verifyJourneys(report, candidate, at);
    } catch (error) {
      if (error.message !== expected) throw error;
      challenges.push({ name, decision: 'hold', reason: error.message });
      continue;
    }
    throw Error('Invalid journey evidence passed verification: ' + name);
  }
  return { simulation: true, candidate, injected: playback, decision: 'hold',
    reason: challenges[0].reason, challenges };
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const path = process.argv[2];
  if (!path) throw Error('Provide the journey matrix JSON path');
  const matrix = JSON.parse(await readFile(path, 'utf8'));
  verifyJourneys(matrix, await currentCandidate());
  console.log('Verified current browser assertions. Audible continuity and physical evidence remain pending.');
}
