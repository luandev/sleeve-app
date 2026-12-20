import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/gallery-cases.json');
const docPath = resolve(root, 'docs/features/gallery-cases.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Gallery-case documentation is checked on a full checkout';
const requiredFields = ['id', 'role', 'accessibleName', 'visualState', 'permittedAction'];
const requiredStates = ['selected', 'busy', 'failed', 'disabled', 'focused'];
const requiredLayouts = ['compact', 'wide'];

function loadFixture() {
  return JSON.parse(readFileSync(fixturePath, 'utf8'));
}

function hashSnapshot(snapshot) {
  return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (!Array.isArray(fixture.examples) || fixture.examples.length === 0) throw new Error('examples required');
  if (!Array.isArray(fixture.cases) || fixture.cases.length === 0) throw new Error('cases required');
  const ids = new Set();
  const states = new Set();
  const layouts = new Set();
  for (const example of fixture.examples) {
    if (!example?.id || ids.has(example.id)) throw new Error('duplicate or missing id');
    ids.add(example.id);
    for (const field of requiredFields) {
      if (typeof example[field] !== 'string' || !example[field].trim()) {
        throw new Error(field === 'accessibleName' ? 'accessible name required' : `${field} required`);
      }
    }
    if (typeof example.selected !== 'boolean' || typeof example.focused !== 'boolean') {
      throw new Error(`${example.id}: selected and focused required`);
    }
    if (!requiredLayouts.includes(example.layout)) throw new Error(`${example.id}: layout required`);
    if (!['Action', 'TrackRow'].includes(example.component)) throw new Error(`${example.id}: component required`);
    states.add(example.visualState);
    layouts.add(example.layout);
  }
  for (const state of requiredStates) {
    if (!states.has(state)) throw new Error(`missing state ${state}`);
  }
  for (const layout of requiredLayouts) {
    if (!layouts.has(layout)) throw new Error(`missing layout ${layout}`);
  }
  const names = new Set();
  for (const entry of fixture.cases) {
    if (!entry?.name || names.has(entry.name)) throw new Error(`${entry?.name || 'case'}: duplicate or missing name`);
    names.add(entry.name);
    if (typeof entry.reason !== 'string' || !entry.reason.trim()) throw new Error(`${entry.name}: reason required`);
    if (!entry.expected || typeof entry.expected !== 'object') throw new Error(`${entry.name}: expected result required`);
  }
  return fixture;
}

test('gallery case fixtures load with unique ids and required states', () => {
  const fixture = validateFixture(loadFixture());
  const accepted = fixture.cases.find(entry => entry.name === 'unique-named-examples-accepted');
  assert.equal(fixture.examples.length, accepted.expected.count);
  assert.equal(accepted.expected.accepted, true);
  assert.equal(fixture.examples.some(example => example.component === 'Action'), true);
  assert.equal(fixture.examples.some(example => example.component === 'TrackRow'), true);
});

test('selected and focused remain independently testable', () => {
  const fixture = validateFixture(loadFixture());
  const expected = fixture.cases.find(entry => entry.name === 'selected-and-focused-independent').expected;
  const selectedOnly = fixture.examples.find(example => example.id === expected.selectedOnly);
  const focusedOnly = fixture.examples.find(example => example.id === expected.focusedOnly);
  const both = fixture.examples.find(example => example.id === expected.both);
  assert.equal(selectedOnly.selected, true);
  assert.equal(selectedOnly.focused, false);
  assert.equal(focusedOnly.selected, false);
  assert.equal(focusedOnly.focused, true);
  assert.equal(both.selected, true);
  assert.equal(both.focused, true);
});

test('missing names and duplicate ids fail locally', () => {
  const fixture = validateFixture(loadFixture());
  const before = hashSnapshot(fixture);
  const missing = structuredClone(fixture);
  missing.examples[0].accessibleName = fixture.cases.find(entry => entry.name === 'missing-name-rejected').input.accessibleName;
  assert.throws(() => validateFixture(missing), /accessible name required/);

  const duplicate = structuredClone(fixture);
  duplicate.examples.push({
    ...structuredClone(duplicate.examples[0]),
    id: fixture.cases.find(entry => entry.name === 'duplicate-id-rejected').input.id
  });
  assert.throws(() => validateFixture(duplicate), /duplicate or missing id/);
  assert.equal(hashSnapshot(fixture), before);
});

test('a mutated expected selected-only id fails locally', () => {
  const fixture = validateFixture(loadFixture());
  const expected = fixture.cases.find(entry => entry.name === 'selected-and-focused-independent').expected;
  const selectedOnly = fixture.examples.find(example => example.id === expected.selectedOnly);
  assert.equal(selectedOnly.selected, true);
  const mutated = structuredClone(expected);
  mutated.selectedOnly = 'action-play-focused-compact';
  const mutatedExample = fixture.examples.find(example => example.id === mutated.selectedOnly);
  assert.notEqual(mutatedExample.selected, true);
});

test('owning document records gallery states, independent focus and rejected fixtures', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#116',
    '#83',
    '#79',
    'unique id',
    'accessible name',
    'visual state',
    'permitted action',
    'selected and focused',
    'compact',
    'wide',
    'missing name',
    'duplicate id'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});
