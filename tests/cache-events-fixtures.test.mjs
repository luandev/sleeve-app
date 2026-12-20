import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const fixturePath = resolve(import.meta.dirname, 'fixtures/cache-events.json');
const allowedUnits = new Set(['ms']);
const allowedTypes = new Set(['demand', 'lease', 'provider', 'write', 'correct', 'replay', 'restart']);
const requiredCases = [
  'replay-before-expiry',
  'overlapping-demand',
  'corrected-identity',
  'late-revision-after-correction',
  'lease-expiry-recovery',
  'restart-expired-lease-keeps-correction'
];

class FakeClock {
  #now = 0;
  get now() { return this.#now; }
  advanceTo(timeMs) {
    if (!Number.isInteger(timeMs) || timeMs < this.#now) {
      throw new Error(`clock cannot move to ${timeMs} from ${this.#now}`);
    }
    this.#now = timeMs;
    return this.#now;
  }
}

function loadFixture(path = fixturePath) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function caseLabel(entry, index) {
  return entry?.name || `case[${index}]`;
}

function requireWorker(value, workers, label) {
  if (!workers.has(value)) throw new Error(`${label}: unknown worker`);
}

function requireRevision(value, revisions, label) {
  if (!revisions.has(value)) throw new Error(`${label}: unknown revision`);
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (!allowedUnits.has(fixture.unit)) throw new Error(`invalid units: ${fixture.unit}`);
  if (!Number.isInteger(fixture.leaseMs) || fixture.leaseMs <= 0) throw new Error('invalid units: leaseMs');
  if (!Array.isArray(fixture.workers) || fixture.workers.length !== 2) throw new Error('two worker IDs required');
  if (!Array.isArray(fixture.revisions) || fixture.revisions.length !== 2) throw new Error('two revision numbers required');
  const workers = new Set(fixture.workers);
  const revisions = new Set(fixture.revisions);
  if (workers.size !== 2) throw new Error('worker IDs must be unique');
  if (revisions.size !== 2) throw new Error('revision numbers must be unique');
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
    if (typeof input.subject !== 'string' || !input.subject.trim()) throw new Error(`${entry.name}: subject required`);
    if (!Array.isArray(input.events) || input.events.length === 0) throw new Error(`${entry.name}: explicit input required`);
    let previousTime = -1;
    for (const event of input.events) {
      if (!event || typeof event !== 'object') throw new Error(`${entry.name}: event must be an object`);
      if (!Number.isInteger(event.t) || event.t < 0) throw new Error(`${entry.name}: event time must be a non-negative integer millisecond`);
      if (event.t < previousTime) throw new Error(`${entry.name}: event times must be monotonic`);
      previousTime = event.t;
      if (!allowedTypes.has(event.type)) throw new Error(`${entry.name}: unknown event type ${event.type}`);
      if (event.type === 'demand' && event.worker != null) requireWorker(event.worker, workers, entry.name);
      if (event.type === 'lease' || event.type === 'provider' || event.type === 'write') {
        requireWorker(event.worker, workers, entry.name);
      }
      if (event.type === 'lease' && event.revision != null) requireRevision(event.revision, revisions, entry.name);
      if (event.type === 'write' || event.type === 'correct') {
        requireRevision(event.revision, revisions, entry.name);
        if (typeof event.identity !== 'string' || !event.identity.trim()) throw new Error(`${entry.name}: identity required`);
      }
    }
    const expected = entry.expected;
    if (!expected || typeof expected !== 'object') throw new Error(`${entry.name}: expected result required`);
    if (!Number.isInteger(expected.visibleRevision) || expected.visibleRevision < 0) {
      throw new Error(`${entry.name}: visibleRevision required`);
    }
    if (expected.visibleRevision !== 0) requireRevision(expected.visibleRevision, revisions, entry.name);
    if (expected.visibleIdentity != null && (typeof expected.visibleIdentity !== 'string' || !expected.visibleIdentity.trim())) {
      throw new Error(`${entry.name}: visibleIdentity must be a string or missing`);
    }
    if (!Number.isInteger(expected.providerRequests) || expected.providerRequests < 0) {
      throw new Error(`${entry.name}: providerRequests required`);
    }
    if (!Number.isInteger(expected.recoveries) || expected.recoveries < 0) {
      throw new Error(`${entry.name}: recoveries required`);
    }
    if (expected.leaseHolder != null) requireWorker(expected.leaseHolder, workers, entry.name);
  });
  return fixture;
}

