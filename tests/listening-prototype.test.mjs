import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createListeningPrototype, LATENCY_MS} from '../context/listening-prototype.mjs';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/listening-prototype.json');
const docPath = resolve(root, 'docs/features/listening-prototype.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Listening-prototype documentation is checked on a full checkout';
const requiredCases = [
  'compact-play-inspect-volume-back',
  'wide-volume-stays-on-room',
  'transient-error-preserves-selection-and-focus',
  'outage-recovery-preserves-selection-and-pause',
  'inspect-missing-edition-does-not-play',
  'late-provider-discarded-after-album-change',
  'unavailable-volume-preserves-selection',
  'reset-restores-starting-fixture'
];

function loadFixture() {
  return JSON.parse(readFileSync(fixturePath, 'utf8'));
}

function hashSnapshot(snapshot) {
  return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (!fixture.start || typeof fixture.start !== 'object') throw new Error('start fixture required');
  if (!fixture.focusOrder?.compact || !fixture.focusOrder?.wide) throw new Error('focus order required');
  if (!Array.isArray(fixture.cases) || fixture.cases.length === 0) throw new Error('fixture needs cases');
  const names = new Set();
  for (const entry of fixture.cases) {
    if (!entry?.name || names.has(entry.name)) throw new Error(`${entry?.name || 'case'}: duplicate or missing name`);
    names.add(entry.name);
    if (typeof entry.reason !== 'string' || !entry.reason.trim()) throw new Error(`${entry.name}: reason required`);
    if (!Array.isArray(entry.steps) || entry.steps.length === 0) throw new Error(`${entry.name}: steps required`);
    if (!entry.expected || typeof entry.expected !== 'object') throw new Error(`${entry.name}: expected result required`);
  }
  for (const required of requiredCases) {
    if (!names.has(required)) throw new Error(`missing case ${required}`);
  }
  return fixture;
}

function replay(entry) {
  let now = 0;
  const prototype = createListeningPrototype({
    layout: entry.layout,
    volumeAvailable: entry.volumeAvailable !== false,
    now: () => now
  });
  const before = hashSnapshot(entry.steps);
  let observed = prototype.snapshot();
  for (const step of entry.steps) {
    if (step.advance) now += step.advance;
    observed = prototype.dispatch(step);
  }
  assert.equal(hashSnapshot(entry.steps), before, `${entry.name}: inputs mutated`);
  return observed;
}

function pick(observed, expected) {
  const result = {};
  for (const key of Object.keys(expected)) result[key] = observed[key];
  return result;
}

test('listening prototype fixture keeps named walkthroughs and a reset start', () => {
  const fixture = validateFixture(loadFixture());
  assert.equal(fixture.cases.length, requiredCases.length);
  const prototype = createListeningPrototype();
  assert.deepEqual(pick(prototype.snapshot(), fixture.start), fixture.start);
  assert.equal(LATENCY_MS, 400);
});

test('compact and wide walkthroughs play, inspect, adjust and return', () => {
  const fixture = validateFixture(loadFixture());
  for (const name of ['compact-play-inspect-volume-back', 'wide-volume-stays-on-room']) {
    const entry = fixture.cases.find(item => item.name === name);
    const observed = replay(entry);
    assert.deepEqual(pick(observed, entry.expected), entry.expected, name);
  }
  const compact = replay(fixture.cases.find(item => item.name === 'compact-play-inspect-volume-back'));
  assert.equal(compact.layer, 'room');
  const wide = createListeningPrototype({layout: 'wide'});
  wide.dispatch({type: 'browse'});
  wide.dispatch({type: 'inspect', id: 'album-amber'});
  wide.dispatch({type: 'play'});
  const afterVolume = wide.dispatch({type: 'open-volume'});
  assert.equal(afterVolume.layer, 'room');
});

test('transient error, outage recovery, missing edition and late provider match the fixture', () => {
  const fixture = validateFixture(loadFixture());
  for (const name of [
    'transient-error-preserves-selection-and-focus',
    'outage-recovery-preserves-selection-and-pause',
    'inspect-missing-edition-does-not-play',
    'late-provider-discarded-after-album-change',
    'unavailable-volume-preserves-selection',
    'reset-restores-starting-fixture'
  ]) {
    const entry = fixture.cases.find(item => item.name === name);
    const observed = replay(entry);
    assert.deepEqual(pick(observed, entry.expected), entry.expected, name);
  }
});

test('inspect stays silent, latency holds the provider, and reset restores the start', () => {
  let now = 0;
  const prototype = createListeningPrototype({now: () => now});
  prototype.dispatch({type: 'browse'});
  const inspecting = prototype.dispatch({type: 'inspect', id: 'album-amber'});
  assert.equal(inspecting.playCalls, 0);
  assert.equal(inspecting.provider, 'late');
  now += LATENCY_MS - 1;
  assert.equal(prototype.dispatch({type: 'tick'}).provider, 'late');
  now += 1;
  const ready = prototype.dispatch({type: 'tick'});
  assert.equal(ready.provider, 'ready');
  assert.equal(ready.edition, 'Amber Ledger original');
  const reset = prototype.dispatch({type: 'reset'});
  assert.equal(reset.layer, 'empty');
  assert.equal(reset.playCalls, 0);
  assert.equal(reset.focus, 'browse-records');
});

test('duplicate names, a missing case and a mutated expected field fail locally', () => {
  const fixture = validateFixture(loadFixture());
  const duplicate = structuredClone(fixture);
  duplicate.cases.push(structuredClone(duplicate.cases[0]));
  assert.throws(() => validateFixture(duplicate), /duplicate or missing name/);

  const missing = structuredClone(fixture);
  missing.cases = missing.cases.filter(entry => entry.name !== 'reset-restores-starting-fixture');
  assert.throws(() => validateFixture(missing), /missing case reset-restores-starting-fixture/);

  const mutated = structuredClone(fixture.cases.find(entry => entry.name === 'transient-error-preserves-selection-and-focus'));
  mutated.expected.focus = 'browse-records';
  const observed = replay(fixture.cases.find(entry => entry.name === 'transient-error-preserves-selection-and-focus'));
  assert.notEqual(observed.focus, mutated.expected.focus);
});

test('owning document records reset, walkthroughs, simulated latency and Pause recovery', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#62',
    '#40',
    '#41',
    '#88',
    'resettable',
    'compact and wide',
    'simulated latency',
    'stable focus',
    'explicit Pause',
    'transient error',
    'play, inspect'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});
