import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/role-fallback.json');
const rolesPath = resolve(root, 'tests/fixtures/semantic-roles.json');
const docPath = resolve(root, 'docs/features/role-fallback.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Role fallback documentation is checked on a full checkout';
const skipRoles = !existsSync(rolesPath) && reducedTree && 'Semantic role fixture is checked when present';
const requiredCases = [
  'known-dark-role',
  'missing-light-value',
  'two-node-cycle',
  'malformed-color'
];

function loadFixture(path = fixturePath) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function hashSnapshot(snapshot) {
  return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
}

function isColor(value) {
  return typeof value === 'string' && (/^#[0-9a-fA-F]{6}$/.test(value) || /^rgba?\(/.test(value));
}

function resolveRole(roles, roleId, theme) {
  const path = [];
  let current = roleId;
  while (current) {
    if (path.includes(current)) {
      return {status: 'cycle', path: [...path, current]};
    }
    path.push(current);
    const role = roles[current];
    if (!role) return {status: 'missing', role: current};
    const value = role[theme];
    if (value == null) {
      if (role.alias && role.alias !== current && roles[role.alias]) {
        current = role.alias;
        continue;
      }
      return {status: 'unavailable', role: current, theme};
    }
    if (!isColor(value)) return {status: 'malformed', role: current, value};
    return {status: 'resolved', value};
  }
  return {status: 'missing', role: roleId};
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (!fixture.defaults || typeof fixture.defaults !== 'object') throw new Error('defaults required');
  if (!fixture.roles || typeof fixture.roles !== 'object') throw new Error('roles required');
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
  const defaultsBefore = hashSnapshot(fixture.defaults);
  const observed = resolveRole(fixture.roles, entry.input.role, entry.input.theme);
  assert.equal(hashSnapshot(fixture.defaults), defaultsBefore, `${entry.name}: defaults mutated`);
  return observed;
}

test('role fallback fixtures keep unique names and required cases', () => {
  const fixture = validateFixture(loadFixture());
  assert.equal(fixture.roles['text.primary.native'].dark, '#f4f1e8');
});

test('known role, missing light, cycle and malformed color match the fixture', () => {
  const fixture = validateFixture(loadFixture());
  const before = hashSnapshot(fixture);
  for (const entry of fixture.cases) {
    const observed = replay(fixture, entry);
    assert.deepEqual(observed, entry.expected, entry.name);
  }
  assert.equal(hashSnapshot(fixture), before);
});

test('semantic role fixture still records a known dark role and a missing light value', {skip: skipRoles}, () => {
  const roles = JSON.parse(readFileSync(rolesPath, 'utf8'));
  const known = roles.roles.find(role => role.id === 'text.primary.native');
  assert.equal(known.dark, '#f4f1e8');
  assert.equal(known.light, null);
});

test('duplicate names, a missing case and a mutated expected field fail locally', () => {
  const fixture = loadFixture();
  const duplicate = structuredClone(fixture);
  duplicate.cases[1].name = duplicate.cases[0].name;
  assert.throws(() => validateFixture(duplicate), /duplicate or missing name/);
  const missing = structuredClone(fixture);
  missing.cases = missing.cases.filter(entry => entry.name !== 'two-node-cycle');
  assert.throws(() => validateFixture(missing), /missing case two-node-cycle/);
  const mutated = structuredClone(fixture);
  mutated.cases[0].expected.value = '#000000';
  const observed = replay(fixture, fixture.cases[0]);
  assert.throws(() => assert.deepEqual(observed, mutated.cases[0].expected), /Expected values to be strictly deep-equal/);
  assert.deepEqual(observed, fixture.cases[0].expected);
});

test('owning document records alias, unavailable, cycle and malformed color', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#113',
    '#13',
    'alias',
    'unavailable',
    'cycle',
    'malformed',
    'defaults',
    'text.primary.native'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});
