import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/cursor-pages.json');
const docPath = resolve(root, 'docs/features/cursor-pages.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Cursor-page documentation is checked on a full checkout';
const requiredCases = [
  'three-pages-recover-five-once',
  'insert-expires-cursor',
  'stable-snapshot-after-insert',
  'invalid-cursor',
  'cancelled-query'
];

function loadFixture() {
  return JSON.parse(readFileSync(fixturePath, 'utf8'));
}

function hashSnapshot(snapshot) {
  return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (fixture.pageSize !== 2) throw new Error('page size two required');
  if (!Array.isArray(fixture.albums) || fixture.albums.length !== 5) throw new Error('five albums required');
  const titles = new Set(fixture.albums.map(album => album.title));
  if (titles.size !== 1) throw new Error('equal titles required');
  if (!Array.isArray(fixture.cases) || fixture.cases.length === 0) throw new Error('fixture needs cases');
  const names = new Set();
  for (const entry of fixture.cases) {
    if (!entry?.name || names.has(entry.name)) throw new Error(`${entry?.name || 'case'}: duplicate or missing name`);
    names.add(entry.name);
    if (typeof entry.reason !== 'string' || !entry.reason.trim()) throw new Error(`${entry.name}: reason required`);
    if (!entry.input || typeof entry.input !== 'object') throw new Error(`${entry.name}: explicit input required`);
    if (!entry.expected || typeof entry.expected !== 'object') throw new Error(`${entry.name}: expected result required`);
  }
  for (const required of requiredCases) {
    if (!names.has(required)) throw new Error(`missing case ${required}`);
  }
  return fixture;
}

function sortAlbums(albums, sortKey) {
  return [...albums].sort((left, right) => {
    const key = String(left[sortKey]).localeCompare(String(right[sortKey]));
    return key !== 0 ? key : String(left.id).localeCompare(String(right.id));
  });
}

function pageAfter(sorted, cursor, snapshot, pageSize) {
  if (cursor == null) return {rows: sorted.slice(0, pageSize), restartRequired: false};
  const [cursorSnapshot, cursorId] = String(cursor).split(':');
  if (cursorSnapshot !== snapshot) return {rows: [], restartRequired: true};
  const index = sorted.findIndex(album => album.id === cursorId);
  if (index < 0) return {rows: [], restartRequired: true};
  return {rows: sorted.slice(index + 1, index + 1 + pageSize), restartRequired: false};
}

function replay(fixture, entry) {
  const before = hashSnapshot(entry.input);
  let live = fixture.albums.map(album => ({...album}));
  const snapshotRows = fixture.albums.map(album => ({...album}));
  let snapshot = entry.input.snapshot;
  const pages = [];
  const recovered = [];
  let restartRequired = false;
  let expiredCursor = null;
  const cancelled = Boolean(entry.input.cancelled);

  if (!cancelled) {
    for (const request of entry.input.requests) {
      if (request.insert) {
        live = [...live, {...request.insert}];
        if (!entry.input.stableSnapshot) snapshot = 'snap-expired';
        continue;
      }
      const source = entry.input.stableSnapshot ? snapshotRows : live;
      const sorted = sortAlbums(source, fixture.sortKey);
      const page = pageAfter(sorted, request.cursor, entry.input.stableSnapshot ? entry.input.snapshot : snapshot, fixture.pageSize);
      if (page.restartRequired) {
        restartRequired = true;
        expiredCursor = request.cursor;
        break;
      }
      const ids = page.rows.map(album => album.id);
      pages.push(ids);
      recovered.push(...ids);
    }
  }

  const observed = {
    pages,
    recovered,
    restartRequired,
    expiredCursor,
    cancelled
  };
  assert.equal(hashSnapshot(entry.input), before, `${entry.name}: inputs mutated`);
  return observed;
}

test('cursor page fixtures load with five equal titles and required cases', () => {
  const fixture = validateFixture(loadFixture());
  assert.equal(fixture.cases.length, requiredCases.length);
});

test('three pages recover all five equal-title albums exactly once', () => {
  const fixture = validateFixture(loadFixture());
  const entry = fixture.cases.find(item => item.name === 'three-pages-recover-five-once');
  const observed = replay(fixture, entry);
  assert.deepEqual(observed.pages, entry.expected.pages);
  assert.deepEqual(observed.recovered, entry.expected.recovered);
  assert.equal(new Set(observed.recovered).size, 5);
  assert.equal(observed.restartRequired, false);
});

test('insert expires the cursor, stable snapshot keeps five, invalid and cancelled queries stay empty', () => {
  const fixture = validateFixture(loadFixture());
  for (const name of ['insert-expires-cursor', 'stable-snapshot-after-insert', 'invalid-cursor', 'cancelled-query']) {
    const entry = fixture.cases.find(item => item.name === name);
    const observed = replay(fixture, entry);
    assert.deepEqual(observed.pages, entry.expected.pages, name);
    assert.deepEqual(observed.recovered, entry.expected.recovered, name);
    assert.equal(observed.restartRequired, entry.expected.restartRequired, name);
    if (entry.expected.expiredCursor) assert.equal(observed.expiredCursor, entry.expected.expiredCursor, name);
    if (entry.expected.cancelled) assert.equal(observed.cancelled, true, name);
  }
});

test('duplicate names, a missing case and a mutated expected field fail locally', () => {
  const fixture = validateFixture(loadFixture());
  const duplicate = structuredClone(fixture);
  duplicate.cases.push(structuredClone(duplicate.cases[0]));
  assert.throws(() => validateFixture(duplicate), /duplicate or missing name/);

  const missing = structuredClone(fixture);
  missing.cases = missing.cases.filter(entry => entry.name !== 'invalid-cursor');
  assert.throws(() => validateFixture(missing), /missing case invalid-cursor/);

  const mutated = structuredClone(fixture.cases.find(entry => entry.name === 'three-pages-recover-five-once'));
  mutated.expected.recovered = mutated.expected.recovered.slice(0, 4);
  const observed = replay(fixture, mutated);
  assert.notDeepEqual(observed.recovered, mutated.expected.recovered);
});

test('owning document records cursor pages, equal titles and explicit restart', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#128',
    '#55',
    '#86',
    'equal titles',
    'stable id',
    'three pages',
    'exactly once',
    'expire the cursor',
    'explicit restart',
    'stable snapshot',
    'silent loss',
    'invalid cursor',
    'cancelled query'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});
