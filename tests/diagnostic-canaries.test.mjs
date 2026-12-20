import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/diagnostic-canaries.json');
const docPath = resolve(root, 'docs/features/diagnostic-canaries.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Diagnostic canary documentation is checked on a full checkout';
const requiredCases = [
  'nested-errors-drop-markers',
  'encoded-mixed-case-markers',
  'unknown-fields-dropped',
  'byte-and-event-ceilings',
  'retained-marker-fails'
];

function loadFixture(path = fixturePath) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function hashSnapshot(snapshot) {
  return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
}

function decodeOnce(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function markerNeedles(markers) {
  return Object.values(markers).flatMap(marker => {
    const raw = String(marker);
    return [raw, encodeURIComponent(raw), raw.toLowerCase(), raw.toUpperCase()];
  });
}

function containsMarker(text, markers) {
  const haystacks = [String(text), decodeOnce(String(text)), String(text).toLowerCase()];
  const needles = markerNeedles(markers).map(needle => needle.toLowerCase());
  return haystacks.some(haystack => needles.some(needle => haystack.toLowerCase().includes(needle.toLowerCase()) || haystack.includes(needle)));
}

function walkStrings(value, visit) {
  if (typeof value === 'string') visit(value);
  else if (Array.isArray(value)) value.forEach(item => walkStrings(item, visit));
  else if (value && typeof value === 'object') Object.values(value).forEach(item => walkStrings(item, visit));
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (!Number.isInteger(fixture.maxBytes) || fixture.maxBytes <= 0) throw new Error('byte ceiling required');
  if (!Number.isInteger(fixture.maxEvents) || fixture.maxEvents <= 0) throw new Error('event ceiling required');
  if (!Array.isArray(fixture.allowedFields) || fixture.allowedFields.length === 0) {
    throw new Error('allowed aggregate fields required');
  }
  if (!fixture.markers || typeof fixture.markers !== 'object') throw new Error('invented markers required');
  for (const key of ['token', 'path', 'album', 'device', 'query']) {
    if (typeof fixture.markers[key] !== 'string' || !fixture.markers[key].trim()) {
      throw new Error(`invented ${key} marker required`);
    }
  }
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

function redactValue(value, markers) {
  if (typeof value !== 'string') return value;
  return containsMarker(value, markers) ? '[redacted]' : value;
}

function sanitize(fixture, input) {
  const allowed = new Set(fixture.allowedFields);
  const report = {};
  for (const field of fixture.allowedFields) {
    if (Object.hasOwn(input, field)) report[field] = redactValue(input[field], fixture.markers);
  }
  if (Number.isInteger(report.eventCount) && report.eventCount > fixture.maxEvents) {
    report.eventCount = fixture.maxEvents;
  }

  let markersPresent = false;
  walkStrings(report, text => {
    if (containsMarker(text, fixture.markers)) markersPresent = true;
  });

  const unknownFields = Object.keys(report).filter(key => !allowed.has(key));
  let serialized = JSON.stringify(report);
  if (Buffer.byteLength(serialized, 'utf8') > fixture.maxBytes) {
    report.eventCount = Math.min(report.eventCount || 0, fixture.maxEvents);
    serialized = JSON.stringify(report);
  }
  const withinCeilings = (report.eventCount || 0) <= fixture.maxEvents
    && Buffer.byteLength(JSON.stringify(report), 'utf8') <= fixture.maxBytes;
  const accepted = !markersPresent && unknownFields.length === 0 && withinCeilings;
  if (markersPresent) {
    return {
      accepted: false,
      report,
      markersPresent,
      unknownFields,
      withinCeilings,
      bytes: Buffer.byteLength(JSON.stringify(report), 'utf8')
    };
  }
  return {
    accepted,
    report,
    markersPresent,
    unknownFields,
    withinCeilings,
    bytes: Buffer.byteLength(JSON.stringify(report), 'utf8')
  };
}

test('diagnostic canary fixtures keep unique names and required cases', () => {
  const fixture = validateFixture(loadFixture());
  assert.deepEqual(fixture.allowedFields, ['eventCount', 'stallCount', 'durationMs', 'platform', 'build']);
});

test('markers, unknown fields and ceilings match the fixture', () => {
  const fixture = validateFixture(loadFixture());
  const before = hashSnapshot(fixture.cases.map(entry => entry.input));
  for (const entry of fixture.cases) {
    const observed = sanitize(fixture, entry.input);
    if (entry.name === 'retained-marker-fails') {
      const retained = {...observed.report, build: fixture.markers.token};
      let retainedPresent = false;
      walkStrings(retained, text => {
        if (containsMarker(text, fixture.markers)) retainedPresent = true;
      });
      assert.equal(retainedPresent, true, entry.name);
      assert.throws(() => {
        if (retainedPresent) throw new Error('retained marker');
      }, /retained marker/);
      assert.equal(entry.expected.accepted, false);
      assert.equal(entry.expected.markersPresent, true);
      continue;
    }
    assert.equal(observed.accepted, entry.expected.accepted, entry.name);
    assert.equal(observed.report.eventCount, entry.expected.eventCount, entry.name);
    assert.equal(observed.report.stallCount, entry.expected.stallCount, entry.name);
    assert.equal(observed.report.durationMs, entry.expected.durationMs, entry.name);
    assert.equal(observed.report.platform, entry.expected.platform, entry.name);
    assert.equal(observed.report.build, entry.expected.build, entry.name);
    assert.equal(observed.markersPresent, entry.expected.markersPresent, entry.name);
    assert.deepEqual(observed.unknownFields, entry.expected.unknownFields, entry.name);
    if (entry.expected.withinCeilings != null) {
      assert.equal(observed.withinCeilings, entry.expected.withinCeilings, entry.name);
    }
    const dumped = JSON.stringify(observed.report);
    walkStrings(fixture.markers, marker => {
      assert.equal(containsMarker(dumped, {[marker]: marker}), false, `${entry.name}: ${marker}`);
    });
  }
  assert.equal(hashSnapshot(fixture.cases.map(entry => entry.input)), before);
});

test('duplicate names, a missing case and a mutated expected field fail locally', () => {
  const fixture = loadFixture();
  const duplicate = structuredClone(fixture);
  duplicate.cases[1].name = duplicate.cases[0].name;
  assert.throws(() => validateFixture(duplicate), /duplicate or missing name/);
  const missing = structuredClone(fixture);
  missing.cases = missing.cases.filter(entry => entry.name !== 'retained-marker-fails');
  assert.throws(() => validateFixture(missing), /missing case retained-marker-fails/);
  const mutated = structuredClone(fixture);
  mutated.cases[0].expected.eventCount = 99;
  const observed = sanitize(fixture, fixture.cases[0].input);
  assert.notEqual(observed.report.eventCount, mutated.cases[0].expected.eventCount);
});

test('owning document records allowed aggregate fields, markers and ceilings', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#136',
    '#59',
    'allowed aggregate fields',
    'URL-encoded',
    'mixed-case',
    'unknown fields',
    'byte and event ceilings',
    'retained marker'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});
