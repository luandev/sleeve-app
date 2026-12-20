import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createLibraryStore} from '../context/library-pages.mjs';
import {
  acceptGeneration,
  markQueueAvailability,
  reconcileRefresh,
  uniqueAlbums
} from '../context/library-refresh.mjs';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/missing-album.json');
const docPath = resolve(root, 'docs/features/library-refresh.md');
const catalogPath = resolve(root, 'apps/listener/src/useCatalog.ts');
const libraryPath = resolve(root, 'apps/listener/src/Library.tsx');
const listenerModule = resolve(root, 'apps/listener/src/library-refresh.mjs');
const appPath = resolve(root, 'public/app.js');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Library refresh documentation is checked on a full checkout';
const skipSources = (!existsSync(catalogPath) || !existsSync(libraryPath) || !existsSync(listenerModule)) && reducedTree
  && 'Listener refresh sources are checked on a full checkout';
const skipApp = !existsSync(appPath) && reducedTree && 'Browser refresh is checked when the reference app is present';

function loadFixture() {
  return JSON.parse(readFileSync(fixturePath, 'utf8'));
}

function albumsById(fixture, ids) {
  return ids.map(id => fixture.albums.find(album => album.id === id)).filter(Boolean);
}

test('same-timestamp deletion and addition restart a stale cursor and drop the removed row', async () => {
  let live = [
    {id: 'album-amber-a', title: 'Amber Ledger', artist: 'Copper Ensemble'},
    {id: 'album-amber-b', title: 'Amber Ledger', artist: 'Copper Ensemble'},
    {id: 'album-amber-c', title: 'Amber Ledger', artist: 'North Relay'},
    {id: 'album-amber-d', title: 'Amber Ledger', artist: 'North Relay'},
    {id: 'album-amber-e', title: 'Amber Ledger', artist: 'South Relay'}
  ];
  const store = createLibraryStore();
  const fetchPage = async (start, size) => ({items: live.slice(start, start + size), total: live.length});
  const first = await store.page({section: '3', query: 'amber', pageSize: 2, fetchPage});
  live = [
    {id: 'album-amber-a', title: 'Amber Ledger', artist: 'Copper Ensemble'},
    {id: 'album-amber-c', title: 'Amber Ledger', artist: 'North Relay'},
    {id: 'album-amber-d', title: 'Amber Ledger', artist: 'North Relay'},
    {id: 'album-amber-e', title: 'Amber Ledger', artist: 'South Relay'},
    {id: 'album-amber-f', title: 'Amber Ledger', artist: 'West Relay'}
  ];
  const stale = await store.page({section: '3', query: 'amber', pageSize: 2, cursor: first.nextCursor, fetchPage});
  assert.equal(stale.restartRequired, true);
  assert.deepEqual(stale.items, []);

  const refreshed = await store.page({section: '3', query: 'amber', pageSize: 2, fetchPage, refresh: true});
  const second = await store.page({section: '3', query: 'amber', pageSize: 2, cursor: refreshed.nextCursor, fetchPage});
  const third = await store.page({section: '3', query: 'amber', pageSize: 2, cursor: second.nextCursor, fetchPage});
  const ids = [...refreshed.items, ...second.items, ...third.items].map(album => album.id);
  assert.equal(ids.includes('album-amber-b'), false);
  assert.equal(ids.includes('album-amber-f'), true);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(refreshed.generation > first.generation, true);
});

test('replacement and stale artwork update the same album id', async () => {
  let live = [
    {id: 'album-amber-a', title: 'Amber Ledger', artist: 'Copper Ensemble', year: 2003, thumb: '/thumb/a'},
    {id: 'album-amber-b', title: 'Amber Ledger', artist: 'Copper Ensemble', year: 2011, thumb: '/thumb/b'}
  ];
  const store = createLibraryStore();
  const fetchPage = async (start, size) => ({items: live.slice(start, start + size), total: live.length});
  const first = await store.page({section: '3', pageSize: 2, fetchPage});
  live = [
    {id: 'album-amber-a', title: 'Amber Ledger', artist: 'Copper Ensemble', year: 2003, thumb: '/thumb/a'},
    {id: 'album-amber-b', title: 'Amber Ledger Remaster', artist: 'Copper Ensemble', year: 2011}
  ];
  const stale = await store.page({section: '3', pageSize: 2, cursor: first.nextCursor || 'dead:1:album-amber-b', fetchPage});
  if (first.nextCursor) assert.equal(stale.restartRequired, true);
  const refreshed = await store.page({section: '3', pageSize: 2, fetchPage, refresh: true});
  const replaced = refreshed.items.find(album => album.id === 'album-amber-b');
  assert.equal(replaced.title, 'Amber Ledger Remaster');
  assert.equal(replaced.thumb, undefined);
  assert.equal(refreshed.items.filter(album => album.id === 'album-amber-b').length, 1);
});

