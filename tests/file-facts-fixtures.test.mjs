import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const fixturePath = resolve(import.meta.dirname, 'fixtures/file-facts.json');
const allowedUnits = {
  duration: 'ms',
  sampleRate: 'Hz',
  bitDepth: 'bit',
  bitrate: 'kbps',
  channels: 'count',
  size: 'byte'
};
const allowedBitrateTypes = new Set(['cbr', 'vbr']);
const requiredCases = [
  'select-part-b',
  'two-audio-streams',
  'missing-bit-depth',
  'variable-bitrate',
  'unknown-playback-route',
  'distinct-codecs',
  'flac-not-bit-perfect',
  'unknown-delivery-empty'
];

function loadFixture(path = fixturePath) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function caseLabel(entry, index) {
  return entry?.name || `case[${index}]`;
}

function requireText(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} required`);
}

function requireNullableText(value, label) {
  if (value != null && (typeof value !== 'string' || !value.trim())) {
    throw new Error(`${label} must be a string or missing`);
  }
}

function validateUnits(units) {
  if (!units || typeof units !== 'object') throw new Error('invalid units: missing');
  for (const [key, expected] of Object.entries(allowedUnits)) {
    if (units[key] !== expected) throw new Error(`invalid units: ${key}`);
  }
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  validateUnits(fixture.units);
  if (!Array.isArray(fixture.cases) || fixture.cases.length === 0) throw new Error('fixture needs cases');
  const names = new Set();
  fixture.cases.forEach((entry, index) => {
    const label = caseLabel(entry, index);
    if (!entry || typeof entry !== 'object') throw new Error(`${label}: case must be an object`);
    if (typeof entry.name !== 'string' || !entry.name.trim()) throw new Error(`${label}: unique name required`);
    if (names.has(entry.name)) throw new Error(`${entry.name}: duplicate name`);
    names.add(entry.name);
    if (typeof entry.reason !== 'string' || !entry.reason.trim()) throw new Error(`${entry.name}: reason required`);
    const input = entry.input;
    if (!input || typeof input !== 'object') throw new Error(`${entry.name}: explicit input required`);
    requireText(input.track, `${entry.name}: track`);
    requireNullableText(input.previousPart, `${entry.name}: previousPart`);
    requireText(input.selectedPart, `${entry.name}: selectedPart`);
    requireText(input.selectedStream, `${entry.name}: selectedStream`);
    if (!Array.isArray(input.parts) || input.parts.length === 0) throw new Error(`${entry.name}: parts required`);
    const partIds = new Set();
    for (const part of input.parts) {
      if (!part || typeof part !== 'object') throw new Error(`${entry.name}: part must be an object`);
      requireText(part.id, `${entry.name}: part id`);
      if (partIds.has(part.id)) throw new Error(`${entry.name}: duplicate part`);
      partIds.add(part.id);
      requireText(part.container, `${entry.name}: container`);
      requireText(part.codec, `${entry.name}: codec`);
      if (!Number.isInteger(part.durationMs) || part.durationMs <= 0) throw new Error(`${entry.name}: durationMs required`);
      if (!Number.isInteger(part.sampleRateHz) || part.sampleRateHz <= 0) throw new Error(`${entry.name}: sampleRateHz required`);
      if (part.bitDepth != null && (!Number.isInteger(part.bitDepth) || part.bitDepth <= 0)) {
        throw new Error(`${entry.name}: bitDepth must be a positive integer or missing`);
      }
      if (!Number.isInteger(part.bitrateKbps) || part.bitrateKbps <= 0) throw new Error(`${entry.name}: bitrateKbps required`);
      if (!allowedBitrateTypes.has(part.bitrateType)) throw new Error(`${entry.name}: bitrateType required`);
      if (!Number.isInteger(part.channels) || part.channels <= 0) throw new Error(`${entry.name}: channels required`);
      if (!Number.isInteger(part.sizeBytes) || part.sizeBytes <= 0) throw new Error(`${entry.name}: sizeBytes required`);
      if (!Array.isArray(part.streams) || part.streams.length === 0) throw new Error(`${entry.name}: streams required`);
      for (const stream of part.streams) {
        requireText(stream?.id, `${entry.name}: stream id`);
        requireText(stream?.codec, `${entry.name}: stream codec`);
      }
    }
    if (!partIds.has(input.selectedPart)) throw new Error(`${entry.name}: selected part missing`);
    const selected = input.parts.find(part => part.id === input.selectedPart);
    if (!selected.streams.some(stream => stream.id === input.selectedStream)) {
      throw new Error(`${entry.name}: selected stream missing`);
    }
    if (!input.delivery || typeof input.delivery !== 'object') throw new Error(`${entry.name}: delivery required`);
    requireNullableText(input.delivery.codec, `${entry.name}: delivery codec`);
    requireNullableText(input.delivery.mime, `${entry.name}: delivery mime`);
    requireNullableText(input.delivery.route, `${entry.name}: delivery route`);
    if (!input.output || typeof input.output !== 'object') throw new Error(`${entry.name}: output required`);
    requireNullableText(input.output.route, `${entry.name}: output route`);
    requireNullableText(input.output.capability, `${entry.name}: output capability`);
    const expected = entry.expected;
    if (!expected || typeof expected !== 'object') throw new Error(`${entry.name}: expected result required`);
    requireText(expected.part, `${entry.name}: expected part`);
    if (!expected.source || typeof expected.source !== 'object') throw new Error(`${entry.name}: expected source required`);
    if (!expected.delivery || typeof expected.delivery !== 'object') throw new Error(`${entry.name}: expected delivery required`);
    if (!expected.output || typeof expected.output !== 'object') throw new Error(`${entry.name}: expected output required`);
    if (expected.output.bitPerfect != null) throw new Error(`${entry.name}: bit-perfect output is not inferred`);
    if (typeof expected.previousCleared !== 'boolean') throw new Error(`${entry.name}: previousCleared required`);
  });
  return fixture;
}

function selectedPart(entry) {
  return entry.input.parts.find(part => part.id === entry.input.selectedPart);
}

function selectedStream(entry) {
  return selectedPart(entry).streams.find(stream => stream.id === entry.input.selectedStream);
}

function resolveFacts(entry) {
  const part = selectedPart(entry);
  const stream = selectedStream(entry);
  return {
    part: part.id,
    source: {
      container: part.container,
      codec: stream.codec,
      durationMs: part.durationMs,
      sampleRateHz: part.sampleRateHz,
      bitDepth: part.bitDepth,
      bitrateKbps: part.bitrateKbps,
      bitrateType: part.bitrateType,
      channels: part.channels,
      sizeBytes: part.sizeBytes
    },
    delivery: {
      codec: entry.input.delivery.codec,
      mime: entry.input.delivery.mime,
      route: entry.input.delivery.route
    },
    output: {
      route: entry.input.output.route,
      capability: entry.input.output.capability,
      bitPerfect: null
    },
    previousCleared: Boolean(entry.input.previousPart) && entry.input.previousPart !== entry.input.selectedPart
  };
}

function assertIndependentInvariants(entry) {
  const part = selectedPart(entry);
  assert.equal(entry.expected.part, entry.input.selectedPart, entry.name);
  assert.equal(entry.expected.source.container, part.container, entry.name);
  assert.equal(entry.expected.source.codec, selectedStream(entry).codec, entry.name);
  assert.equal(entry.expected.source.durationMs, part.durationMs, entry.name);
  if (entry.input.previousPart && entry.input.previousPart !== entry.input.selectedPart) {
    const previous = entry.input.parts.find(item => item.id === entry.input.previousPart);
    assert.equal(entry.expected.previousCleared, true, entry.name);
    assert.notEqual(entry.expected.source.codec, previous.codec, entry.name);
    assert.notEqual(entry.expected.part, previous.id, entry.name);
  }
  if (entry.input.delivery.codec == null) assert.equal(entry.expected.delivery.codec, null, entry.name);
  if (entry.input.output.route == null) assert.equal(entry.expected.output.route, null, entry.name);
  if (entry.expected.source.codec === 'flac') assert.equal(entry.expected.output.bitPerfect, null, entry.name);
  if (entry.name === 'two-audio-streams') {
    assert.equal(part.streams.length, 2, entry.name);
    assert.notEqual(part.streams[0].codec, entry.expected.source.codec, entry.name);
  }
  if (entry.name === 'distinct-codecs') {
    assert.notEqual(entry.expected.source.codec, entry.expected.delivery.codec, entry.name);
  }
  if (entry.name === 'missing-bit-depth') assert.equal(entry.expected.source.bitDepth, null, entry.name);
  if (entry.name === 'variable-bitrate') assert.equal(entry.expected.source.bitrateType, 'vbr', entry.name);
}

function assertCase(entry) {
  assertIndependentInvariants(entry);
  assert.deepEqual(resolveFacts(entry), entry.expected, entry.name);
}

test('file facts fixtures load with unique names, explicit units and selected parts', () => {
  const fixture = validateFixture(loadFixture());
  assert.deepEqual(fixture.units, allowedUnits);
  const names = fixture.cases.map(entry => entry.name);
  assert.equal(new Set(names).size, names.length);
  for (const required of requiredCases) {
    assert.ok(names.includes(required), `missing ${required}`);
  }
});

test('selected part B, missing facts and FLAC output stay independent', () => {
  const fixture = validateFixture(loadFixture());
  const byName = Object.fromEntries(fixture.cases.map(entry => [entry.name, entry]));

  const selected = byName['select-part-b'];
  assert.equal(selected.expected.part, 'part-b');
  assert.equal(selected.expected.source.codec, 'aac');
  assert.equal(selected.expected.previousCleared, true);

  const missing = byName['missing-bit-depth'];
  assert.equal(missing.expected.source.bitDepth, null);

  const flac = byName['flac-not-bit-perfect'];
  assert.equal(flac.expected.source.codec, 'flac');
  assert.equal(flac.expected.output.bitPerfect, null);

  const unknown = byName['unknown-delivery-empty'];
  assert.equal(unknown.expected.delivery.codec, null);
  assert.equal(unknown.expected.source.codec, 'aac');

  for (const entry of fixture.cases) assertCase(entry);
});

test('duplicate names, invalid units and a corrupted expected result fail locally', () => {
  const fixture = validateFixture(loadFixture());
  const duplicate = structuredClone(fixture);
  duplicate.cases.push(structuredClone(duplicate.cases[0]));
  assert.throws(() => validateFixture(duplicate), /duplicate name/);

  const invalidUnits = structuredClone(fixture);
  invalidUnits.units.duration = 's';
  assert.throws(() => validateFixture(invalidUnits), /invalid units/);

  const corrupted = structuredClone(fixture.cases.find(entry => entry.name === 'select-part-b'));
  corrupted.expected.source.codec = 'flac';
  corrupted.expected.output.bitPerfect = true;
  assert.throws(() => validateFixture({...fixture, cases: [corrupted]}), /bit-perfect output is not inferred|select-part-b/);
  corrupted.expected.output.bitPerfect = null;
  assert.throws(() => assertCase(corrupted), /select-part-b/);
});
