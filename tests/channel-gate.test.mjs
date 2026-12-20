import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {evaluateChannel, validateManifest} from '../scripts/channel-gate.mjs';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/channel-gate.json');
const docPath = resolve(root, 'docs/features/channel-gates.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const requiredCases = [
  'web-only-success',
  'failed-android-export',
  'native-preview-missing-physical',
  'stable-complete',
  'missing-web-check',
  'skipped-required-check',
  'cancelled-container-check',
  'stale-manifest',
  'newer-artifact-inherits-earlier-pass'
];

function loadFixture(path = fixturePath) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function requireText(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} required`);
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  requireText(fixture.now, 'now');
  if (!Array.isArray(fixture.cases)) throw new Error('cases required');
  const names = fixture.cases.map(entry => entry?.name);
  if (new Set(names).size !== names.length) throw new Error('duplicate name');
  for (const required of requiredCases) {
    if (!names.includes(required)) throw new Error(`missing ${required}`);
  }
  for (const [index, entry] of fixture.cases.entries()) {
    requireText(entry?.name, `case[${index}].name`);
    requireText(entry?.reason, `${entry.name}.reason`);
    if (!entry.input || typeof entry.input !== 'object') throw new Error(`${entry.name} input required`);
    if (!entry.expected || typeof entry.expected !== 'object') throw new Error(`${entry.name} expected required`);
    validateManifest(entry.input);
  }
  return fixture;
}

function assertIndependentInvariants(entry) {
  const result = entry.expected;
  if (entry.name === 'web-only-success' || entry.name === 'failed-android-export') {
    assert.equal(result.web, 'pass', entry.name);
    assert.equal(result.nativePreview, 'hold', entry.name);
    assert.equal(result.stable, 'hold', entry.name);
  }
  if (entry.input.digest !== entry.input.evidenceDigest) {
    assert.equal(result.web, 'hold', entry.name);
    assert.equal(result.stable, 'hold', entry.name);
  }
  if (entry.input.checks.physicalAndroid !== 'pass') {
    assert.equal(result.stable, 'hold', entry.name);
  }
}

function assertCase(entry, now) {
  assertIndependentInvariants(entry);
  assert.deepEqual(evaluateChannel(entry.input, now), entry.expected, entry.name);
}

test('channel gate fixture names every required case with unique names', {skip: reducedTree && !existsSync(fixturePath) && 'Channel gate fixture omitted from the reduced verify tree'}, () => {
  const fixture = validateFixture(loadFixture());
  assert.equal(fixture.cases.length, requiredCases.length);
});

test('web-only success and a failed Android export leave native and stable held', {skip: reducedTree && !existsSync(fixturePath) && 'Channel gate fixture omitted from the reduced verify tree'}, () => {
  const fixture = validateFixture(loadFixture());
  const byName = Object.fromEntries(fixture.cases.map(entry => [entry.name, entry]));
  assert.equal(byName['web-only-success'].expected.web, 'pass');
  assert.equal(byName['failed-android-export'].expected.nativePreview, 'hold');
  assert.equal(byName['native-preview-missing-physical'].expected.stable, 'hold');
  assert.equal(byName['newer-artifact-inherits-earlier-pass'].expected.web, 'hold');
  for (const entry of fixture.cases) assertCase(entry, fixture.now);
});

test('duplicate names, invalid channel and a corrupted expected result fail locally', {skip: reducedTree && !existsSync(fixturePath) && 'Channel gate fixture omitted from the reduced verify tree'}, () => {
  const fixture = validateFixture(loadFixture());
  const duplicate = structuredClone(fixture);
  duplicate.cases.push(structuredClone(duplicate.cases[0]));
  assert.throws(() => validateFixture(duplicate), /duplicate name/);

  const invalid = structuredClone(fixture.cases[0].input);
  invalid.channel = 'preview';
  assert.throws(() => validateManifest(invalid), /channel invalid/);

  const corrupted = structuredClone(fixture.cases.find(entry => entry.name === 'web-only-success'));
  corrupted.expected.nativePreview = 'pass';
  corrupted.expected.stable = 'pass';
  assert.throws(() => assertCase(corrupted, fixture.now), /web-only-success/);
});

test('owning channel gate document records the web pass and native hold', {skip: reducedTree && !existsSync(docPath) && 'Channel gate doc omitted from the reduced verify tree'}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid/);
  assert.match(doc, /#50/);
  assert.match(doc, /physical Android/);
  assert.match(doc, /1\.0\.0/);
});
