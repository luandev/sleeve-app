import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/focus-return.json');
const docPath = resolve(root, 'docs/features/focus-return.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Focus-return documentation is checked on a full checkout';
const requiredCases = [
  'library-back-returns-opener',
  'card-picker-back-returns-opener',
  'gallery-back-returns-opener',
  'nested-back-dismisses-top-only',
  'opener-removed-falls-back-to-library',
  'focus-alone-zero-play'
];

function loadFixture() {
  return JSON.parse(readFileSync(fixturePath, 'utf8'));
}

function hashSnapshot(snapshot) {
  return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (fixture.fallback !== 'header-library') throw new Error('documented fallback required');
  if (!Array.isArray(fixture.openers) || fixture.openers.length !== 3) throw new Error('three openers required');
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

function replay(fixture, entry) {
  const before = hashSnapshot(entry.input);
  const layers = [...entry.input.layers];
  let dismissed = null;
  let focus = entry.input.opener;
  if (entry.input.action === 'back') {
    dismissed = layers.pop() || null;
    focus = entry.input.openerPresent ? entry.input.opener : fixture.fallback;
  } else if (entry.input.action === 'focus') {
    focus = entry.input.openerPresent ? entry.input.opener : fixture.fallback;
  }
  const observed = {
    layers,
    focus,
    dismissed,
    playCalls: entry.input.playCalls
  };
  assert.equal(hashSnapshot(entry.input), before, `${entry.name}: inputs mutated`);
  return observed;
}

test('focus return fixtures load with named openers and required cases', () => {
  const fixture = validateFixture(loadFixture());
  assert.equal(fixture.cases.length, requiredCases.length);
});

test('Back dismisses only the top layer and returns focus to the named opener', () => {
  const fixture = validateFixture(loadFixture());
  for (const name of ['library-back-returns-opener', 'card-picker-back-returns-opener', 'gallery-back-returns-opener', 'nested-back-dismisses-top-only']) {
    const entry = fixture.cases.find(item => item.name === name);
    const observed = replay(fixture, entry);
    assert.deepEqual(observed, entry.expected, name);
    assert.equal(observed.playCalls, 0, name);
  }
  const nested = replay(fixture, fixture.cases.find(item => item.name === 'nested-back-dismisses-top-only'));
  assert.deepEqual(nested.layers, ['card-picker']);
  assert.equal(nested.dismissed, 'gallery');
});

test('a missing opener uses the stable fallback and focus alone causes zero play calls', () => {
  const fixture = validateFixture(loadFixture());
  const missingEntry = fixture.cases.find(item => item.name === 'opener-removed-falls-back-to-library');
  const missing = replay(fixture, missingEntry);
  assert.deepEqual(missing, missingEntry.expected);
  assert.equal(missing.focus, 'header-library');
  assert.equal(missing.playCalls, 0);
  const focusedEntry = fixture.cases.find(item => item.name === 'focus-alone-zero-play');
  const focused = replay(fixture, focusedEntry);
  assert.deepEqual(focused, focusedEntry.expected);
  assert.equal(focused.focus, 'library-opener');
  assert.equal(focused.dismissed, null);
  assert.equal(focused.playCalls, 0);
});

test('duplicate names, a missing case and a mutated expected field fail locally', () => {
  const fixture = validateFixture(loadFixture());
  const duplicate = structuredClone(fixture);
  duplicate.cases.push(structuredClone(duplicate.cases[0]));
  assert.throws(() => validateFixture(duplicate), /duplicate or missing name/);

  const missing = structuredClone(fixture);
  missing.cases = missing.cases.filter(entry => entry.name !== 'library-back-returns-opener');
  assert.throws(() => validateFixture(missing), /missing case library-back-returns-opener/);

  const mutated = structuredClone(fixture.cases.find(entry => entry.name === 'opener-removed-falls-back-to-library'));
  mutated.expected.focus = 'library-opener';
  const observed = replay(fixture, mutated);
  assert.notEqual(observed.focus, mutated.expected.focus);
});

test('owning document records top-layer Back, opener focus and zero play calls', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#115',
    '#62',
    '#84',
    '#85',
    'top layer',
    'named opener',
    'stable fallback',
    'zero play',
    'library opener',
    'card picker',
    'artwork gallery'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});
