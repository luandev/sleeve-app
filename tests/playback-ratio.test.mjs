import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/playback-ratio.json');
const timelinePath = resolve(root, 'tests/fixtures/playback-events.json');
const docPath = resolve(root, 'docs/features/playback-ratio.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Playback ratio documentation is checked on a full checkout';
const allowedUnits = new Set(['ms']);
const requiredCases = ['repeated-waiting-ratio', 'startup-excluded', 'pause-excluded', 'seek-excluded', 'zero-duration'];
const requiredTimelines = ['repeated-waiting', 'initial-load', 'pause', 'seek'];

function loadJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function validateTimelines(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('timeline fixture must be an object');
  if (!allowedUnits.has(fixture.unit)) throw new Error(`invalid units: ${fixture.unit}`);
  if (!Array.isArray(fixture.cases) || fixture.cases.length === 0) throw new Error('timeline fixture needs cases');
  const names = new Set();
  for (const entry of fixture.cases) {
    if (!entry || typeof entry.name !== 'string' || !entry.name.trim()) throw new Error('timeline name required');
    if (names.has(entry.name)) throw new Error(`${entry.name}: duplicate timeline name`);
    names.add(entry.name);
    if (!entry.expected || !Array.isArray(entry.expected.incidents)) {
      throw new Error(`${entry.name}: expected incidents required`);
    }
    for (const incident of entry.expected.incidents) {
      if (!Number.isInteger(incident.durationMs) || incident.durationMs < 0) {
        throw new Error(`${entry.name}: incident duration must be a non-negative integer millisecond`);
      }
    }
  }
  for (const required of requiredTimelines) {
    if (!names.has(required)) throw new Error(`missing timeline ${required}`);
  }
  return fixture;
}

function validateFixture(fixture, timelines) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (!allowedUnits.has(fixture.unit)) throw new Error(`invalid units: ${fixture.unit}`);
  if (fixture.source !== 'tests/fixtures/playback-events.json') throw new Error('fixture must reuse playback-events.json');
  if (!Array.isArray(fixture.cases) || fixture.cases.length === 0) throw new Error('fixture needs cases');
  const timelineNames = new Set(timelines.cases.map(entry => entry.name));
  const names = new Set();
  for (const [index, entry] of fixture.cases.entries()) {
    const label = entry?.name || `case[${index}]`;
    if (!entry || typeof entry !== 'object') throw new Error(`${label}: case must be an object`);
    if (typeof entry.name !== 'string' || !entry.name.trim()) throw new Error(`${label}: unique name required`);
    if (names.has(entry.name)) throw new Error(`${entry.name}: duplicate name`);
    names.add(entry.name);
    if (typeof entry.reason !== 'string' || !entry.reason.trim()) throw new Error(`${entry.name}: reason required`);
    if (!Number.isInteger(entry.playingMs) || entry.playingMs < 0) {
      throw new Error(`${entry.name}: playing time must be a non-negative integer millisecond`);
    }
    if (entry.timeline != null && !timelineNames.has(entry.timeline)) {
      throw new Error(`${entry.name}: unknown timeline ${entry.timeline}`);
    }
    if (entry.name === 'zero-duration' && entry.timeline != null) {
      throw new Error(`${entry.name}: zero-duration session has no timeline`);
    }
    const expected = entry.expected;
    if (!expected || typeof expected !== 'object') throw new Error(`${entry.name}: expected result required`);
    if (!Number.isInteger(expected.stalledMs) || expected.stalledMs < 0) {
      throw new Error(`${entry.name}: stalled time must be a non-negative integer millisecond`);
    }
    if (expected.playingMs !== entry.playingMs) throw new Error(`${entry.name}: expected playing time must match the input`);
    if (expected.denominatorMs !== expected.playingMs + expected.stalledMs) {
      throw new Error(`${entry.name}: denominator must be playing plus stalled time`);
    }
    if (expected.denominatorMs === 0) {
      if (expected.status !== 'unknown' || expected.ratio !== 'unknown' || expected.percent !== 'unknown') {
        throw new Error(`${entry.name}: zero denominator must return unknown`);
      }
    } else {
      if (expected.status !== 'known') throw new Error(`${entry.name}: positive denominator must be known`);
      if (typeof expected.ratio !== 'number' || typeof expected.percent !== 'number') {
        throw new Error(`${entry.name}: known ratio must be numeric`);
      }
    }
  }
  for (const required of requiredCases) {
    if (!names.has(required)) throw new Error(`missing ${required}`);
  }
  return fixture;
}