function replayCache(fixture, entry) {
  const clock = new FakeClock();
  let visibleRevision = 0;
  let visibleIdentity = null;
  let lease = null;
  let providerRequests = 0;
  let recoveries = 0;
  let interrupted = false;

  const expireIfNeeded = () => {
    if (lease && clock.now >= lease.expiresAt) {
      lease = null;
      interrupted = true;
    }
  };

  for (const event of entry.input.events) {
    clock.advanceTo(event.t);
    expireIfNeeded();
    if (event.type === 'lease') {
      if (!lease) {
        if (interrupted) recoveries += 1;
        interrupted = false;
        lease = {worker: event.worker, expiresAt: clock.now + fixture.leaseMs};
      }
      continue;
    }
    if (event.type === 'provider') {
      if (lease && lease.worker === event.worker) providerRequests += 1;
      continue;
    }
    if (event.type === 'write') {
      if (lease && lease.worker === event.worker && event.revision > visibleRevision) {
        visibleRevision = event.revision;
        visibleIdentity = event.identity;
      }
      continue;
    }
    if (event.type === 'correct' && event.revision > visibleRevision) {
      visibleRevision = event.revision;
      visibleIdentity = event.identity;
    }
  }
  expireIfNeeded();
  return {
    visibleRevision,
    visibleIdentity,
    providerRequests,
    recoveries,
    leaseHolder: lease?.worker ?? null
  };
}

function assertCase(fixture, entry) {
  assert.deepEqual(replayCache(fixture, entry), entry.expected, entry.name);
}

test('cache event fixtures load with unique names, millisecond units and expected results', () => {
  const fixture = validateFixture(loadFixture());
  assert.equal(fixture.unit, 'ms');
  assert.deepEqual(fixture.workers, ['worker-a', 'worker-b']);
  assert.deepEqual(fixture.revisions, [1, 2]);
  const names = fixture.cases.map(entry => entry.name);
  assert.equal(new Set(names).size, names.length);
  for (const required of requiredCases) {
    assert.ok(names.includes(required), `missing ${required}`);
  }
});

test('fake clock replay keeps the corrected revision and recovers an expired lease once', () => {
  const fixture = validateFixture(loadFixture());
  const byName = Object.fromEntries(fixture.cases.map(entry => [entry.name, entry]));

  const replay = byName['replay-before-expiry'];
  const replayEvent = replay.input.events.find(event => event.type === 'replay' && event.t === 1000);
  assert.ok(replayEvent);
  const beforeReplay = {
    ...replay,
    input: {...replay.input, events: replay.input.events.filter(event => event !== replayEvent)}
  };
  assert.equal(replayCache(fixture, beforeReplay).providerRequests, 1);
  assert.equal(replayCache(fixture, replay).providerRequests, 1);
  assert.equal(replay.expected.providerRequests, 1);
  assert.equal(replay.expected.visibleRevision, 1);

  const overlapping = byName['overlapping-demand'];
  assert.equal(overlapping.input.events.some(event => event.type === 'provider' && event.worker === 'worker-b'), true);
  assert.equal(overlapping.expected.providerRequests, 1);
  assert.equal(overlapping.expected.leaseHolder, 'worker-a');

  const late = byName['late-revision-after-correction'];
  assert.equal(late.expected.visibleRevision, 2);
  assert.equal(late.expected.visibleIdentity, 'pressing-corrected');

  const recovered = byName['lease-expiry-recovery'];
  assert.equal(recovered.expected.recoveries, 1);
  assert.equal(recovered.expected.leaseHolder, 'worker-b');

  const restart = byName['restart-expired-lease-keeps-correction'];
  assert.equal(restart.input.events.some(event => event.type === 'restart'), true);
  assert.equal(restart.expected.recoveries, 1);
  assert.equal(restart.expected.visibleRevision, 2);
  assert.equal(restart.expected.visibleIdentity, 'pressing-corrected');

  for (const entry of fixture.cases) assertCase(fixture, entry);
});

test('duplicate names, invalid units and a corrupted expected result fail locally', () => {
  const fixture = validateFixture(loadFixture());
  const duplicate = structuredClone(fixture);
  duplicate.cases.push(structuredClone(duplicate.cases[0]));
  assert.throws(() => validateFixture(duplicate), /duplicate name/);

  const invalidUnits = structuredClone(fixture);
  invalidUnits.unit = 's';
  assert.throws(() => validateFixture(invalidUnits), /invalid units/);

  const invalidLease = structuredClone(fixture);
  invalidLease.leaseMs = 0;
  assert.equal(invalidLease.unit, 'ms');
  assert.throws(() => validateFixture(invalidLease), /invalid units/);

  const corrupted = structuredClone(fixture.cases.find(entry => entry.name === 'restart-expired-lease-keeps-correction'));
  corrupted.expected.visibleRevision = 1;
  corrupted.expected.visibleIdentity = 'pressing-original';
  assert.throws(() => assertCase(fixture, corrupted), /restart-expired-lease-keeps-correction/);
});
