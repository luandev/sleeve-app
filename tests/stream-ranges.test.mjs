import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/stream-ranges.json');
const serverTestPath = resolve(root, 'tests/server.test.mjs');
const docPath = resolve(root, 'docs/features/stream-ranges.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Stream range documentation is checked on a full checkout';
const allowedLengthUnits = new Set(['byte']);
const allowedTimeUnits = new Set(['ms']);
const allowedEventTypes = new Set(['request', 'headers', 'body', 'pause', 'cancel', 'observe']);
const requiredCases = [
  'range-from-four',
  'range-ignored',
  'range-start-ten',
  'stalled-headers',
  'mid-body-pause',
  'cancel-stops-bytes'
];

function loadFixture(path = fixturePath) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function requireText(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} required`);
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (typeof fixture.source !== 'string' || fixture.source.length !== 10) {
    throw new Error('source must be a ten-byte string');
  }
  if (fixture.sourceBytes !== 10) throw new Error('sourceBytes must be 10');
  if (!allowedLengthUnits.has(fixture.units?.length) || !allowedTimeUnits.has(fixture.units?.time)) {
    throw new Error(`invalid units: ${fixture.units?.length}/${fixture.units?.time}`);
  }
  if (!Array.isArray(fixture.cases) || fixture.cases.length === 0) throw new Error('fixture needs cases');
  const names = new Set();
  for (const [index, entry] of fixture.cases.entries()) {
    const label = entry?.name || `case[${index}]`;
    if (!entry || typeof entry !== 'object') throw new Error(`${label}: case must be an object`);
    requireText(entry.name, `${label}.name`);
    if (names.has(entry.name)) throw new Error(`${entry.name}: duplicate name`);
    names.add(entry.name);
    requireText(entry.reason, `${entry.name}.reason`);
    if (!entry.input || typeof entry.input !== 'object') throw new Error(`${entry.name}: explicit input required`);
    if (!entry.expected || typeof entry.expected !== 'object') throw new Error(`${entry.name}: expected result required`);
    if (Array.isArray(entry.input.events)) {
      let previousTime = -1;
      for (const event of entry.input.events) {
        if (!event || typeof event !== 'object') throw new Error(`${entry.name}: event must be an object`);
        if (!Number.isInteger(event.t) || event.t < 0) throw new Error(`${entry.name}: event time must be a non-negative integer millisecond`);
        if (event.t < previousTime) throw new Error(`${entry.name}: event times must be monotonic`);
        previousTime = event.t;
        if (!allowedEventTypes.has(event.type)) throw new Error(`${entry.name}: unknown event type ${event.type}`);
        if (event.type === 'body' && (!Number.isInteger(event.bytes) || event.bytes < 0)) {
          throw new Error(`${entry.name}: body bytes required`);
        }
      }
    } else if (typeof entry.input.range !== 'string' && entry.input.range != null) {
      throw new Error(`${entry.name}: range must be a string or null`);
    }
  }
  for (const required of requiredCases) {
    if (!names.has(required)) throw new Error(`missing ${required}`);
  }
  return fixture;
}

function parseRange(range, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(range || '');
  if (!match) throw new Error(`invalid range ${range}`);
  const start = match[1] === '' ? 0 : Number(match[1]);
  const end = match[2] === '' ? size - 1 : Number(match[2]);
  return {start, end};
}

function evaluateRange(fixture, entry) {
  const source = fixture.source;
  const size = fixture.sourceBytes;
  if (entry.input.ignoreRange || entry.input.range == null) {
    return {status: 200, contentRange: null, body: source, length: size};
  }
  const {start, end} = parseRange(entry.input.range, size);
  if (!Number.isInteger(start) || start < 0 || start >= size || end < start) {
    return {status: 416, contentRange: `bytes */${size}`, body: '', length: 0};
  }
  const last = Math.min(end, size - 1);
  const body = source.slice(start, last + 1);
  return {
    status: 206,
    contentRange: `bytes ${start}-${last}/${size}`,
    body,
    length: body.length
  };
}

function replaySlowRead(entry) {
  const state = {
    headersDelivered: false,
    bodyBytes: 0,
    paused: false,
    stalledHeaders: false,
    cancelled: false
  };
  for (const event of entry.input.events) {
    if (event.type === 'request') {
      state.headersDelivered = false;
      state.bodyBytes = 0;
      state.paused = false;
      state.cancelled = false;
    } else if (event.type === 'headers' && !state.cancelled) {
      state.headersDelivered = true;
      state.paused = false;
    } else if (event.type === 'body' && !state.cancelled && !state.paused) {
      state.bodyBytes += event.bytes;
    } else if (event.type === 'pause' && !state.cancelled) {
      state.paused = true;
    } else if (event.type === 'cancel') {
      state.cancelled = true;
      state.paused = false;
    } else if (event.type === 'observe') {
      state.stalledHeaders = !state.headersDelivered && !state.cancelled;
    }
  }
  return state;
}

function evaluateCase(fixture, entry) {
  return Array.isArray(entry.input.events) ? replaySlowRead(entry) : evaluateRange(fixture, entry);
}

function assertCase(fixture, entry) {
  assert.deepEqual(evaluateCase(fixture, entry), entry.expected, entry.name);
}

test('owning document records the range and slow-read paths', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of ['#109', '#71', 'bytes 4–9', '416', 'stalled headers', 'mid-body pause']) {
    assert.ok(doc.includes(required), `missing ${required}`);
  }
});

test('stream range fixtures keep unique names and required cases', () => {
  const fixture = validateFixture(loadFixture());
  assert.equal(fixture.sourceBytes, 10);
});

test('range from byte four, ignored range, unsatisfiable start, stalled headers, mid-body pause and cancel match the table', () => {
  const fixture = validateFixture(loadFixture());
  const byName = Object.fromEntries(fixture.cases.map(entry => [entry.name, entry]));
  assert.equal(byName['range-from-four'].expected.status, 206);
  assert.equal(byName['range-from-four'].expected.body, '456789');
  assert.equal(byName['range-from-four'].expected.length, 6);
  assert.equal(byName['range-ignored'].expected.status, 200);
  assert.equal(byName['range-ignored'].expected.length, 10);
  assert.equal(byName['range-start-ten'].expected.status, 416);
  assert.equal(byName['stalled-headers'].expected.stalledHeaders, true);
  assert.equal(byName['mid-body-pause'].expected.headersDelivered, true);
  assert.equal(byName['mid-body-pause'].expected.bodyBytes, 4);
  assert.equal(byName['cancel-stops-bytes'].expected.bodyBytes, 4);
  assert.equal(byName['cancel-stops-bytes'].expected.cancelled, true);
  for (const entry of fixture.cases) assertCase(fixture, entry);

  const serverTest = readFileSync(serverTestPath, 'utf8');
  assert.match(serverTest, /stream preserves byte ranges for seeking/);
  assert.match(serverTest, /Range:'bytes=0-3'/);
  assert.match(serverTest, /r\.status,206/);
  assert.match(serverTest, /bytes 0-3\/12/);
});

test('duplicate names, invalid units and a corrupted expected result fail locally', () => {
  const fixture = validateFixture(loadFixture());
  const duplicate = structuredClone(fixture);
  duplicate.cases.push(structuredClone(duplicate.cases[0]));
  assert.throws(() => validateFixture(duplicate), /duplicate name/);

  const invalidUnits = structuredClone(fixture);
  invalidUnits.units.length = 'octet';
  assert.throws(() => validateFixture(invalidUnits), /invalid units/);

  const corruptedFixture = structuredClone(fixture);
  const corrupted = corruptedFixture.cases.find(entry => entry.name === 'range-from-four');
  corrupted.expected.length = 5;
  assert.throws(() => assertCase(corruptedFixture, corrupted), /range-from-four/);
});