function stalledFromTimeline(timelines, name) {
  if (name == null) return 0;
  const timeline = timelines.cases.find(entry => entry.name === name);
  if (!timeline) throw new Error(`unknown timeline ${name}`);
  return timeline.expected.incidents.reduce((sum, incident) => sum + incident.durationMs, 0);
}

function measure(entry, timelines) {
  const stalledMs = stalledFromTimeline(timelines, entry.timeline);
  const playingMs = entry.playingMs;
  const denominatorMs = playingMs + stalledMs;
  if (denominatorMs === 0) {
    return {
      stalledMs,
      playingMs,
      denominatorMs,
      ratio: 'unknown',
      percent: 'unknown',
      status: 'unknown'
    };
  }
  const ratio = stalledMs / denominatorMs;
  return {
    stalledMs,
    playingMs,
    denominatorMs,
    ratio,
    percent: ratio * 100,
    status: 'known'
  };
}

function assertCase(entry, timelines) {
  assert.deepEqual(measure(entry, timelines), entry.expected, entry.name);
}

test('owning document records the ratio and unknown paths', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of ['750 ms', '25%', 'unknown', '#70', '#107']) {
    assert.ok(doc.includes(required), `missing ${required}`);
  }
});

test('playback ratio fixtures keep unique names and reuse the merged timelines', () => {
  const timelines = validateTimelines(loadJson(timelinePath));
  const fixture = validateFixture(loadJson(fixturePath), timelines);
  assert.equal(fixture.unit, 'ms');
  const names = fixture.cases.map(entry => entry.name);
  assert.equal(new Set(names).size, names.length);
});

test('two waits and one recovery stall 750 ms and yield a 25% ratio', () => {
  const timelines = validateTimelines(loadJson(timelinePath));
  const fixture = validateFixture(loadJson(fixturePath), timelines);
  const byName = Object.fromEntries(fixture.cases.map(entry => [entry.name, entry]));
  const repeated = timelines.cases.find(entry => entry.name === 'repeated-waiting');
  assert.deepEqual(repeated.expected.incidents, [{startMs: 2000, endMs: 2750, durationMs: 750, outcome: 'resumed'}]);
  const ratioCase = byName['repeated-waiting-ratio'];
  assert.equal(ratioCase.timeline, 'repeated-waiting');
  assert.equal(ratioCase.playingMs, 2250);
  assert.equal(ratioCase.expected.stalledMs, 750);
  assert.equal(ratioCase.expected.ratio, 0.25);
  assert.equal(ratioCase.expected.percent, 25);
  assert.equal(byName['startup-excluded'].expected.stalledMs, 0);
  assert.equal(byName['pause-excluded'].expected.stalledMs, 0);
  assert.equal(byName['seek-excluded'].expected.stalledMs, 0);
  assert.equal(byName['zero-duration'].expected.ratio, 'unknown');
  for (const entry of fixture.cases) assertCase(entry, timelines);
});

test('duplicate names, invalid units, a changed recovery time and a corrupted expected ratio fail locally', () => {
  const timelines = validateTimelines(loadJson(timelinePath));
  const fixture = validateFixture(loadJson(fixturePath), timelines);
  const duplicate = structuredClone(fixture);
  duplicate.cases.push(structuredClone(duplicate.cases[0]));
  assert.throws(() => validateFixture(duplicate, timelines), /duplicate name/);

  const invalidUnits = structuredClone(fixture);
  invalidUnits.unit = 's';
  assert.throws(() => validateFixture(invalidUnits, timelines), /invalid units/);

  const changedRecovery = structuredClone(timelines);
  const repeated = changedRecovery.cases.find(entry => entry.name === 'repeated-waiting');
  repeated.expected.incidents[0].endMs = 2800;
  repeated.expected.incidents[0].durationMs = 800;
  const ratioCase = fixture.cases.find(entry => entry.name === 'repeated-waiting-ratio');
  assert.throws(() => assertCase(ratioCase, changedRecovery), /repeated-waiting-ratio/);

  const corrupted = structuredClone(ratioCase);
  corrupted.expected.ratio = 0.2;
  corrupted.expected.percent = 20;
  assert.throws(() => assertCase(corrupted, timelines), /repeated-waiting-ratio/);
});
