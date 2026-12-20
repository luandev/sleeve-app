import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/schema-recovery.json');
const docPath = resolve(root, 'docs/features/schema-recovery.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Schema recovery documentation is checked on a full checkout';
const requiredCases = [
  'interrupted-copy-restores-last-complete',
  'replay-twice-keeps-one-correction',
  'unknown-newer-version-refused',
  'corrupt-backup-keeps-valid-copy'
];

function loadFixture(path = fixturePath) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function hashSnapshot(snapshot) {
  return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
}

function clone(value) {
  return structuredClone(value);
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (fixture.schemaVersion !== 1) throw new Error('schema version one required');
  if (!Array.isArray(fixture.records) || fixture.records.length !== 2) throw new Error('two invented records required');
  const ids = fixture.records.map(record => record?.id);
  if (new Set(ids).size !== 2) throw new Error('record ids must be unique');
  if (!fixture.correction || fixture.correction.id !== 'rec-amber-1') throw new Error('local correction required');
  if (!Array.isArray(fixture.cases) || fixture.cases.length === 0) throw new Error('fixture needs cases');
  const names = new Set();
  for (const entry of fixture.cases) {
    if (!entry?.name || names.has(entry.name)) throw new Error(`${entry?.name || 'case'}: duplicate or missing name`);
    names.add(entry.name);
    if (typeof entry.reason !== 'string' || !entry.reason.trim()) throw new Error(`${entry.name}: reason required`);
    if (!Array.isArray(entry.events) || entry.events.length === 0) throw new Error(`${entry.name}: explicit input required`);
    if (!entry.expected || typeof entry.expected !== 'object') throw new Error(`${entry.name}: expected result required`);
  }
  for (const required of requiredCases) {
    if (!names.has(required)) throw new Error(`missing case ${required}`);
  }
  return fixture;
}

function replay(fixture, events) {
  const complete = {
    schemaVersion: 1,
    records: clone(fixture.records),
    correction: null
  };
  let current = clone(complete);
  let pending = null;
  let refused = false;
  let restored = false;
  const inputHash = hashSnapshot({records: fixture.records, correction: fixture.correction});

  for (const event of events) {
    if (event.type === 'open') {
      if (event.schemaVersion !== 1) {
        refused = true;
        continue;
      }
      current = clone(complete);
      continue;
    }
    if (event.type === 'begin-copy') {
      pending = clone(current);
      pending.records[0] = {...pending.records[0], title: 'partial-copy'};
      continue;
    }
    if (event.type === 'interrupt') {
      pending = null;
      current = clone(complete);
      restored = true;
      continue;
    }
    if (event.type === 'correct' || event.type === 'replay') {
      current.records = current.records.map(record => (
        record.id === fixture.correction.id ? clone(fixture.correction) : record
      ));
      current.correction = clone(fixture.correction);
      complete.records = clone(current.records);
      complete.correction = clone(current.correction);
      continue;
    }
    if (event.type === 'restore-backup') {
      if (event.corrupt) {
        refused = true;
        continue;
      }
      current = clone(complete);
      restored = true;
    }
  }

  const visible = current.records.find(record => record.id === 'rec-amber-1');
  return {
    visibleRevision: visible.revision,
    visibleTitle: visible.title,
    corrections: current.correction ? 1 : 0,
    restored,
    refused,
    inputHash,
    currentHash: hashSnapshot(current)
  };
}

test('schema recovery fixtures keep unique names and required cases', () => {
  const fixture = validateFixture(loadFixture());
  assert.equal(fixture.records[0].id, 'rec-amber-1');
  assert.equal(fixture.records[1].id, 'rec-amber-2');
});

test('interrupted copy, replay, newer version and corrupt backup match the fixture', () => {
  const fixture = validateFixture(loadFixture());
  const before = hashSnapshot({records: fixture.records, correction: fixture.correction});
  for (const entry of fixture.cases) {
    const observed = replay(fixture, entry.events);
    assert.equal(observed.visibleRevision, entry.expected.visibleRevision, entry.name);
    assert.equal(observed.visibleTitle, entry.expected.visibleTitle, entry.name);
    assert.equal(observed.corrections, entry.expected.corrections, entry.name);
    assert.equal(observed.restored, entry.expected.restored, entry.name);
    assert.equal(observed.refused, entry.expected.refused, entry.name);
    assert.equal(observed.inputHash, before, entry.name);
  }
  assert.equal(hashSnapshot({records: fixture.records, correction: fixture.correction}), before);
});

test('duplicate names, a missing case and a mutated expected field fail locally', () => {
  const fixture = loadFixture();
  const duplicate = structuredClone(fixture);
  duplicate.cases[1].name = duplicate.cases[0].name;
  assert.throws(() => validateFixture(duplicate), /duplicate or missing name/);
  const missing = structuredClone(fixture);
  missing.cases = missing.cases.filter(entry => entry.name !== 'corrupt-backup-keeps-valid-copy');
  assert.throws(() => validateFixture(missing), /missing case corrupt-backup-keeps-valid-copy/);
  const mutated = structuredClone(fixture);
  mutated.cases[0].expected.visibleRevision = 2;
  const observed = replay(fixture, fixture.cases[0].events);
  assert.notEqual(observed.visibleRevision, mutated.cases[0].expected.visibleRevision);
});

test('owning document records interrupted copy, replay and refused upgrades', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#122',
    '#72',
    'interrupted copy',
    'replay twice',
    'unknown newer version',
    'corrupt backup',
    'schema version one'
  ]) {
    assert.ok(doc.includes(required), `missing ${required}`);
  }
});
