import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { artifactDigest, journeyMatrix, rejectionDrill, requiredJourneys, verifyJourneys } from '../scripts/journey-evidence.mjs';

const build = {
  sourceRevision: 'a'.repeat(40), run: '1234/2',
  expo: 'sha256:' + 'b'.repeat(64), reference: 'sha256:' + 'c'.repeat(64),
};
const started = '2026-01-01T00:00:00.000Z';
const now = Date.parse(started) + 60000;
const outcomes = requiredJourneys.flatMap(name => [1, 2].map(pass => ({
  name, pass, assertions: 'passed', recording: 'skipped', error: 'private error body',
})));
const report = () => journeyMatrix(build, 'Chromium 141.0.0.0', outcomes, started);

test('browser evidence binds two passes on each surface without exporting raw error details', () => {
  const matrix = report();
  verifyJourneys(matrix, build, now);
  assert.equal(matrix.journeys.length, 12);
  assert.equal(matrix.journeys.filter(j => j.artifactDigest === build.reference).length, 2);
  assert.equal(matrix.journeys.filter(j => j.artifactDigest === build.expo).length, 10);
  assert.equal(matrix.limits.decodedContinuity, 'missing');
  assert.equal(matrix.limits.physical, 'missing');
  assert.doesNotMatch(JSON.stringify(matrix), /private error body/);
  const drill = rejectionDrill(matrix, build, now);
  assert.equal(drill.decision, 'hold');
  assert.equal(drill.injected.result, 'fail');
  assert.deepEqual(drill.challenges, [
    { name: 'failed-playback', decision: 'hold', reason: 'Incomplete journey: playback pass 2' },
    { name: 'expired-matrix', decision: 'hold', reason: 'Stale or invalid journey evidence' },
    { name: 'screenshot', decision: 'hold', reason: 'Incomplete journey: playback pass 2' },
    { name: 'media-clock', decision: 'hold', reason: 'Incomplete journey: playback pass 2' },
  ]);
  verifyJourneys(matrix, build, now);
});

test('stale, invalid, future and reassigned browser results cannot satisfy a candidate', () => {
  const matrix = report();
  for (const at of [NaN, Date.parse(started) - 1, Date.parse(matrix.expiresAt)])
    assert.throws(() => verifyJourneys(matrix, build, at), /Stale/);
  for (const expiresAt of ['2028-01-01T00:00:00.000Z', 'never'])
    assert.throws(() => verifyJourneys({ ...matrix, expiresAt }, build, now), /Stale/);
  for (const override of [
    { sourceRevision: 'd'.repeat(40) }, { expo: build.reference }, { reference: build.expo },
    { run: '1234/3' }, { run: 'local' },
  ]) assert.throws(() => verifyJourneys(matrix, { ...build, ...override }, now), /Wrong/);
});

test('failed, missing and mismatched rows fail closed even with a recording', () => {
  for (const assertions of ['failed', 'skipped', 'cancelled', undefined]) {
    const rows = structuredClone(outcomes);
    rows[3] = { ...rows[3], recording: 'ready', assertions };
    const matrix = journeyMatrix(build, 'Chromium 141.0', rows, started);
    assert.throws(() => verifyJourneys(matrix, build, now), /playback pass 2/);
    assert.throws(() => rejectionDrill(matrix, build, now), /playback pass 2/);
  }
  for (const alter of [
    rows => rows.pop(),
    rows => rows.push(rows[0]),
    rows => { rows[1] = rows[0]; },
    rows => { rows[0].sourceRevision = 'd'.repeat(40); },
    rows => { rows[0].artifactDigest = build.reference; },
    rows => { rows[0].surface = 'reference'; },
    rows => { rows[0].kind = 'screenshot'; },
    rows => { rows[0].kind = 'synthetic-video'; },
    rows => { rows[0].kind = 'media-clock'; },
  ]) {
    const matrix = report();
    alter(matrix.journeys);
    assert.throws(() => verifyJourneys(matrix, build, now), /journey/);
  }
});

test('a web observation cannot be relabelled as audible output or physical proof', () => {
  for (const key of ['physical', 'decodedContinuity']) {
    const matrix = report();
    matrix.limits[key] = 'pass';
    assert.throws(() => verifyJourneys(matrix, build, now), /metadata/);
  }
});

test('web artifact fingerprint covers nested files, names and bytes, independent of root', async t => {
  const root = await mkdtemp(join(tmpdir(), 'journey-evidence-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const paths = ['a', 'b'].map(name => join(root, name));
  for (const path of paths) {
    await mkdir(join(path, 'assets'), { recursive: true });
    await writeFile(join(path, 'assets', 'main.js'), 'initial');
    await assert.rejects(artifactDigest(path), /entrypoint/);
    await writeFile(join(path, 'index.html'), '<html>');
  }
  const expected = await artifactDigest(paths[0]);
  assert.equal(await artifactDigest(paths[1]), expected);
  await writeFile(join(paths[0], 'assets', 'main.js'), 'changed');
  assert.notEqual(await artifactDigest(paths[0]), expected);
  await writeFile(join(paths[1], 'assets', 'extra.js'), 'initial');
  assert.notEqual(await artifactDigest(paths[1]), expected);
});
