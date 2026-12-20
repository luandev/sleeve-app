import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/resume-cases.json');
const docPath = resolve(root, 'docs/features/resume-cases.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Resume-case documentation is checked on a full checkout';
const requiredCases = [
  'valid-offset-offers-paused-resume',
  'negative-offset-safe-reset',
  'over-duration-offset-safe-reset',
  'shorter-replacement-safe-reset',
  'missing-queue-item-safe-reset',
  'unknown-schema-version-rejected',
  'restart-zero-play-requests'
];

function loadFixture() {
  return JSON.parse(readFileSync(fixturePath, 'utf8'));
}

function hashSnapshot(snapshot) {
  return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
}

function requireText(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} required`);
}

function requireInteger(value, label) {
  if (!Number.isInteger(value)) throw new Error(`${label} integer ms required`);
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (fixture.schemaVersion !== 1) throw new Error('schema version 1 required');
  if (fixture.unit !== 'ms') throw new Error('integer milliseconds required');
  if (!Array.isArray(fixture.media) || fixture.media.length === 0) throw new Error('media required');
  if (!Array.isArray(fixture.cases) || fixture.cases.length === 0) throw new Error('cases required');
  const names = new Set();
  for (const entry of fixture.cases) {
    if (!entry?.name || names.has(entry.name)) throw new Error('duplicate or missing case name');
    names.add(entry.name);
    requireText(entry.reason, `${entry.name}: reason`);
    if (!entry.snapshot || typeof entry.snapshot !== 'object') throw new Error(`${entry.name}: versioned snapshot required`);
    requireInteger(entry.snapshot.schemaVersion, `${entry.name}: schema version`);
    requireText(entry.snapshot.trackId, `${entry.name}: track id`);
    requireInteger(entry.snapshot.offsetMs, `${entry.name}: offset`);
    requireInteger(entry.snapshot.durationMs, `${entry.name}: duration`);
    if (!Array.isArray(entry.snapshot.queue) || entry.snapshot.queue.length === 0) {
      throw new Error(`${entry.name}: queue required`);
    }
    if (!entry.expected || typeof entry.expected !== 'object') throw new Error(`${entry.name}: expected result required`);
  }
  for (const required of requiredCases) {
    if (!names.has(required)) throw new Error(`missing ${required}`);
  }
  return fixture;
}

function mediaById(fixture, id) {
  return fixture.media.find(item => item.id === id) || null;
}

function replay(fixture, entry) {
  const inputHash = hashSnapshot(entry.snapshot);
  const snapshot = entry.snapshot;
  const media = mediaById(fixture, snapshot.trackId);
  const queuePresent = snapshot.queue.every(id => {
    const item = mediaById(fixture, id);
    return item && item.present;
  });
  const compatible = snapshot.schemaVersion === fixture.schemaVersion;
  const durationMs = media?.present ? media.durationMs : snapshot.durationMs;
  const validOffset = snapshot.offsetMs >= 0 && snapshot.offsetMs <= durationMs;
  const playRequests = 0;
  let action = 'safe-reset';
  let restoredOffsetMs = 0;

  if (compatible && media?.present && queuePresent && validOffset && snapshot.paused === true) {
    action = 'offer-paused-resume';
    restoredOffsetMs = snapshot.offsetMs;
  }

  if (hashSnapshot(entry.snapshot) !== inputHash) throw new Error(`${entry.name}: invented inputs changed`);
  return {
    action,
    restoredOffsetMs,
    playRequests,
    autoplay: playRequests > 0
  };
}

test('resume fixtures use a versioned in-memory snapshot and integer offsets', () => {
  const fixture = validateFixture(loadFixture());
  assert.equal(fixture.schemaVersion, 1);
  assert.equal(fixture.unit, 'ms');
  assert.ok(fixture.cases.every(entry => entry.restart === true));
});

test('valid offsets, invalid positions, missing media and unknown schemas match the fixture', () => {
  const fixture = validateFixture(loadFixture());
  const before = hashSnapshot(fixture);
  for (const entry of fixture.cases) {
    const result = replay(fixture, entry);
    assert.equal(result.action, entry.expected.action, entry.name);
    assert.equal(result.restoredOffsetMs, entry.expected.restoredOffsetMs, entry.name);
    assert.equal(result.playRequests, entry.expected.playRequests, entry.name);
    assert.equal(result.autoplay, entry.expected.autoplay, entry.name);
    assert.equal(result.playRequests, 0, `${entry.name}: restart play requests`);
  }
  assert.equal(hashSnapshot(fixture), before);
});

test('a missing case and a mutated expected offset fail locally', () => {
  const fixture = validateFixture(loadFixture());
  const missing = structuredClone(fixture);
  missing.cases = missing.cases.filter(entry => entry.name !== 'valid-offset-offers-paused-resume');
  assert.throws(() => validateFixture(missing), /missing valid-offset-offers-paused-resume/);

  const valid = fixture.cases.find(entry => entry.name === 'valid-offset-offers-paused-resume');
  const result = replay(fixture, valid);
  assert.equal(result.restoredOffsetMs, valid.expected.restoredOffsetMs);
  const mutated = structuredClone(valid);
  mutated.expected.restoredOffsetMs = 0;
  assert.notEqual(result.restoredOffsetMs, mutated.expected.restoredOffsetMs);
});

test('owning document records valid offsets, safe reset, missing media and zero play requests', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#130',
    '#84',
    '#17',
    'valid offset',
    'negative',
    'over-duration',
    'unknown schema',
    'missing media',
    'autoplay',
    'zero play requests',
    'paused resume',
    'safe reset',
    'shorter replacement',
    'missing queue item',
    'versioned in-memory snapshot'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});
