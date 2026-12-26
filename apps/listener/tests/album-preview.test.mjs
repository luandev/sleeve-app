import test from 'node:test';
import assert from 'node:assert/strict';
import { createAlbumPreview, updateAlbumPreview } from '../src/albumPreview.ts';

const a = { id: 'a', title: 'Same title', artwork: 'cover-a' };
const b = { id: 'b', title: 'Same title', artwork: null };
const c = { id: 'c', title: 'Another title', artwork: 'cover-c' };
const update = (state, event) => updateAlbumPreview(state, event, [a, b, c]);
const initial = createAlbumPreview(a);

test('steps follow stable IDs and stop at collection boundaries without issuing transport commands', () => {
  assert.deepEqual(update(initial, { type: 'step', offset: -1 }), { state: initial });
  const next = update(initial, { type: 'step', offset: 1 });
  assert.deepEqual(next.state.preview, b);
  assert.equal(next.state.playing, a);
  assert.equal(next.intent, undefined);
  const last = update(next.state, { type: 'step', offset: 1 });
  assert.equal(last.state.preview, c);
  assert.deepEqual(update(last.state, { type: 'step', offset: 1 }), { state: last.state });
  assert.equal(update(next.state, { type: 'step', offset: -1 }).state.preview, null);
});

test('explicit Play emits once and artwork cannot overwrite the playing cover after returning', () => {
  const preview = update(initial, { type: 'step', offset: 1 }).state;
  const request = { type: 'artwork', id: 'b', generation: preview.generation, artwork: 'cover-b' };
  assert.equal(update(preview, request).state.preview.artwork, 'cover-b');
  const play = update(preview, { type: 'play' });
  assert.deepEqual(play.intent, { type: 'play-album', id: 'b' });
  assert.deepEqual(update(play.state, { type: 'play' }), { state: play.state });
  const back = update(play.state, { type: 'return' });
  assert.equal(back.intent, undefined);
  assert.equal(back.state.playing, a);
  assert.deepEqual(update(back.state, request), { state: back.state });
  const reopened = update(back.state, { type: 'step', offset: 1 }).state;
  assert.deepEqual(update(reopened, request), { state: reopened });
  assert.equal(update(play.state, { type: 'playing', album: b }).state.playing, b);
});
