import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleCoverEdges, createCoverEdgeCache, FALLBACK_COLOR} from '../apps/listener/src/visual/cover-edges.mjs';

const red = [255, 0, 0], blue = [0, 0, 255], green = [0, 255, 0], gold = [255, 180, 0];
function fixture() {
  const width = 5, height = 5, data = new Uint8ClampedArray(width * height * 4);
  const put = (x, y, rgb, alpha = 255) => data.set([...rgb, alpha], (y * width + x) * 4);
  for (let i = 1; i < 4; i++) {
    put(i, 0, red); put(4, i, blue); put(i, 4, green); put(0, i, gold);
  }
  put(2, 2, [255, 0, 255]);
  put(2, 0, blue, 0);
  return {width, height, data};
}
const expected = {top:red, right:blue, bottom:green, left:gold};

test('samples only opaque outer edges, without corners or central artwork', () => {
  assert.deepEqual(sampleCoverEdges(fixture()), expected);
});

test('missing and transparent pixels fall back, while one pixel supplies each side', () => {
  const fallback = {top:FALLBACK_COLOR, right:FALLBACK_COLOR, bottom:FALLBACK_COLOR, left:FALLBACK_COLOR};
  assert.deepEqual(sampleCoverEdges(null), fallback);
  assert.deepEqual(sampleCoverEdges({width:1,height:1,data:new Uint8Array(4)}), fallback);
  assert.deepEqual(sampleCoverEdges({width:1,height:1,data:new Uint8Array([1,2,3,255])}),
    {top:[1,2,3],right:[1,2,3],bottom:[1,2,3],left:[1,2,3]});
  assert.deepEqual(sampleCoverEdges({width:3,height:3,data:new Uint8Array(4)}), fallback);
});

test('averages edge pixels independently and keeps empty sides neutral', () => {
  const image = {width:4,height:3,data:new Uint8Array(4 * 3 * 4)};
  image.data.set([20, 40, 60, 255], 4);
  image.data.set([40, 80, 100, 128], 8);
  assert.deepEqual(sampleCoverEdges(image),
    {top:[30,60,80],right:FALLBACK_COLOR,bottom:FALLBACK_COLOR,left:FALLBACK_COLOR});
});

test('revision cache samples once, evicts least recently used, and retries missing images', () => {
  let calls = 0;
  const cache = createCoverEdgeCache({maxEntries:2, sample: image => { calls++; return sampleCoverEdges(image); }});
  assert.deepEqual(cache.get('a', fixture()), expected);
  assert.deepEqual(cache.get('a', fixture()), expected);
  assert.equal(calls, 1);
  cache.get('b', fixture()); cache.get('a', fixture()); cache.get('c', fixture());
  cache.get('b', fixture());
  assert.equal(calls, 4);
  cache.get('missing', null); cache.get('missing', fixture());
  assert.equal(calls, 6);
  assert.throws(() => createCoverEdgeCache({maxEntries:0}), RangeError);
  assert.throws(() => cache.get('', fixture()), TypeError);
  assert.throws(() => { cache.get('missing', fixture()).top[0] = 3; }, TypeError);
});
