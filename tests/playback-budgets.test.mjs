import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {
  MIN_STARTS,
  PROPOSED_STARTUP_DELTA_MS,
  QUANTILE_METHOD,
  decideBudgets,
  decideProfile,
  decideStartupDelta,
  nearestRank,
  summarize
} from '../scripts/playback-budgets.mjs';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/playback-budgets.json');
const runPath = resolve(root, 'tests/fixtures/playback-budget-run.json');
const docPath = resolve(root, 'docs/features/playback-budgets.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Playback budget documentation is checked on a full checkout';

function loadFixture(path = fixturePath) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function validateFixture(fixture) {
  if (fixture.units?.time !== 'ms' || fixture.units?.count !== 'sample') {
    throw new Error('invalid units');
  }
  if (fixture.quantileMethod !== QUANTILE_METHOD) throw new Error('quantile method must be nearest-rank');
  if (fixture.minStarts !== MIN_STARTS) throw new Error('minStarts must be 30');
  if (fixture.proposedStartupDeltaMs !== PROPOSED_STARTUP_DELTA_MS) {
    throw new Error('proposed startup delta must be 100 ms');
  }
  if (!Array.isArray(fixture.cases) || fixture.cases.length === 0) throw new Error('fixture needs cases');
  const names = new Set();
  for (const entry of fixture.cases) {
    if (!entry?.name || names.has(entry.name)) throw new Error('duplicate or missing case name');
    names.add(entry.name);
    if (!entry.reason || !entry.input || !entry.expected) throw new Error(`${entry.name}: incomplete case`);
  }
  for (const required of [
    'insufficient-cold-starts',
    'healthy-matched-samples',
    'android-missing-device',
    'ios-missing-device',
    'failing-startup-trace'
  ]) {
    if (!names.has(required)) throw new Error(`missing ${required}`);
  }
  return fixture;
}

test('owning document records budgets, pending devices and the album plan', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#112',
    '30',
    'p95',
    'nearest-rank',
    '100 ms',
    'pending',
    'failing trace',
    'album-cards.md',
    'clock',
    '56c44c76c1397a904651e7048b4ee73a1291d406',
    '1807558'
  ]) {
    assert.ok(doc.includes(required), `missing ${required}`);
  }
});

test('nearest-rank quantiles and budget decisions match the fixture', () => {
  const fixture = validateFixture(loadFixture());
  assert.equal(nearestRank([10, 20, 30, 40, 50], 50), 30);
  assert.equal(nearestRank([10, 20, 30, 40, 50], 95), 50);
  assert.deepEqual(summarize([]), {count: 0, medianMs: null, p95Ms: null});
  for (const entry of fixture.cases) {
    const result = decideProfile(entry.input);
    assert.equal(result.status, entry.expected.status, entry.name);
    assert.equal(result.reason, entry.expected.reason, entry.name);
  }
  const delta = decideStartupDelta(fixture.startupDelta);
  assert.equal(delta.status, fixture.startupDelta.expected.status);
  assert.equal(delta.deltaMs, fixture.startupDelta.expected.deltaMs);
});

test('recorded run keeps 30 starts, a 30-minute queue and pending device gaps', () => {
  const run = JSON.parse(readFileSync(runPath, 'utf8'));
  assert.equal(run.capturedOutput, false);
  assert.equal(run.profiles.length, 8);
  for (const profile of run.profiles) {
    assert.equal(profile.coldStarts.length, 30, profile.name);
    assert.equal(profile.warmStarts.length, 30, profile.name);
    assert.equal(summarize(profile.coldStarts).p95Ms, profile.summary.cold.p95Ms, profile.name);
  }
  assert.ok(run.queue.queueMs >= 1800000);
  assert.equal(run.queue.stallCount, 0);
  assert.equal(run.queue.lostQueuePosition, false);
  const referenceOff = run.profiles.find(profile => profile.name === 'reference-healthy-enrichment-off');
  const referenceOn = run.profiles.find(profile => profile.name === 'reference-healthy-enrichment-on');
  const delta = decideStartupDelta({
    enrichmentOff: referenceOff.coldStarts,
    enrichmentOn: referenceOn.coldStarts
  });
  assert.equal(delta.status, 'accept');
  assert.equal(delta.deltaMs, 29);
  assert.equal(decideProfile({surface: 'android'}).status, 'pending');
  assert.equal(decideProfile({surface: 'ios'}).status, 'pending');
});

test('failing trace holds and a mutated expected result is rejected', () => {
  const fixture = validateFixture(loadFixture());
  const failing = fixture.cases.find(entry => entry.name === 'failing-startup-trace');
  assert.equal(decideProfile(failing.input).status, 'hold');
  const run = decideBudgets({
    profiles: fixture.cases.filter(entry => entry.expected.status !== 'hold').map(entry => ({
      name: entry.name,
      ...entry.input
    })),
    startupDelta: fixture.startupDelta,
    failingTrace: failing.input,
    devices: [
      {name: 'android', surface: 'android'},
      {name: 'ios', surface: 'ios'}
    ]
  });
  assert.equal(run.failingTrace.status, 'hold');
  assert.equal(run.outcome, 'pending');
  const corrupted = structuredClone(fixture);
  corrupted.cases.find(entry => entry.name === 'failing-startup-trace').expected.status = 'accept';
  assert.throws(() => {
    const result = decideProfile(corrupted.cases.find(entry => entry.name === 'failing-startup-trace').input);
    assert.equal(result.status, corrupted.cases.find(entry => entry.name === 'failing-startup-trace').expected.status);
  });
});
