import test from 'node:test';
import { writeToneWav } from '../scripts/native-audio-probe.mjs';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/native-audio-architecture.json');
const docPath = resolve(root, 'docs/features/native-audio-architecture.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const requiredEngines = ['expo-audio-playlist', 'native-media-dsp', 'cached-feature-timeline'];
const requiredCases = [
  'same-album-expo-playlist-unmeasured',
  'native-dsp-unprototyped',
  'cached-timeline-unmeasured',
  'android-export-not-physical-proof',
  'ios-experiment-distribution-deferred',
  'ambient-only-renderer-rejected',
  'microphone-analysis-rejected',
  'physical-missing-blocks-selection'
];

function loadFixture(path = fixturePath) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function requireText(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} required`);
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  requireText(fixture.adrVersion, 'adrVersion');
  requireText(fixture.status, 'status');
  requireText(fixture.retainedOwner, 'retainedOwner');
  if (fixture.status !== 'proposed') throw new Error('adr status must stay proposed until physical evidence exists');
  if (fixture.retainedOwner !== 'expo-audio-playlist') throw new Error('current audio owner must be retained');
  if (!fixture.selectedPackage || fixture.selectedPackage.name !== 'expo-audio') {
    throw new Error('expo-audio package pin required');
  }
  if (fixture.selectedPackage.version !== '58.0.12') throw new Error('expo-audio version must stay pinned');
  if (fixture.selectedPackage.license !== 'MIT') throw new Error('expo-audio license must be recorded');
  if (!fixture.album || !Array.isArray(fixture.album.tracks) || fixture.album.tracks.length !== 2) {
    throw new Error('generated album needs two tracks');
  }
  if (!Array.isArray(fixture.engines) || !Array.isArray(fixture.cases) || !Array.isArray(fixture.platforms)) {
    throw new Error('engines, cases and platforms required');
  }
  const engineNames = fixture.engines.map(entry => entry?.name);
  if (new Set(engineNames).size !== engineNames.length) throw new Error('duplicate name');
  for (const required of requiredEngines) {
    if (!engineNames.includes(required)) throw new Error(`missing engine ${required}`);
  }
  for (const [index, entry] of fixture.engines.entries()) {
    requireText(entry?.name, `engine[${index}].name`);
    requireText(entry?.status, `${entry.name}.status`);
    requireText(entry?.backgroundControl, `${entry.name}.backgroundControl`);
    requireText(entry?.overlap, `${entry.name}.overlap`);
    requireText(entry?.analysis, `${entry.name}.analysis`);
    requireText(entry?.headroom, `${entry.name}.headroom`);
    requireText(entry?.measuredCost, `${entry.name}.measuredCost`);
    requireText(entry?.fallback, `${entry.name}.fallback`);
  }
  const platformNames = fixture.platforms.map(entry => entry?.name);
  if (new Set(platformNames).size !== platformNames.length) throw new Error('duplicate name');
  for (const required of ['android', 'ios']) {
    if (!platformNames.includes(required)) throw new Error(`missing platform ${required}`);
  }
  const ios = fixture.platforms.find(entry => entry.name === 'ios');
  if (ios.distribution !== 'deferred') throw new Error('ios distribution must stay deferred');
  if (ios.experimentOwner !== '#1') throw new Error('ios experiment belongs to #1');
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
  return fixture;
}

function evaluate(entry) {
  const input = entry.input;
  if (input.renderer === 'ambient-only') {
    return {decision: 'reject', owner: 'expo-audio-playlist', reason: 'ambient-only-is-not-parity'};
  }
  if (input.analysis === 'microphone') {
    return {decision: 'reject', owner: 'expo-audio-playlist', reason: 'microphone-analysis-forbidden'};
  }
  if (input.evidence === 'export') {
    return {decision: 'hold', owner: 'expo-audio-playlist', reason: 'export-is-not-physical-proof'};
  }
  if (input.surface === 'ios' && input.distribution === 'deferred') {
    return {decision: 'hold', owner: 'expo-audio-playlist', reason: 'ios-experiment-recorded', experimentOwner: '#1'};
  }
  if (input.engine === 'native-media-dsp' && input.prototype !== 'physical') {
    return {decision: 'hold', owner: 'expo-audio-playlist', reason: 'native-dsp-unprototyped'};
  }
  if (input.engine === 'cached-feature-timeline' && input.prototype !== 'physical') {
    return {decision: 'hold', owner: 'expo-audio-playlist', reason: 'cached-timeline-unmeasured'};
  }
  if (input.physical !== 'pass') {
    return {decision: 'hold', owner: 'expo-audio-playlist', reason: 'physical-evidence-missing'};
  }
  return {decision: 'select', owner: input.engine, reason: 'physical-evidence-complete'};
}

function assertIndependentInvariants(entry) {
  const result = entry.expected;
  if (entry.input.renderer === 'ambient-only') {
    assert.equal(result.decision, 'reject', entry.name);
  }
  if (entry.input.analysis === 'microphone') {
    assert.equal(result.decision, 'reject', entry.name);
  }
  if (entry.input.physical !== 'pass' && entry.input.renderer !== 'ambient-only' && entry.input.analysis !== 'microphone') {
    assert.notEqual(result.decision, 'select', entry.name);
    assert.equal(result.owner, 'expo-audio-playlist', entry.name);
  }
  if (entry.input.surface === 'ios') {
    assert.equal(result.experimentOwner, '#1', entry.name);
  }
}

function assertCase(entry) {
  assertIndependentInvariants(entry);
  assert.deepEqual(evaluate(entry), entry.expected, entry.name);
}

test('native audio fixture retains the playlist owner and names every candidate', {skip: reducedTree && !existsSync(fixturePath) && 'Native audio fixture omitted from the reduced verify tree'}, () => {
  const fixture = validateFixture(loadFixture());
  assert.deepEqual(fixture.engines.map(entry => entry.name), requiredEngines);
  assert.equal(fixture.retainedOwner, 'expo-audio-playlist');
  assert.equal(fixture.status, 'proposed');
  const playlist = fixture.engines.find(entry => entry.name === 'expo-audio-playlist');
  assert.equal(playlist.overlap, 'unsupported');
  assert.equal(playlist.measuredCost, 'unmeasured');
});

test('generated album stays stereo and missing physical evidence holds selection', {skip: reducedTree && !existsSync(fixturePath) && 'Native audio fixture omitted from the reduced verify tree'}, () => {
  const fixture = validateFixture(loadFixture());
  for (const [index, track] of fixture.album.tracks.entries()) {
    assert.equal(track.channels, 2, track.id);
    assert.equal(track.sampleRateHz, 48000, track.id);
    const wav = writeToneWav(track, index);
    assert.equal(wav.readUInt16LE(22), 2);
    assert.equal(wav.readUInt32LE(24), 48000);
    assert.equal(wav.length, 44 + 96000 * 4);
  }
  const byName = Object.fromEntries(fixture.cases.map(entry => [entry.name, entry]));
  assert.equal(byName['physical-missing-blocks-selection'].expected.decision, 'hold');
  assert.equal(byName['ambient-only-renderer-rejected'].expected.decision, 'reject');
  for (const entry of fixture.cases) assertCase(entry);
});

test('duplicate names, invalid owner and a corrupted expected result fail locally', {skip: reducedTree && !existsSync(fixturePath) && 'Native audio fixture omitted from the reduced verify tree'}, () => {
  const fixture = validateFixture(loadFixture());
  const duplicate = structuredClone(fixture);
  duplicate.engines.push(structuredClone(duplicate.engines[0]));
  assert.throws(() => validateFixture(duplicate), /duplicate name/);

  const invalid = structuredClone(fixture);
  invalid.retainedOwner = 'ambient-webview';
  assert.throws(() => validateFixture(invalid), /current audio owner must be retained/);

  const corrupted = structuredClone(fixture.cases.find(entry => entry.name === 'physical-missing-blocks-selection'));
  corrupted.expected.decision = 'select';
  corrupted.expected.owner = 'native-media-dsp';
  corrupted.expected.reason = 'physical-evidence-complete';
  assert.throws(() => assertCase(corrupted), /physical-missing-blocks-selection/);
});

test('owning architecture document records the retained owner and blocked platforms', {skip: reducedTree && !existsSync(docPath) && 'Native audio architecture doc omitted from the reduced verify tree'}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid/);
  assert.match(doc, /expo-audio/);
  assert.match(doc, /58\.0\.12/);
  assert.match(doc, /physical iOS and Android/);
  assert.match(doc, /#1/);
  assert.match(doc, /distribution stays deferred/i);
});

test('current native owner keeps playlist sequencing and refuses microphone capture', {skip: reducedTree && !existsSync(resolve(root, 'apps/listener/src/useTransport.ts')) && 'Listener sources omitted from the reduced verify tree'}, () => {
  const transport = readFileSync(resolve(root, 'apps/listener/src/useTransport.ts'), 'utf8');
  const player = readFileSync(resolve(root, 'apps/listener/src/Player.tsx'), 'utf8');
  const app = readFileSync(resolve(root, 'apps/listener/app.json'), 'utf8');
  const atmosphere = readFileSync(resolve(root, 'apps/listener/src/visual/Atmosphere.tsx'), 'utf8');
  assert.match(transport, /useAudioPlaylist/);
  assert.match(transport, /crossfadeSupported: false/);
  assert.match(player, /setAudioModeAsync/);
  assert.match(player, /doNotMix/);
  assert.match(player, /setActiveForLockScreen/);
  assert.match(app, /"microphonePermission": false/);
  assert.match(app, /"enableBackgroundPlayback": true/);
  assert.doesNotMatch(atmosphere, /Audio|getUserMedia|microphone/i);
});

test('development probe stays off web, keeps preferences isolated and uses the root transport', {
  skip: reducedTree && !existsSync(resolve(root, 'apps/listener/src/AudioProbe.tsx')) && 'Listener sources omitted from the reduced verify tree'
}, () => {
  const source = name => readFileSync(resolve(root, 'apps/listener/src', name), 'utf8');
  const mode = source('audioProbeEnabled.ts');
  const prefs = source('Preferences.tsx');
  const probe = source('AudioProbe.tsx');
  assert.match(mode, /__DEV__ && \(Platform.OS === "android" \|\| Platform.OS === "ios"\)/);
  assert.match(mode, /!!probe && probe === process.env.EXPO_PUBLIC_API_URL/);
  assert.match(prefs, /if \(audioProbeEnabled\) return;\s*AsyncStorage.getItem/);
  assert.match(prefs, /if \(audioProbeEnabled \|\| !ready\) return;[^{}]*\{\s*void AsyncStorage.setItem/);
  assert.doesNotMatch(source('app/index.tsx'), /AudioProbe/);
  assert.match(source('app/index.native.tsx'), /__DEV__ && audioProbeEnabled/);
  assert.match(probe, /usePlayer\(\)/);
  assert.doesNotMatch(probe, /expo-audio|AudioContext|getUserMedia|WebView/);
  assert.match(source('useTransport.ts'), /loop: audioProbeEnabled \? "all" : "none"/);
});
