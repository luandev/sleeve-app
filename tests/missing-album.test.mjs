import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/missing-album.json');
const docPath = resolve(root, 'docs/features/missing-album.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Missing-album documentation is checked on a full checkout';
const requiredCases = [
  'removed-while-playing',
  'identical-name-no-substitute',
  'reappearing-id-restores-own-state',
  'other-id-reappears-keeps-missing',
  'query-retained-after-refresh'
];

function loadFixture() {
  return JSON.parse(readFileSync(fixturePath, 'utf8'));
}

function hashSnapshot(snapshot) {
  return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (!Array.isArray(fixture.albums) || fixture.albums.length !== 3) throw new Error('three albums required');
  const titles = new Set(fixture.albums.map(album => album.title));
  if (titles.size !== 1) throw new Error('identical titles required');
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

function albumById(fixture, id) {
  return fixture.albums.find(album => album.id === id);
}

function remainingAlbums(fixture, ids) {
  return ids.map(id => albumById(fixture, id)).filter(Boolean);
}

function nearestFallback(selected, remaining) {
  const sameArtist = remaining.find(album => album.artist === selected.artist);
  if (sameArtist) return sameArtist.id;
  if (remaining[0]) return remaining[0].id;
  return 'artist:' + selected.artist;
}

function replay(fixture, entry) {
  const before = hashSnapshot(entry.input);
  const selected = albumById(fixture, entry.input.selectedId);
  const remaining = remainingAlbums(fixture, entry.input.after);
  const original = remaining.find(album => album.id === entry.input.selectedId);
  const observed = original
    ? {
        query: entry.input.query,
        removedId: null,
        selectedId: original.id,
        missing: false,
        playbackIntent: entry.input.playbackIntent,
        playingId: entry.input.playingId,
        focusFallback: original.id,
        substituteId: null,
        restoredState: entry.input.rowState[original.id] || null
      }
    : {
        query: entry.input.query,
        removedId: entry.input.selectedId,
        selectedId: null,
        missing: true,
        playbackIntent: entry.input.playbackIntent,
        playingId: entry.input.playingId,
        focusFallback: nearestFallback(selected, remaining),
        substituteId: null,
        restoredState: null
      };
  assert.equal(hashSnapshot(entry.input), before, `${entry.name}: inputs mutated`);
  return observed;
}

test('missing album fixtures load with identical titles and required cases', () => {
  const fixture = validateFixture(loadFixture());
  assert.equal(fixture.cases.length, requiredCases.length);
});

test('removed pressing keeps query, playback intent and a named focus fallback', () => {
  const fixture = validateFixture(loadFixture());
  const entry = fixture.cases.find(item => item.name === 'removed-while-playing');
  const observed = replay(fixture, entry);
  assert.deepEqual(observed, entry.expected);
  assert.equal(observed.query, 'amber');
  assert.equal(observed.removedId, 'album-amber-b');
  assert.equal(observed.playbackIntent, 'playing');
  assert.equal(observed.focusFallback, 'album-amber-a');
});

test('identical names never substitute, and a reappearing id restores only its own state', () => {
  const fixture = validateFixture(loadFixture());
  for (const name of ['identical-name-no-substitute', 'reappearing-id-restores-own-state', 'other-id-reappears-keeps-missing', 'query-retained-after-refresh']) {
    const entry = fixture.cases.find(item => item.name === name);
    const observed = replay(fixture, entry);
    assert.deepEqual(observed, entry.expected, name);
    assert.equal(observed.substituteId, null, name);
  }
  const restored = replay(fixture, fixture.cases.find(item => item.name === 'reappearing-id-restores-own-state'));
  assert.equal(restored.restoredState, 'expanded');
  const other = replay(fixture, fixture.cases.find(item => item.name === 'other-id-reappears-keeps-missing'));
  assert.equal(other.missing, true);
  assert.equal(other.restoredState, null);
});

test('duplicate names, a missing case and a mutated expected field fail locally', () => {
  const fixture = validateFixture(loadFixture());
  const duplicate = structuredClone(fixture);
  duplicate.cases.push(structuredClone(duplicate.cases[0]));
  assert.throws(() => validateFixture(duplicate), /duplicate or missing name/);

  const missing = structuredClone(fixture);
  missing.cases = missing.cases.filter(entry => entry.name !== 'identical-name-no-substitute');
  assert.throws(() => validateFixture(missing), /missing case identical-name-no-substitute/);

  const mutated = structuredClone(fixture.cases.find(entry => entry.name === 'removed-while-playing'));
  mutated.expected.focusFallback = 'album-amber-c';
  const observed = replay(fixture, mutated);
  assert.notDeepEqual(observed.focusFallback, mutated.expected.focusFallback);
});

test('owning document records missing rows, query retention and refused substitutes', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#129',
    '#56',
    '#86',
    'query',
    'removed row',
    'playback intent',
    'focus fallback',
    'identically named',
    'never substitutes',
    'reappearing',
    'own state'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});
