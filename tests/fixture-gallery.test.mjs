import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {
  CLOCK_MS,
  REQUIRED_CASES,
  createFixtureGallery,
  createSeed,
  liveDependency,
  validateSeed
} from '../context/fixture-gallery.mjs';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/fixture-gallery.json');
const docPath = resolve(root, 'docs/features/fixture-gallery.md');
const listenerModule = resolve(root, 'apps/listener/src/fixture-gallery.mjs');
const contextModule = resolve(root, 'context/fixture-gallery.mjs');
const layoutPath = resolve(root, 'apps/listener/src/app/_layout.tsx');
const indexPath = resolve(root, 'apps/listener/src/app/index.tsx');
const roomPath = resolve(root, 'apps/listener/src/ListeningRoom.tsx');
const galleryPath = resolve(root, 'apps/listener/gallery/FixtureGallery.tsx');
const stagePath = resolve(root, 'apps/listener/src/RecordStage.tsx');
const rowPath = resolve(root, 'apps/listener/src/TrackRow.tsx');
const actionPath = resolve(root, 'apps/listener/src/design.tsx');
const statusPath = resolve(root, 'apps/listener/src/StatusSurface.tsx');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Fixture-gallery documentation is checked on a full checkout';
const skipSources = (!existsSync(layoutPath) || !existsSync(galleryPath) || !existsSync(listenerModule))
  && reducedTree && 'Listener gallery sources are checked on a full checkout';

function loadFixture() {
  return JSON.parse(readFileSync(fixturePath, 'utf8'));
}

function hashSnapshot(snapshot) {
  return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
}

test('fixture gallery seed loads without a live service', () => {
  const fixture = loadFixture();
  const expected = fixture.cases.find(entry => entry.name === 'seed-accepted').expected;
  const seed = createSeed();
  assert.equal(seed.network, expected.network);
  assert.equal(seed.clockMs, expected.clockMs);
  assert.equal(seed.theme, expected.theme);
  assert.equal(seed.viewport, expected.viewport);
  assert.equal(CLOCK_MS, 0);
  assert.equal(liveDependency(seed), false);
  for (const name of REQUIRED_CASES) {
    if (['dark', 'light'].includes(name)) {
      assert.equal(seed.examples.some(example => example.theme === name), true);
    } else if (['compact', 'wide'].includes(name)) {
      assert.equal(seed.examples.some(example => example.layout === name), true);
    } else {
      assert.equal(seed.examples.some(example => example.caseName === name), true);
    }
  }
});

test('theme and viewport can change on the same seed', () => {
  const fixture = loadFixture();
  const entry = fixture.cases.find(item => item.name === 'theme-and-viewport-change');
  const gallery = createFixtureGallery();
  gallery.setTheme(entry.input.theme);
  const snap = gallery.setViewport(entry.input.viewport);
  assert.equal(snap.theme, entry.expected.theme);
  assert.equal(snap.viewport, entry.expected.viewport);
  assert.equal(snap.network, false);
});

test('reset restores the starting gallery seed', () => {
  const fixture = loadFixture();
  const expected = fixture.cases.find(entry => entry.name === 'reset-restores-start').expected;
  const gallery = createFixtureGallery();
  gallery.setTheme('light');
  gallery.setViewport('wide');
  gallery.setReducedMotion(true);
  const snap = gallery.reset();
  assert.equal(snap.theme, expected.theme);
  assert.equal(snap.viewport, expected.viewport);
  assert.equal(snap.reducedMotion, expected.reducedMotion);
  assert.equal(snap.focus, expected.focus);
});

test('live dependencies and missing cases are rejected', () => {
  const fixture = loadFixture();
  const seed = createSeed();
  const before = hashSnapshot(seed);
  const live = structuredClone(seed);
  live.examples[0].thumb = fixture.cases.find(entry => entry.name === 'live-dependency-rejected').input.thumb;
  assert.throws(() => validateSeed(live), /live dependency/);

  const missing = structuredClone(seed);
  const removed = fixture.cases.find(entry => entry.name === 'missing-case-rejected').input.caseName;
  missing.examples = missing.examples.filter(example => example.caseName !== removed);
  assert.throws(() => validateSeed(missing), /missing case empty/);
  assert.equal(hashSnapshot(seed), before);
});

test('named examples keep roles, labels, focus order and no clipping', () => {
  const fixture = loadFixture();
  const expected = fixture.cases.find(entry => entry.name === 'named-examples-keep-labels-and-focus').expected;
  const gallery = createFixtureGallery();
  const named = gallery.namedExamples();
  assert.equal(named.length > 0, true);
  for (const example of named) {
    assert.equal(typeof example.role, 'string');
    assert.equal(example.accessibleName.trim().length > 0, true);
    assert.equal(example.clip, expected.clip);
    assert.deepEqual(example.focusOrder, expected.focusOrder);
  }
  const snap = gallery.snapshot();
  assert.deepEqual(snap.focusOrder, expected.focusOrder);
  assert.equal(snap.examples.every(example => example.wrap === true && example.minTarget >= 48), true);
});

test('a mutated expected focus order fails locally', () => {
  const fixture = loadFixture();
  const expected = fixture.cases.find(entry => entry.name === 'named-examples-keep-labels-and-focus').expected;
  const mutated = structuredClone(expected);
  mutated.focusOrder = ['Play Amber'];
  const snap = createFixtureGallery().snapshot();
  assert.notDeepEqual(snap.focusOrder, mutated.focusOrder);
});

test('listener gallery module matches the context copy', {skip: skipSources}, () => {
  assert.equal(readFileSync(listenerModule, 'utf8'), readFileSync(contextModule, 'utf8'));
});

test('production sources do not import the gallery and the renderer uses real components', {skip: skipSources}, () => {
  const production = [layoutPath, indexPath, roomPath].map(path => readFileSync(path, 'utf8')).join('\n');
  assert.equal(production.includes('FixtureGallery'), false);
  assert.equal(production.includes('fixture-gallery'), false);
  assert.equal(production.includes('SLEEVE_FIXTURE_GALLERY'), false);
  const gallery = readFileSync(galleryPath, 'utf8');
  assert.match(gallery, /from "\.\.\/src\/design"/);
  assert.match(gallery, /RecordStage/);
  assert.match(gallery, /TrackRow/);
  assert.match(gallery, /StatusSurface/);
  assert.match(readFileSync(stagePath, 'utf8'), /Cover unavailable/);
  assert.match(readFileSync(rowPath, 'utf8'), /Inspect /);
  assert.match(readFileSync(actionPath, 'utf8'), /export function Action/);
  assert.match(readFileSync(statusPath, 'utf8'), /export function StatusSurface/);
});

test('owning document records the gallery seed, rejected live cases and production exclusion', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#83',
    '#40',
    '#116',
    '#118',
    '#45',
    '#139',
    'busy',
    'empty',
    'disabled',
    'selected',
    'error',
    'focus',
    'reset',
    'reduced motion',
    'live dependencies',
    'missing cases',
    'long translations',
    'right-to-left',
    'no art',
    'extreme artwork',
    'production',
    'node --test tests/fixture-gallery.test.mjs'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});
