import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const fixturePath = resolve(import.meta.dirname, 'fixtures/lyrics-cues.json');
const allowedUnits = new Set(['ms']);
const syllable = /^[a-z]{1,3}$/;
const requiredCases = [
  'silence-before-first',
  'select-at-2500',
  'seek-before-first',
  'repeated-timestamp',
  'offset',
  'backward-seek',
  'manual-scroll',
  'new-recording-no-cues'
];

function loadFixture(path = fixturePath) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function caseLabel(entry, index) {
  return entry?.name || `case[${index}]`;
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (!allowedUnits.has(fixture.unit)) throw new Error(`invalid units: ${fixture.unit}`);
  if (!Array.isArray(fixture.cases) || fixture.cases.length === 0) throw new Error('fixture needs cases');
  const names = new Set();
  fixture.cases.forEach((entry, index) => {
    const label = caseLabel(entry, index);
    if (!entry || typeof entry !== 'object') throw new Error(`${label}: case must be an object`);
    if (typeof entry.name !== 'string' || !entry.name.trim()) throw new Error(`${label}: unique name required`);
    if (names.has(entry.name)) throw new Error(`${entry.name}: duplicate name`);
    names.add(entry.name);
    if (typeof entry.reason !== 'string' || !entry.reason.trim()) throw new Error(`${entry.name}: reason required`);
    const input = entry.input;
    if (!input || typeof input !== 'object') throw new Error(`${entry.name}: explicit input required`);
    if (typeof input.recording !== 'string' || !input.recording.trim()) throw new Error(`${entry.name}: recording required`);
    if (input.previousRecording != null && (typeof input.previousRecording !== 'string' || !input.previousRecording.trim())) {
      throw new Error(`${entry.name}: previousRecording must be a string or missing`);
    }
    if (input.previousLine != null && (typeof input.previousLine !== 'string' || !syllable.test(input.previousLine))) {
      throw new Error(`${entry.name}: previousLine must be an invented syllable or missing`);
    }
    if (!Number.isInteger(input.playheadMs) || input.playheadMs < 0) throw new Error(`${entry.name}: playheadMs required`);
    if (!Number.isInteger(input.offsetMs)) throw new Error(`${entry.name}: offsetMs required`);
    if (typeof input.manualScroll !== 'boolean') throw new Error(`${entry.name}: manualScroll required`);
    if (!Array.isArray(input.cues)) throw new Error(`${entry.name}: cues required`);
    let previousTime = -1;
    for (const cue of input.cues) {
      if (!cue || typeof cue !== 'object') throw new Error(`${entry.name}: cue must be an object`);
      if (!Number.isInteger(cue.t) || cue.t < 0) throw new Error(`${entry.name}: cue time must be a non-negative integer millisecond`);
      if (cue.t < previousTime) throw new Error(`${entry.name}: cue times must be sorted`);
      previousTime = cue.t;
      if (typeof cue.text !== 'string' || !syllable.test(cue.text)) {
        throw new Error(`${entry.name}: cue text must be an invented syllable`);
      }
    }
    const expected = entry.expected;
    if (!expected || typeof expected !== 'object') throw new Error(`${entry.name}: expected result required`);
    if (expected.activeLine != null && (typeof expected.activeLine !== 'string' || !syllable.test(expected.activeLine))) {
      throw new Error(`${entry.name}: activeLine must be an invented syllable or missing`);
    }
    if (typeof expected.follow !== 'boolean') throw new Error(`${entry.name}: follow required`);
    if (typeof expected.cleared !== 'boolean') throw new Error(`${entry.name}: cleared required`);
  });
  return fixture;
}

function recordingChanged(entry) {
  return entry.input.previousRecording != null && entry.input.previousRecording !== entry.input.recording;
}

function selectCue(entry) {
  let active = null;
  for (const cue of entry.input.cues) {
    if (entry.input.playheadMs >= cue.t + entry.input.offsetMs) active = cue.text;
  }
  return active;
}

