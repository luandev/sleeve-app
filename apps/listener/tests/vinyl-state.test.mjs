import assert from 'node:assert/strict';
import test from 'node:test';
import { initialVinylState, transitionVinyl } from '../src/vinylState.ts';

const disc = albumId => ({ albumId, artwork: albumId + '-cover' });
const playback = (state, revision, albumId, playing, now) => transitionVinyl(state, {
  type: 'playback', snapshot: { revision, disc: albumId ? disc(albumId) : null, playing },
}, now);
const complete = (state, now = state.timer.due, token = state.timer.token) =>
  transitionVinyl(state, { type: 'complete', token }, now);

test('confirmed play extends, pause coasts, resume and same-album Next stay extended, Stop retracts', () => {
  const extending = playback(initialVinylState, 1, 'A', true, 0);
  assert.equal(extending.phase, 'extending');
  assert.equal(complete(extending, 359), extending);
  const spinning = complete(extending, 360);
  assert.equal(spinning.phase, 'spinning');
  const coasting = playback(spinning, 2, 'A', false, 400);
  assert.equal(coasting.phase, 'coasting');
  assert.equal(coasting.timer.due, 850);
  assert.equal(complete(coasting).phase, 'still');
  const resumed = playback(coasting, 3, 'A', true, 500);
  assert.equal(resumed.phase, 'spinning');
  assert.equal(complete(resumed, 850, coasting.timer.token), resumed);
  const next = playback(resumed, 4, 'A', true, 900);
  assert.equal(next.phase, 'spinning');
  assert.equal(next.timer, null);
  const stop = playback(next, 5, null, false, 1000);
  assert.equal(stop.phase, 'retracting');
  assert.equal(stop.timer.due, 1280);
  assert.equal(complete(stop).phase, 'hidden');
});

test('A to B to C before emergence completes keeps A art and reveals only C', () => {
  const a = playback(initialVinylState, 1, 'A', true, 0);
  const b = playback(a, 2, 'B', true, 100);
  const c = playback(b, 3, 'C', true, 200);
  assert.equal(c.phase, 'retracting');
  assert.deepEqual(c.displayed, disc('A'));
  assert.equal(c.timer, b.timer);
  assert.equal(complete(c, 360, a.timer.token), c);
  assert.equal(playback(c, 2, 'B', true, 375), c);
  const revealed = complete(c, 380);
  assert.deepEqual(revealed.displayed, disc('C'));
  assert.equal(revealed.phase, 'extending');
  assert.equal(complete(revealed).phase, 'spinning');
});

test('motion changes cancel pending transitions and keep still art until motion returns', () => {
  const extending = playback(initialVinylState, 1, 'A', true, 0);
  const reduced = transitionVinyl(extending, { type: 'motion', reduced: true }, 100);
  assert.equal(reduced.phase, 'still');
  assert.equal(reduced.timer, null);
  assert.equal(complete(reduced, 360, extending.timer.token), reduced);
  const replaced = playback(reduced, 2, 'B', true, 400);
  assert.deepEqual(replaced.displayed, disc('B'));
  assert.equal(replaced.phase, 'still');
  assert.equal(transitionVinyl(replaced, { type: 'motion', reduced: false }, 500).phase, 'spinning');
  assert.equal(playback(replaced, 3, null, false, 600).phase, 'hidden');
});
