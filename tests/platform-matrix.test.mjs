import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/platform-matrix.json');
const docPath = resolve(root, 'docs/features/platform-matrix.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const requiredSurfaces = ['browser-reference', 'expo-web', 'android', 'ios'];
const requiredCases = [
  'web-channel-browser-evidence',
  'android-export-only',
  'android-install-without-playback',
  'ios-experiment-distribution-deferred',
  'stable-missing-physical-android'
];

function loadFixture(path = fixturePath) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function requireText(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} required`);
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (!Array.isArray(fixture.surfaces) || !Array.isArray(fixture.cases)) {
    throw new Error('surfaces and cases required');
  }
  const names = fixture.surfaces.map(entry => entry?.name);
  if (new Set(names).size !== names.length) throw new Error('duplicate name');
  for (const required of requiredSurfaces) {
    if (!names.includes(required)) throw new Error(`missing surface ${required}`);
  }
  for (const [index, entry] of fixture.surfaces.entries()) {
    requireText(entry?.name, `surface[${index}].name`);
    requireText(entry?.status, `${entry.name}.status`);
    requireText(entry?.rationale, `${entry.name}.rationale`);
    requireText(entry?.testerRole, `${entry.name}.testerRole`);
    requireText(entry?.minimumEvidence, `${entry.name}.minimumEvidence`);
    if (!['supported', 'experimental', 'excluded'].includes(entry.status)) {
      throw new Error(`${entry.name} status invalid`);
    }
  }
  const caseNames = fixture.cases.map(entry => entry?.name);
  if (new Set(caseNames).size !== caseNames.length) throw new Error('duplicate name');
  for (const required of requiredCases) {
    if (!caseNames.includes(required)) throw new Error(`missing ${required}`);
  }
  for (const [index, entry] of fixture.cases.entries()) {
    requireText(entry?.name, `case[${index}].name`);
    requireText(entry?.reason, `${entry.name}.reason`);
    if (!entry.input || typeof entry.input !== 'object') throw new Error(`${entry.name} input required`);
    if (!entry.expected || typeof entry.expected !== 'object') throw new Error(`${entry.name} expected required`);
  }
  const android = fixture.surfaces.find(entry => entry.name === 'android');
  const ios = fixture.surfaces.find(entry => entry.name === 'ios');
  if (android.status === 'supported' && android.minimumEvidence === 'export') {
    throw new Error('android export cannot mark the surface supported');
  }
  if (ios.distribution !== 'deferred') throw new Error('ios distribution must stay deferred');
  if (ios.experimentOwner !== '#1') throw new Error('ios experiment belongs to #1');
  return fixture;
}

function evaluate(entry) {
  const input = entry.input;
  if (input.surface === 'android' && input.evidence === 'export') {
    return {installGate: 'fail', playbackGate: 'fail', channel: 'hold', reason: 'export-is-not-device-evidence'};
  }
  if (input.surface === 'android' && input.evidence === 'install' && input.playback !== 'pass') {
    return {installGate: 'pass', playbackGate: 'fail', channel: 'hold', reason: 'install-without-playback'};
  }
  if (input.surface === 'ios' && input.distribution === 'deferred') {
    return {installGate: 'hold', playbackGate: 'hold', channel: 'hold', reason: 'ios-experiment-recorded', experimentOwner: '#1'};
  }
  if (input.channel === 'stable' && input.physicalAndroid !== 'pass') {
    return {installGate: 'hold', playbackGate: 'hold', channel: 'hold', reason: 'stable-needs-physical-android'};
  }
  if ((input.surface === 'browser-reference' || input.surface === 'expo-web') && input.evidence === 'synthetic-web') {
    return {installGate: 'not-applicable', playbackGate: 'pass', channel: 'pass', reason: 'web-evidence-sufficient'};
  }
  return {installGate: 'hold', playbackGate: 'hold', channel: 'hold', reason: 'missing-platform-decision'};
}

function assertIndependentInvariants(entry) {
  const result = entry.expected;
  if (entry.input.surface === 'android' && entry.input.evidence === 'export') {
    assert.equal(result.installGate, 'fail', entry.name);
    assert.equal(result.playbackGate, 'fail', entry.name);
    assert.equal(result.channel, 'hold', entry.name);
  }
  if (entry.input.surface === 'ios') {
    assert.equal(result.experimentOwner, '#1', entry.name);
    assert.equal(result.channel, 'hold', entry.name);
  }
  if (entry.input.channel === 'stable' && entry.input.physicalAndroid !== 'pass') {
    assert.equal(result.channel, 'hold', entry.name);
  }
}

function assertCase(entry) {
  assertIndependentInvariants(entry);
  assert.deepEqual(evaluate(entry), entry.expected, entry.name);
}

test('platform matrix fixture classifies every surface with unique names', {skip: reducedTree && !existsSync(fixturePath) && 'Platform fixture omitted from the reduced verify tree'}, () => {
  const fixture = validateFixture(loadFixture());
  assert.deepEqual(fixture.surfaces.map(entry => entry.name), requiredSurfaces);
  const android = fixture.surfaces.find(entry => entry.name === 'android');
  const ios = fixture.surfaces.find(entry => entry.name === 'ios');
  assert.equal(android.status, 'experimental');
  assert.equal(ios.status, 'experimental');
  assert.equal(ios.distribution, 'deferred');
});

test('android export fails install and playback while web evidence can pass', {skip: reducedTree && !existsSync(fixturePath) && 'Platform fixture omitted from the reduced verify tree'}, () => {
  const fixture = validateFixture(loadFixture());
  const byName = Object.fromEntries(fixture.cases.map(entry => [entry.name, entry]));
  assert.equal(byName['android-export-only'].expected.installGate, 'fail');
  assert.equal(byName['android-export-only'].expected.playbackGate, 'fail');
  assert.equal(byName['web-channel-browser-evidence'].expected.channel, 'pass');
  assert.equal(byName['ios-experiment-distribution-deferred'].expected.experimentOwner, '#1');
  for (const entry of fixture.cases) assertCase(entry);
});

test('duplicate names, invalid status and a corrupted expected result fail locally', {skip: reducedTree && !existsSync(fixturePath) && 'Platform fixture omitted from the reduced verify tree'}, () => {
  const fixture = validateFixture(loadFixture());
  const duplicate = structuredClone(fixture);
  duplicate.surfaces.push(structuredClone(duplicate.surfaces[0]));
  assert.throws(() => validateFixture(duplicate), /duplicate name/);

  const invalid = structuredClone(fixture);
  invalid.surfaces[0].status = 'maybe';
  assert.throws(() => validateFixture(invalid), /status invalid/);

  const corrupted = structuredClone(fixture.cases.find(entry => entry.name === 'android-export-only'));
  corrupted.expected.installGate = 'pass';
  corrupted.expected.playbackGate = 'pass';
  corrupted.expected.channel = 'pass';
  assert.throws(() => assertCase(corrupted), /android-export-only/);
});

test('owning matrix document records the four surfaces and the export hold', {skip: reducedTree && !existsSync(docPath) && 'Platform matrix doc omitted from the reduced verify tree'}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid/);
  for (const surface of ['Browser reference', 'Expo web', 'Android', 'iOS']) {
    assert.match(doc, new RegExp(surface));
  }
  assert.match(doc, /Android export/);
  assert.match(doc, /#1/);
  assert.match(doc, /#26/);
});
