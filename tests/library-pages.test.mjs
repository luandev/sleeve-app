import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createLibraryStore, mergeAlbumPages, stableSort} from '../context/library-pages.mjs';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/cursor-pages.json');
const docPath = resolve(root, 'docs/features/library-pages.md');
const catalogPath = resolve(root, 'apps/listener/src/useCatalog.ts');
const libraryPath = resolve(root, 'apps/listener/src/Library.tsx');
const roomPath = resolve(root, 'apps/listener/src/ListeningRoom.tsx');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Library page documentation is checked on a full checkout';
const skipSources = (!existsSync(catalogPath) || !existsSync(libraryPath) || !existsSync(roomPath)) && reducedTree
  && 'Listener paging sources are checked on a full checkout';

function loadFixture() {
  return JSON.parse(readFileSync(fixturePath, 'utf8'));
}

function pager(albums, pageSize = 2) {
  const store = createLibraryStore();
  const fetchPage = async (start, size) => ({
    items: albums.slice(start, start + size),
    total: albums.length
  });
  return {
    store,
    page: (cursor = null) => store.page({section: '3', query: '', cursor, pageSize, fetchPage})
  };
}

test('equal titles sort by stable id and three pages recover five albums once', async () => {
  const fixture = loadFixture();
  const live = fixture.albums.map(album => ({...album}));
  const {page} = pager(live, fixture.pageSize);
  const first = await page();
  const second = await page(first.nextCursor);
  const third = await page(second.nextCursor);
  assert.deepEqual(first.items.map(album => album.id), ['album-amber-a', 'album-amber-b']);
  assert.deepEqual(second.items.map(album => album.id), ['album-amber-c', 'album-amber-d']);
  assert.deepEqual(third.items.map(album => album.id), ['album-amber-e']);
  const recovered = [...first.items, ...second.items, ...third.items].map(album => album.id);
  assert.deepEqual(recovered, ['album-amber-a', 'album-amber-b', 'album-amber-c', 'album-amber-d', 'album-amber-e']);
  assert.equal(new Set(recovered).size, 5);
  assert.equal(first.items.length <= fixture.pageSize, true);
  assert.equal(first.total, 5);
  assert.equal(first.partial, true);
  assert.equal(third.nextCursor, null);
});

test('first usable page stays bounded before the complete library transfer', async () => {
  const albums = Array.from({length: 40}, (_, index) => ({
    id: 'album-' + String(index + 1).padStart(2, '0'),
    title: 'Record ' + String(index + 1).padStart(2, '0'),
    artist: 'Artist'
  }));
  let fetched = 0;
  const store = createLibraryStore();
  const first = await store.page({
    section: '3',
    pageSize: 36,
    fetchPage: async (start, size) => {
      fetched += 1;
      return {items: albums.slice(start, start + size), total: albums.length};
    }
  });
  assert.equal(first.items.length, 36);
  assert.equal(first.total, 40);
  assert.equal(first.partial, true);
  assert.ok(first.nextCursor);
  assert.ok(fetched < 3);
  assert.ok(first.items.length < first.total);
});

test('insert expires the cursor, invalid cursor restarts, cancelled query returns no page', async () => {
  const fixture = loadFixture();
  let live = fixture.albums.map(album => ({...album}));
  const store = createLibraryStore();
  const fetchPage = async (start, size) => ({items: live.slice(start, start + size), total: live.length});
  const first = await store.page({section: '3', pageSize: 2, fetchPage});
  live = [...live, {id: 'album-amber-aa', title: 'Amber Ledger', artist: 'Copper Ensemble'}];
  const expired = await store.page({section: '3', pageSize: 2, cursor: first.nextCursor, fetchPage});
  assert.equal(expired.restartRequired, true);
  assert.deepEqual(expired.items, []);

  const invalid = await store.page({section: '3', pageSize: 2, cursor: 'snap-1:missing-album', fetchPage});
  assert.equal(invalid.restartRequired, true);
  assert.deepEqual(invalid.items, []);

  const cancelled = await store.page({
    section: '3',
    pageSize: 2,
    fetchPage,
    signal: AbortSignal.abort()
  });
  assert.equal(cancelled.cancelled, true);
  assert.deepEqual(cancelled.items, []);
});

test('refresh merge keeps one row per album id', () => {
  const merged = mergeAlbumPages(
    [{id: 'album-amber-a'}, {id: 'album-amber-b'}],
    [{id: 'album-amber-b'}, {id: 'album-amber-c'}]
  );
  assert.deepEqual(merged.map(album => album.id), ['album-amber-a', 'album-amber-b', 'album-amber-c']);
  const mutated = ['album-amber-a', 'album-amber-b', 'album-amber-d'];
  assert.notDeepEqual(merged.map(album => album.id), mutated);
});

test('stable sort uses artist, title and id', () => {
  const sorted = stableSort([
    {id: 'b', title: 'Amber Ledger', artist: 'Copper Ensemble'},
    {id: 'a', title: 'Amber Ledger', artist: 'Copper Ensemble'}
  ]);
  assert.deepEqual(sorted.map(album => album.id), ['a', 'b']);
});

test('owning document records bounded pages, cancellation and stale cursors', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#55',
    '#128',
    'bounded page',
    'stable',
    'filtered total',
    'partial count',
    'cancelled query',
    'stale',
    'restart',
    'first usable page',
    'unknown year',
    'unfiltered loaded pages'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});

test('listener loads one page at a time and can cancel the previous query', {skip: skipSources}, () => {
  const catalog = readFileSync(catalogPath, 'utf8');
  const library = readFileSync(libraryPath, 'utf8');
  const room = readFileSync(roomPath, 'utf8');
  assert.match(catalog, /AbortController/);
  assert.match(catalog, /nextCursor/);
  assert.match(catalog, /loadMore/);
  assert.match(catalog, /trailAlbums/);
  assert.doesNotMatch(catalog, /while \(active\)/);
  assert.match(library, /Load more records/);
  assert.match(library, /Refresh library/);
  assert.match(library, /Gathering your records/);
  assert.match(library, /No records match these filters/);
  assert.match(room, /albumPicks\(catalog\.trailAlbums/);
});
