import test from 'node:test';
import assert from 'node:assert/strict';
import { createCardSelection, reduceCardSelection as reduce, resolveDestination } from '../src/cardSelection.ts';

test('named destinations resolve to album, stack cards or liner pages', () => {
  assert.deepEqual(resolveDestination('Album'), { surface: 'album' });
  for (const card of ['Tracks', 'Queue', 'Info', 'Files', 'Summary']) {
    assert.deepEqual(resolveDestination(card), { surface: 'stack', card });
  }
  for (const page of ['Artwork', 'Notes', 'Lyrics']) {
    assert.deepEqual(resolveDestination(page), { surface: 'notes', page });
  }
});

test('a lyrics pin survives album changes without leaking old or late content', () => {
  const lyrics = reduce(createCardSelection('A'), { type: 'select', destination: 'Lyrics' });
  const old = { type: 'response', albumId: 'A', destination: 'Lyrics', generation: lyrics.generation, text: 'Synthetic text' };
  const pinned = reduce(reduce(lyrics, old), { type: 'pin' });
  const next = reduce(pinned, { type: 'album', albumId: 'B' });
  assert.equal(next.destination, 'Lyrics');
  assert.deepEqual(next.content, { status: 'pending' });
  assert.equal(reduce(next, old), next);
  const missing = reduce(next, { ...old, albumId: 'B', generation: next.generation, text: null });
  assert.deepEqual(missing.content, { status: 'unavailable' });
  const unpinned = reduce(missing, { type: 'unpin' });
  assert.deepEqual(unpinned, { ...missing, pinned: null });
  assert.equal(reduce(unpinned, { type: 'timer' }), unpinned);
  const back = reduce(reduce(unpinned, { type: 'album', albumId: 'A' }), { type: 'select', destination: 'Lyrics' });
  assert.equal(reduce(back, old), back);
});
