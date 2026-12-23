import assert from 'node:assert/strict';
import test from 'node:test';
import { mapSleeveEmitters } from '../src/visual/sleeveEmitters.ts';
import { sampleCoverEdges } from '../src/visual/cover-edges.mjs';

const colors = { top: [255, 0, 0], right: [0, 0, 255], bottom: [0, 255, 0], left: [255, 215, 0] };
const renderer = { x: 0, y: 0, width: 400, height: 800 };
const sleeve = { x: 100, y: 300, width: 200, height: 200 };
const map = (options = {}) => mapSleeveEmitters({ sleeve, renderer, colors, ...options });
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} != ${expected}`);

test('portrait maps all four visible edges with upward renderer Y and cached RGB', () => {
  const expected = [[0.5, 0.625, 0, 1 / 800], [0.75, 0.5, 1 / 400, 0],
    [0.5, 0.375, 0, -1 / 800], [0.25, 0.5, -1 / 400, 0]];
  map().forEach((emitter, i) => {
    [emitter.x, emitter.y, emitter.vx, emitter.vy].forEach((v, j) => close(v, expected[i][j]));
    assert.deepEqual(emitter.color, colors[emitter.edge]);
  });
  assert.equal(map().length, 4);
});

test('letterboxing and renderer offsets use displayed bounds, not full image dimensions', () => {
  const result = map({ renderer: { x: 50, y: 30, width: 1000, height: 500 },
    sleeve: { x: 450, y: 180, width: 200, height: 200 } });
  assert.deepEqual(result.map(e => [e.x, e.y]), [[0.5, 0.7], [0.6, 0.5], [0.5, 0.30000000000000004], [0.4, 0.5]]);
});

test('clockwise rotation moves the top color to the right and rotates its normal', () => {
  const [top] = map({ rotationDegrees: 90 });
  close(top.x, 0.75); close(top.y, 0.5); close(top.vx, 1 / 400); close(top.vy, 0);
  assert.deepEqual(top.color, colors.top);
});

test('every velocity points outward in screen space across rotations and aspect ratios', () => {
  for (const rotationDegrees of [0, 37, 90, 180, 270, -45, 720]) {
    for (const [width, height] of [[400, 800], [1200, 600]]) {
      const bounds = { x: 0, y: 0, width, height };
      const rect = { x: width / 2 - 80, y: height / 2 - 60, width: 160, height: 120 };
      const emitters = map({ sleeve: rect, renderer: bounds, rotationDegrees, samplesPerEdge: 4, speedPixels: 20 });
      assert.equal(emitters.length, 16);
      for (const e of emitters) {
        const dx = (e.x - 0.5) * width, dy = (0.5 - e.y) * height;
        const vx = e.vx * width, vy = -e.vy * height;
        assert.ok(dx * vx + dy * vy > 0);
        close(Math.hypot(vx, vy), 20);
      }
    }
  }
});

test('quarter turns retain every sample when the sleeve exactly fills the renderer', () => {
  const bounds = { x: 0, y: 0, width: 100, height: 100 };
  for (const rotationDegrees of [0, 90, 180, 270, 360, -90, -180, -270, 630]) {
    const result = map({ sleeve: bounds, renderer: bounds, rotationDegrees, samplesPerEdge: 4 });
    assert.equal(result.length, 16, `rotation ${rotationDegrees}`);
    for (const edge of Object.keys(colors)) assert.equal(result.filter(e => e.edge === edge).length, 4);
    for (const e of result) {
      assert.ok(e.x === 0 || e.x === 1 || e.y === 0 || e.y === 1);
      assert.ok((e.x - 0.5) * e.vx + (e.y - 0.5) * e.vy > 0);
    }
  }
});

test('zero, negative and nonfinite dimensions or options return no emitters', () => {
  for (const key of ['sleeve', 'renderer']) {
    for (const size of [0, -1, NaN, Infinity]) {
      for (const dimension of ['width', 'height']) assert.deepEqual(map({ [key]: { ...sleeve, [dimension]: size } }), []);
    }
    assert.deepEqual(map({ [key]: { ...sleeve, x: NaN } }), []);
  }
  for (const options of [{ rotationDegrees: Infinity }, { samplesPerEdge: 0 }, { samplesPerEdge: 1.5 },
    { speedPixels: -1 }, { speedPixels: 0 }, { speedPixels: NaN }, { colors: { ...colors, top: [256, 0, 0] } }]) {
    assert.deepEqual(map(options), []);
  }
});

test('caps work at sixteen emitters and skips samples outside the renderer', () => {
  assert.equal(map({ samplesPerEdge: Number.MAX_SAFE_INTEGER }).length, 16);
  const partial = map({ sleeve: { ...sleeve, x: -100 } });
  assert.deepEqual(partial.map(e => e.edge), ['top', 'right', 'bottom']);
  assert.deepEqual(map({ sleeve: { ...sleeve, x: -1000 } }), []);
});

test('accepts sampler output and copies colors without reading pixels or mutating inputs', () => {
  const palette = sampleCoverEdges({ width: 1, height: 1, data: new Uint8Array([20, 30, 40, 255]) });
  const options = Object.freeze({ sleeve: Object.freeze(sleeve), renderer: Object.freeze(renderer), colors: palette });
  const result = mapSleeveEmitters(options);
  assert.deepEqual(result.map(e => e.color), Array(4).fill([20, 30, 40]));
  result[0].color[0] = 99;
  assert.deepEqual(mapSleeveEmitters(options)[0].color, [20, 30, 40]);
});
