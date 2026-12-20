import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/overlap-clock.json');
const docPath = resolve(root, 'docs/features/overlap-clock.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Overlap-clock documentation is checked on a full checkout';
const requiredSamples = [
  'overlap-start',
  'midpoint',
  'overlap-end',
  'before-overlap-start',
  'after-overlap-start',
  'before-midpoint',
  'after-midpoint',
  'before-overlap-end',
  'after-overlap-end'
];
const requiredCases = [
  'seek-outside-overlap',
  'late-callback-cannot-switch-subject',
  'non-integer-rejected'
];

function loadFixture() {
  return JSON.parse(readFileSync(fixturePath, 'utf8'));
}

function hashSnapshot(snapshot) {
  return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
}

function requireInteger(value, label) {
  if (!Number.isInteger(value)) throw new Error(`${label} integer ms required`);
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (fixture.unit !== 'ms') throw new Error('integer milliseconds required');
  if (fixture.outgoing?.durationMs !== 10000 || fixture.incoming?.durationMs !== 10000) {
    throw new Error('two ten-second tracks required');
  }
  if (fixture.overlapMs !== 2000) throw new Error('two-second overlap required');
  requireInteger(fixture.overlapStartMs, 'overlap start');
  requireInteger(fixture.midpointMs, 'midpoint');
  requireInteger(fixture.overlapEndMs, 'overlap end');
  if (!Array.isArray(fixture.samples) || !Array.isArray(fixture.cases)) throw new Error('samples and cases required');
  const sampleNames = new Set();
  for (const sample of fixture.samples) {
    if (!sample?.name || sampleNames.has(sample.name)) throw new Error('duplicate or missing sample name');
    sampleNames.add(sample.name);
    requireInteger(sample.atMs, `${sample.name}: atMs`);
    if (sample.outgoingOffsetMs != null) requireInteger(sample.outgoingOffsetMs, `${sample.name}: outgoing offset`);
    if (sample.incomingOffsetMs != null) requireInteger(sample.incomingOffsetMs, `${sample.name}: incoming offset`);
    if (typeof sample.active !== 'string' || !sample.active.trim()) throw new Error(`${sample.name}: active subject required`);
  }
  for (const required of requiredSamples) {
    if (!sampleNames.has(required)) throw new Error(`missing ${required}`);
  }
  const caseNames = new Set();
  for (const entry of fixture.cases) {
    if (!entry?.name || caseNames.has(entry.name)) throw new Error('duplicate or missing case name');
    caseNames.add(entry.name);
    if (!entry.input || typeof entry.input !== 'object') throw new Error(`${entry.name}: explicit input required`);
    if (!entry.expected || typeof entry.expected !== 'object') throw new Error(`${entry.name}: expected result required`);
  }
  for (const required of requiredCases) {
    if (!caseNames.has(required)) throw new Error(`missing ${required}`);
  }
  return fixture;
}

function sampleAt(fixture, atMs) {
  if (!Number.isInteger(atMs)) return {rejected: true, reason: 'integer-ms'};
  if (atMs < fixture.overlapStartMs) {
    return {outgoingOffsetMs: atMs, incomingOffsetMs: null, active: fixture.outgoing.id, overlapping: false};
  }
  if (atMs < fixture.overlapEndMs) {
    return {
      outgoingOffsetMs: atMs,
      incomingOffsetMs: atMs - fixture.overlapStartMs,
      active: atMs < fixture.midpointMs ? fixture.outgoing.id : fixture.incoming.id,
      overlapping: true
    };
  }
  return {
    outgoingOffsetMs: null,
    incomingOffsetMs: atMs - fixture.overlapStartMs,
    active: fixture.incoming.id,
    overlapping: false
  };
}

function seekOutsideOverlap(fixture, atMs, seekToMs) {
  const current = sampleAt(fixture, atMs);
  if (current.rejected) return current;
  if (!Number.isInteger(seekToMs)) return {rejected: true, reason: 'integer-ms'};
  if (seekToMs >= fixture.overlapStartMs && seekToMs < fixture.overlapEndMs) {
    throw new Error('seek outside overlap required');
  }
  const next = sampleAt(fixture, seekToMs);
  return {...next, incomingCancelled: current.overlapping === true};
}

function applyLateCallback(state, lateCallbackSubject) {
  if (lateCallbackSubject && lateCallbackSubject !== state.active) {
    return {...state, rejected: true, reason: 'late-callback'};
  }
  return state;
}

test('overlap clock fixtures use integer milliseconds and both sides of each boundary', () => {
  const fixture = validateFixture(loadFixture());
  assert.equal(fixture.outgoing.durationMs, 10000);
  assert.equal(fixture.incoming.durationMs, 10000);
  assert.equal(fixture.overlapMs, 2000);
});

test('overlap start, midpoint and end keep expected offsets and active subject', () => {
  const fixture = validateFixture(loadFixture());
  const before = hashSnapshot(fixture);
  for (const sample of fixture.samples) {
    const result = sampleAt(fixture, sample.atMs);
    assert.equal(result.outgoingOffsetMs, sample.outgoingOffsetMs, sample.name);
    assert.equal(result.incomingOffsetMs, sample.incomingOffsetMs, sample.name);
    assert.equal(result.active, sample.active, sample.name);
  }
  for (const entry of fixture.cases) {
    if (entry.name === 'non-integer-rejected') {
      const result = sampleAt(fixture, entry.input.atMs);
      assert.equal(result.rejected, entry.expected.rejected, entry.name);
      assert.equal(result.reason, entry.expected.reason, entry.name);
      continue;
    }
    const sought = seekOutsideOverlap(fixture, entry.input.atMs, entry.input.seekToMs);
    if (entry.name === 'seek-outside-overlap') {
      assert.equal(sought.outgoingOffsetMs, entry.expected.outgoingOffsetMs, entry.name);
      assert.equal(sought.incomingOffsetMs, entry.expected.incomingOffsetMs, entry.name);
      assert.equal(sought.active, entry.expected.active, entry.name);
      assert.equal(sought.incomingCancelled, entry.expected.incomingCancelled, entry.name);
      continue;
    }
    const late = applyLateCallback(sought, entry.input.lateCallbackSubject);
    assert.equal(late.active, entry.expected.active, entry.name);
    assert.equal(late.rejected, entry.expected.rejected, entry.name);
    assert.equal(late.reason, entry.expected.reason, entry.name);
  }
  assert.equal(hashSnapshot(fixture), before);
});

test('missing overlap fields and a mutated expected subject fail locally', () => {
  const fixture = validateFixture(loadFixture());
  const missing = structuredClone(fixture);
  delete missing.samples.find(sample => sample.name === 'overlap-start').active;
  assert.throws(() => validateFixture(missing), /active subject required/);

  const fractional = structuredClone(fixture);
  fractional.samples[0].atMs = 7999.5;
  assert.throws(() => validateFixture(fractional), /integer ms required/);

  const expected = fixture.samples.find(sample => sample.name === 'midpoint');
  const result = sampleAt(fixture, expected.atMs);
  assert.equal(result.active, expected.active);
  const mutated = structuredClone(expected);
  mutated.active = 'amber-a';
  assert.notEqual(result.active, mutated.active);
});

test('owning document records overlap offsets, seek cancel and late callbacks', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#111',
    '#89',
    '#4',
    'outgoing offset',
    'incoming offset',
    'active subject',
    'overlap start',
    'midpoint',
    'overlap end',
    'integer milliseconds',
    'seek outside the overlap',
    'late callbacks',
    'two-second overlap'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});