test('refresh keeps stable selection, query and playback intent from missing-album fixtures', () => {
  const fixture = loadFixture();
  for (const entry of fixture.cases) {
    const observed = reconcileRefresh({
      query: entry.input.query,
      selectedId: entry.input.selectedId,
      playingId: entry.input.playingId,
      playbackIntent: entry.input.playbackIntent,
      previousAlbums: fixture.albums,
      incomingAlbums: albumsById(fixture, entry.input.after),
      rowState: entry.input.rowState,
      currentGeneration: 2,
      pageGeneration: 2
    });
    assert.equal(observed.query, entry.expected.query, entry.name);
    assert.equal(observed.removedId, entry.expected.removedId, entry.name);
    assert.equal(observed.selectedId, entry.expected.selectedId, entry.name);
    assert.equal(observed.missing, entry.expected.missing, entry.name);
    assert.equal(observed.playbackIntent, entry.expected.playbackIntent, entry.name);
    assert.equal(observed.playingId, entry.expected.playingId, entry.name);
    assert.equal(observed.focusFallback, entry.expected.focusFallback, entry.name);
    assert.equal(observed.substituteId, null, entry.name);
    assert.equal(observed.restoredState, entry.expected.restoredState, entry.name);
  }
});

test('late pages are rejected and duplicate ids stay unique', () => {
  const previous = [{id: 'album-amber-a', title: 'Amber Ledger', artist: 'Copper Ensemble'}];
  const late = reconcileRefresh({
    query: 'amber',
    selectedId: 'album-amber-a',
    playingId: 'album-amber-a',
    playbackIntent: 'playing',
    previousAlbums: previous,
    incomingAlbums: [{id: 'album-amber-c', title: 'Amber Ledger', artist: 'North Relay'}],
    currentGeneration: 3,
    pageGeneration: 2
  });
  assert.equal(late.accepted, false);
  assert.equal(late.late, true);
  assert.deepEqual(late.albums.map(album => album.id), ['album-amber-a']);
  assert.equal(acceptGeneration(3, 2), false);
  assert.equal(acceptGeneration(3, 3), true);
  assert.deepEqual(
    uniqueAlbums([
      {id: 'album-amber-a'},
      {id: 'album-amber-a'},
      {id: 'album-amber-c'}
    ]).map(album => album.id),
    ['album-amber-a', 'album-amber-c']
  );
});

test('queue references stay unavailable without switching editions', () => {
  const marked = markQueueAvailability(
    [
      {album: {id: 'album-amber-b', title: 'Amber Ledger'}},
      {album: {id: 'album-amber-c', title: 'Amber Ledger'}}
    ],
    new Set(['album-amber-c'])
  );
  assert.equal(marked[0].available, false);
  assert.equal(marked[0].substituteId, null);
  assert.equal(marked[0].album.id, 'album-amber-b');
  assert.equal(marked[1].available, true);
});

test('owning document records refresh generation, rescan and missing-row fallback', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#56',
    '#55',
    '#129',
    'refresh generation',
    'rescan',
    'same timestamp',
    'stable id',
    'late page',
    'query',
    'missing row',
    'focus fallback',
    'playback',
    'never substitutes'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});

test('listener and browser expose deliberate refresh without clearing the query', {skip: skipSources}, () => {
  const catalog = readFileSync(catalogPath, 'utf8');
  const library = readFileSync(libraryPath, 'utf8');
  assert.match(catalog, /refresh/);
  assert.match(catalog, /acceptGeneration/);
  assert.match(library, /Refresh library/);
  assert.match(library, /no longer in this library/);
  assert.equal(readFileSync(listenerModule, 'utf8'), readFileSync(resolve(root, 'context/library-refresh.mjs'), 'utf8'));
});

test('browser reference refresh keeps search text', {skip: skipApp}, () => {
  const app = readFileSync(appPath, 'utf8');
  assert.match(app, /refreshLibrary/);
  assert.match(app, /refresh=1/);
});