function resolveCues(entry) {
  if (recordingChanged(entry) && entry.input.cues.length === 0) {
    return {activeLine: null, follow: true, cleared: true};
  }
  if (entry.input.manualScroll && !recordingChanged(entry)) {
    return {
      activeLine: entry.input.previousLine,
      follow: false,
      cleared: entry.input.previousLine == null
    };
  }
  const activeLine = selectCue(entry);
  return {activeLine, follow: true, cleared: activeLine == null};
}

function assertIndependentInvariants(entry) {
  if (entry.name === 'select-at-2500') {
    assert.equal(entry.input.playheadMs, 2500, entry.name);
    assert.deepEqual(entry.input.cues.map(cue => cue.t), [1000, 3000], entry.name);
    assert.equal(entry.expected.activeLine, entry.input.cues[0].text, entry.name);
  }
  if (entry.name === 'seek-before-first' || entry.name === 'silence-before-first') {
    assert.ok(entry.input.playheadMs < 1000, entry.name);
    assert.equal(entry.expected.activeLine, null, entry.name);
    assert.equal(entry.expected.cleared, true, entry.name);
  }
  if (entry.name === 'backward-seek') {
    assert.equal(entry.input.previousLine, 'mi', entry.name);
    assert.equal(entry.input.playheadMs, 1500, entry.name);
    assert.equal(entry.expected.activeLine, 'la', entry.name);
  }
  if (entry.name === 'repeated-timestamp') {
    const times = entry.input.cues.map(cue => cue.t);
    assert.equal(times[0], times[1], entry.name);
    assert.equal(entry.expected.activeLine, entry.input.cues[1].text, entry.name);
  }
  if (entry.name === 'new-recording-no-cues') {
    assert.notEqual(entry.input.recording, entry.input.previousRecording, entry.name);
    assert.equal(entry.input.cues.length, 0, entry.name);
    assert.equal(entry.expected.activeLine, null, entry.name);
    assert.notEqual(entry.expected.activeLine, entry.input.previousLine, entry.name);
  }
  if (entry.expected.cleared) assert.equal(entry.expected.activeLine, null, entry.name);
}

function assertCase(entry) {
  assertIndependentInvariants(entry);
  assert.deepEqual(resolveCues(entry), entry.expected, entry.name);
}

test('lyrics cue fixtures load with unique names, millisecond units and invented syllables', () => {
  const fixture = validateFixture(loadFixture());
  assert.equal(fixture.unit, 'ms');
  const names = fixture.cases.map(entry => entry.name);
  assert.equal(new Set(names).size, names.length);
  for (const required of requiredCases) {
    assert.ok(names.includes(required), `missing ${required}`);
  }
});

test('seek, repeated timestamps and a new recording keep the expected active line', () => {
  const fixture = validateFixture(loadFixture());
  const byName = Object.fromEntries(fixture.cases.map(entry => [entry.name, entry]));

  const selected = byName['select-at-2500'];
  assert.equal(selected.input.playheadMs, 2500);
  assert.equal(selected.expected.activeLine, 'la');

  const cleared = byName['seek-before-first'];
  assert.equal(cleared.input.playheadMs, 500);
  assert.equal(cleared.expected.activeLine, null);

  const next = byName['new-recording-no-cues'];
  assert.equal(next.expected.activeLine, null);
  assert.notEqual(next.input.recording, next.input.previousRecording);

  for (const entry of fixture.cases) assertCase(entry);
});

test('duplicate names, invalid units and a corrupted expected result fail locally', () => {
  const fixture = validateFixture(loadFixture());
  const duplicate = structuredClone(fixture);
  duplicate.cases.push(structuredClone(duplicate.cases[0]));
  assert.throws(() => validateFixture(duplicate), /duplicate name/);

  const invalidUnits = structuredClone(fixture);
  invalidUnits.unit = 's';
  assert.throws(() => validateFixture(invalidUnits), /invalid units/);

  const corrupted = structuredClone(fixture.cases.find(entry => entry.name === 'select-at-2500'));
  corrupted.expected.activeLine = 'mi';
  assert.throws(() => assertCase(corrupted), /select-at-2500/);
});
