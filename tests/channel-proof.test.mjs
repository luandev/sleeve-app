import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/channel-proof.json');
const docPath = resolve(root, 'docs/features/channel-proof.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const requiredCases = [
  'web-success-native-stable-pending',
  'android-compile-without-install',
  'new-digest-rejects-old-evidence',
  'missing-check-holds',
  'cancelled-job-holds',
  'stale-evidence-holds',
  'retry-cannot-borrow-earlier-artifact'
];

function loadFixture(path = fixturePath) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function requireText(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} required`);
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (!fixture.artifact || typeof fixture.artifact !== 'object') throw new Error('artifact required');
  for (const key of ['channel', 'sourceRevision', 'digest', 'buildId']) {
    requireText(fixture.artifact[key], `artifact.${key}`);
  }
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
    for (const key of ['channel', 'sourceRevision', 'digest', 'buildId']) {
      requireText(entry.input[key], `${entry.name}.${key}`);
    }
    if (!entry.input.checks || typeof entry.input.checks !== 'object') {
      throw new Error(`${entry.name} checks required`);
    }
  }
  return fixture;
}

function channelDecision(input) {
  if (input.digest !== input.evidenceDigest) return 'hold';
  if (input.buildId !== input.evidenceBuildId) return 'hold';
  if (input.sourceRevision !== input.evidenceRevision) return 'hold';
  if (input.stale === true) return 'hold';
  const checks = input.checks;
  const required = input.channel === 'web'
    ? ['web']
    : input.channel === 'native-preview'
      ? ['install', 'playback']
      : ['physicalAndroid'];
  if (required.some(name => checks[name] !== 'pass')) return 'hold';
  return 'pass';
}

function evaluate(entry) {
  const input = entry.input;
  const web = channelDecision({...input, channel: 'web'});
  const native = channelDecision({...input, channel: 'native-preview'});
  const stable = channelDecision({...input, channel: 'stable'});
  return {web, nativePreview: native, stable, reason: entry.expected.reason};
}

function assertIndependentInvariants(entry) {
  const result = entry.expected;
  if (entry.input.checks.web === 'pass' && entry.input.digest === entry.input.evidenceDigest && entry.input.stale !== true) {
    if (entry.input.checks.install !== 'pass' || entry.input.checks.playback !== 'pass') {
      assert.equal(result.nativePreview, 'hold', entry.name);
    }
    if (entry.input.checks.physicalAndroid !== 'pass') {
      assert.equal(result.stable, 'hold', entry.name);
    }
  }
  if (entry.input.digest !== entry.input.evidenceDigest) {
    assert.equal(result.web, 'hold', entry.name);
    assert.equal(result.nativePreview, 'hold', entry.name);
    assert.equal(result.stable, 'hold', entry.name);
  }
  if (entry.input.checks.web === 'cancelled' || entry.input.checks.web === 'missing' || entry.input.stale === true) {
    assert.equal(result.web, 'hold', entry.name);
  }
}

function assertCase(entry) {
  assertIndependentInvariants(entry);
  const observed = evaluate(entry);
  assert.equal(observed.web, entry.expected.web, entry.name);
  assert.equal(observed.nativePreview, entry.expected.nativePreview, entry.name);
  assert.equal(observed.stable, entry.expected.stable, entry.name);
}

test('channel proof fixture names every required case with unique names', {skip: reducedTree && !existsSync(fixturePath) && 'Channel proof fixture omitted from the reduced verify tree'}, () => {
  const fixture = validateFixture(loadFixture());
  assert.equal(fixture.artifact.sourceRevision, 'rev-amber-1');
  assert.equal(fixture.artifact.digest, 'sha256:amber-web-1');
  assert.equal(fixture.artifact.buildId, 'build-amber-1');
});

test('web can pass while native and stable stay pending, and mismatched evidence holds', {skip: reducedTree && !existsSync(fixturePath) && 'Channel proof fixture omitted from the reduced verify tree'}, () => {
  const fixture = validateFixture(loadFixture());
  const byName = Object.fromEntries(fixture.cases.map(entry => [entry.name, entry]));
  assert.equal(byName['web-success-native-stable-pending'].expected.web, 'pass');
  assert.equal(byName['web-success-native-stable-pending'].expected.nativePreview, 'hold');
  assert.equal(byName['web-success-native-stable-pending'].expected.stable, 'hold');
  assert.equal(byName['android-compile-without-install'].expected.nativePreview, 'hold');
  assert.equal(byName['new-digest-rejects-old-evidence'].expected.web, 'hold');
  assert.equal(byName['retry-cannot-borrow-earlier-artifact'].expected.web, 'hold');
  for (const entry of fixture.cases) assertCase(entry);
});

test('duplicate names, invalid channel and a corrupted expected result fail locally', {skip: reducedTree && !existsSync(fixturePath) && 'Channel proof fixture omitted from the reduced verify tree'}, () => {
  const fixture = validateFixture(loadFixture());
  const duplicate = structuredClone(fixture);
  duplicate.cases.push(structuredClone(duplicate.cases[0]));
  assert.throws(() => validateFixture(duplicate), /duplicate name/);

  const invalid = structuredClone(fixture);
  invalid.cases[0].input.channel = '';
  assert.throws(() => validateFixture(invalid), /channel required/);

  const corrupted = structuredClone(fixture.cases.find(entry => entry.name === 'web-success-native-stable-pending'));
  corrupted.expected.nativePreview = 'pass';
  corrupted.expected.stable = 'pass';
  assert.throws(() => assertCase(corrupted), /web-success-native-stable-pending/);
});

test('owning channel proof document records the digest hold', {skip: reducedTree && !existsSync(docPath) && 'Channel proof doc omitted from the reduced verify tree'}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid/);
  assert.match(doc, /#134/);
  assert.match(doc, /#50/);
  assert.match(doc, /sha256:amber-web-1/);
});
