import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/visual-scenes.json');
const docPath = resolve(root, 'docs/features/visual-scenes.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Visual-scene documentation is checked on a full checkout';
const requiredSceneFields = ['viewport', 'theme', 'seed', 'fontReady', 'reducedMotion', 'stableRegion'];

function loadFixture() {
  return JSON.parse(readFileSync(fixturePath, 'utf8'));
}

function hashSnapshot(snapshot) {
  return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (fixture.clock !== '2026-12-20T00:00:00Z') throw new Error('fixed clock required');
  if (fixture.artwork !== 'amber-cover') throw new Error('synthetic artwork required');
  if (!Array.isArray(fixture.allowedMasks) || fixture.allowedMasks.join() !== 'timestamp') {
    throw new Error('only timestamp mask allowed');
  }
  if (!fixture.viewports?.compact || !fixture.viewports?.wide) throw new Error('compact and wide viewports required');
  if (!Array.isArray(fixture.scenes) || fixture.scenes.length === 0) throw new Error('scenes required');
  if (!Array.isArray(fixture.cases) || fixture.cases.length === 0) throw new Error('cases required');
  const names = new Set();
  const viewports = new Set();
  for (const scene of fixture.scenes) {
    if (!scene?.name || names.has(scene.name)) throw new Error('duplicate or missing scene name');
    names.add(scene.name);
    for (const field of requiredSceneFields) {
      if (scene[field] == null || scene[field] === '') throw new Error(`${scene.name}: ${field} required`);
    }
    if (!['compact', 'wide'].includes(scene.viewport)) throw new Error(`${scene.name}: viewport required`);
    if (!['dark', 'light'].includes(scene.theme)) throw new Error(`${scene.name}: theme required`);
    if (typeof scene.fontReady !== 'boolean' || scene.fontReady !== true) throw new Error(`${scene.name}: font readiness required`);
    if (typeof scene.reducedMotion !== 'boolean') throw new Error(`${scene.name}: reduced motion required`);
    if (scene.artwork !== fixture.artwork) throw new Error(`${scene.name}: synthetic artwork required`);
    if (scene.clock !== fixture.clock) throw new Error(`${scene.name}: fixed clock required`);
    if (!Array.isArray(scene.masks) || scene.masks.some(mask => mask !== 'timestamp')) {
      throw new Error(`${scene.name}: mask-not-allowed`);
    }
    if (!Array.isArray(scene.controls) || scene.controls.length === 0) throw new Error(`${scene.name}: controls required`);
    viewports.add(scene.viewport);
  }
  if (!viewports.has('compact') || !viewports.has('wide')) throw new Error('compact and wide scenes required');
  const caseNames = new Set();
  for (const entry of fixture.cases) {
    if (!entry?.name || caseNames.has(entry.name)) throw new Error(`${entry?.name || 'case'}: duplicate or missing name`);
    caseNames.add(entry.name);
    if (typeof entry.reason !== 'string' || !entry.reason.trim()) throw new Error(`${entry.name}: reason required`);
    if (!entry.input || typeof entry.input !== 'object') throw new Error(`${entry.name}: explicit input required`);
    if (!entry.expected || typeof entry.expected !== 'object') throw new Error(`${entry.name}: expected result required`);
  }
  return fixture;
}

function sceneByName(fixture, name) {
  const scene = fixture.scenes.find(entry => entry.name === name);
  if (!scene) throw new Error(`missing scene ${name}`);
  return scene;
}

function compareScene(baseline, observed) {
  if ((observed.masks || baseline.masks).some(mask => mask !== 'timestamp')) {
    return {accepted: false, reason: 'mask-not-allowed'};
  }
  const before = baseline.controls[0];
  const after = observed.controls[0];
  if (after.clipped || after.label !== before.label) {
    return {accepted: false, reason: 'clipped-label', viewport: baseline.viewport};
  }
  if (after.x !== before.x || after.y !== before.y) {
    return {accepted: false, reason: 'moved-action', viewport: baseline.viewport};
  }
  return {accepted: true, masked: ['timestamp'], reason: 'stable'};
}

function observe(scene, input) {
  const next = structuredClone(scene);
  if (input.timestamp) next.timestamp = input.timestamp;
  if (input.masks) next.masks = input.masks;
  if (input.control) {
    next.controls[0] = {...next.controls[0], ...input.control};
  }
  return next;
}

test('visual scene fixtures name viewport, theme, seed, fonts, motion and stable region', () => {
  const fixture = validateFixture(loadFixture());
  for (const scene of fixture.scenes) {
    assert.equal(typeof scene.viewport, 'string');
    assert.equal(typeof scene.theme, 'string');
    assert.equal(typeof scene.seed, 'string');
    assert.equal(scene.fontReady, true);
    assert.equal(typeof scene.reducedMotion, 'boolean');
    assert.equal(typeof scene.stableRegion, 'string');
    assert.deepEqual(scene.masks, ['timestamp']);
  }
});

test('timestamp-only changes are accepted and control changes stay detectable in both widths', () => {
  const fixture = validateFixture(loadFixture());
  const before = hashSnapshot(fixture);
  for (const entry of fixture.cases) {
    if (entry.name === 'extra-mask-rejected') {
      const scene = structuredClone(fixture.scenes[0]);
      scene.masks = entry.input.masks;
      assert.throws(() => validateFixture({...fixture, scenes: [scene, fixture.scenes[1]]}), /mask-not-allowed/);
      assert.equal(entry.expected.reason, 'mask-not-allowed');
      continue;
    }
    const baseline = sceneByName(fixture, entry.input.scene);
    const result = compareScene(baseline, observe(baseline, entry.input));
    assert.equal(result.accepted, entry.expected.accepted, entry.name);
    assert.equal(result.reason, entry.expected.reason, entry.name);
    if (entry.expected.viewport) assert.equal(result.viewport, entry.expected.viewport, entry.name);
    if (entry.expected.masked) assert.deepEqual(result.masked, entry.expected.masked, entry.name);
  }
  assert.equal(hashSnapshot(fixture), before);
});

test('missing scene fields and a mutated expected reason fail locally', () => {
  const fixture = validateFixture(loadFixture());
  const missing = structuredClone(fixture);
  delete missing.scenes[0].viewport;
  assert.throws(() => validateFixture(missing), /viewport required/);

  const live = structuredClone(fixture);
  live.scenes[0].artwork = 'live-thumb';
  assert.throws(() => validateFixture(live), /synthetic artwork required/);

  const expected = fixture.cases.find(entry => entry.name === 'moved-action-compact').expected;
  const baseline = sceneByName(fixture, 'gallery-action-compact-dark');
  const moved = fixture.cases.find(entry => entry.name === 'moved-action-compact');
  const result = compareScene(baseline, observe(baseline, moved.input));
  assert.equal(result.reason, expected.reason);
  const mutated = structuredClone(expected);
  mutated.reason = 'stable';
  assert.notEqual(result.reason, mutated.reason);
});

test('owning document records masks, widths and rejected control changes', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#138',
    '#116',
    '#139',
    'viewport',
    'theme',
    'seed',
    'font readiness',
    'reduced motion',
    'stable region',
    'timestamp',
    'moved action',
    'clipped label',
    'compact',
    'wide',
    'fixed clock',
    'synthetic artwork'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});
