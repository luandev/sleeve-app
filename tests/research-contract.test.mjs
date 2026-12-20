import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/research-contract.json');
const docPath = resolve(root, 'docs/features/research-contract.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Research contract documentation is checked on a full checkout';
const requiredCases = [
  'stream-read-raises-priority',
  'preload-is-not-unique-listen',
  'unknown-intent-stays-low',
  'skip-demotes-keeps-result',
  'crash-reclaims-expired-lease',
  'late-reply-rejects-stale-write',
  'opt-out-blocks-new-jobs',
  'duplicate-demand-coalesces'
];

function loadFixture(path = fixturePath) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function hashSnapshot(snapshot) {
  return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
}

function jobKey(event) {
  return [
    'local-library',
    'album',
    event.subject || 'lib-amber-ledger',
    'local',
    'identity',
    'en',
    String(event.revision || 1)
  ].join('|');
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (fixture.unit !== 'ms') throw new Error('millisecond units required');
  if (fixture.leaseMs !== 5000) throw new Error('lease expiry must match the cache fixture');
  if (fixture.retentionRevisions !== 8) throw new Error('retention limit required');
  if (fixture.overnightWindow?.timezone !== 'configured-local') throw new Error('configured local timezone required');
  if (!Array.isArray(fixture.cases) || fixture.cases.length === 0) throw new Error('fixture needs cases');
  const names = new Set();
  for (const entry of fixture.cases) {
    if (!entry?.name || names.has(entry.name)) throw new Error(`${entry?.name || 'case'}: duplicate or missing name`);
    names.add(entry.name);
    if (typeof entry.reason !== 'string' || !entry.reason.trim()) throw new Error(`${entry.name}: reason required`);
    if (!Array.isArray(entry.events) || entry.events.length === 0) throw new Error(`${entry.name}: explicit input required`);
    if (!entry.expected || typeof entry.expected !== 'object') throw new Error(`${entry.name}: expected result required`);
  }
  for (const required of requiredCases) {
    if (!names.has(required)) throw new Error(`missing case ${required}`);
  }
  return fixture;
}

function replay(fixture, events) {
  const jobs = new Map();
  let optOut = false;
  let historyWrites = 0;
  let providerRequests = 0;
  let visibleRevision = 0;
  let visibleIdentity = null;
  let recoveries = 0;
  let staleRejected = false;
  let completedKept = false;
  let leaseHolder = null;
  let leaseUntil = 0;
  const inputHash = hashSnapshot(events);

  for (const event of events) {
    if (event.type === 'opt-out') {
      optOut = true;
      continue;
    }
    if (event.type === 'stream-read' || event.type === 'preload' || event.type === 'current-track' || event.type === 'unknown-intent') {
      if (optOut) continue;
      const key = jobKey(event);
      const existing = jobs.get(key);
      const raise = (event.type === 'stream-read' && event.deliveryStarted) || event.type === 'current-track';
      if (!existing) {
        jobs.set(key, {
          priority: raise ? 'high' : 'low',
          status: 'queued',
          revision: event.revision || 1
        });
      } else if (raise) {
        existing.priority = 'high';
      }
      continue;
    }
    if (event.type === 'lease') {
      const key = jobKey({subject: 'lib-amber-ledger', revision: event.revision});
      if (!jobs.has(key)) {
        jobs.set(key, {priority: 'low', status: 'queued', revision: event.revision});
      }
      leaseHolder = event.worker;
      leaseUntil = event.t + fixture.leaseMs;
      jobs.get(key).status = 'leased';
      continue;
    }
    if (event.type === 'provider') {
      if (optOut) continue;
      providerRequests += 1;
      continue;
    }
    if (event.type === 'write' || event.type === 'late-reply') {
      if (event.worker !== leaseHolder || event.t > leaseUntil && event.type === 'write') {
        staleRejected = true;
        continue;
      }
      if (event.revision < visibleRevision) {
        staleRejected = true;
        continue;
      }
      visibleRevision = event.revision;
      visibleIdentity = event.identity;
      completedKept = true;
      continue;
    }
    if (event.type === 'correct') {
      visibleRevision = event.revision;
      visibleIdentity = event.identity;
      completedKept = true;
      continue;
    }
    if (event.type === 'skip') {
      for (const job of jobs.values()) {
        job.priority = 'low';
        if (job.status !== 'complete') job.status = 'demoted';
      }
      continue;
    }
    if (event.type === 'crash') {
      leaseHolder = event.worker;
      continue;
    }
    if (event.type === 'recover') {
      if (event.t >= leaseUntil) {
        recoveries += 1;
        leaseHolder = null;
      }
    }
  }

  const priorities = [...jobs.values()].map(job => job.priority);
  return {
    jobs: jobs.size,
    priority: priorities.includes('high') ? 'high' : priorities.length ? 'low' : 'none',
    historyWrites,
    providerRequests,
    visibleRevision,
    visibleIdentity,
    completedKept,
    recoveries,
    staleRejected,
    inputHash
  };
}

test('research contract fixtures keep unique names and required cases', () => {
  const fixture = validateFixture(loadFixture());
  assert.equal(fixture.overnightWindow.start, '01:00');
  assert.equal(fixture.overnightWindow.end, '05:00');
});

test('priority, skip, crash, late reply and opt-out match the fixture', () => {
  const fixture = validateFixture(loadFixture());
  const before = hashSnapshot(fixture);
  for (const entry of fixture.cases) {
    const observed = replay(fixture, entry.events);
    assert.equal(observed.jobs, entry.expected.jobs, entry.name);
    assert.equal(observed.priority, entry.expected.priority, entry.name);
    assert.equal(observed.historyWrites, entry.expected.historyWrites, entry.name);
    assert.equal(observed.providerRequests, entry.expected.providerRequests, entry.name);
    assert.equal(observed.visibleRevision, entry.expected.visibleRevision, entry.name);
    assert.equal(observed.completedKept, entry.expected.completedKept, entry.name);
    assert.equal(observed.recoveries, entry.expected.recoveries, entry.name);
    assert.equal(observed.staleRejected, entry.expected.staleRejected, entry.name);
    assert.equal(observed.inputHash, hashSnapshot(entry.events), entry.name);
  }
  assert.equal(hashSnapshot(fixture), before);
});

test('duplicate names, a missing case and a mutated expected field fail locally', () => {
  const fixture = loadFixture();
  const duplicate = structuredClone(fixture);
  duplicate.cases[1].name = duplicate.cases[0].name;
  assert.throws(() => validateFixture(duplicate), /duplicate or missing name/);
  const missing = structuredClone(fixture);
  missing.cases = missing.cases.filter(entry => entry.name !== 'late-reply-rejects-stale-write');
  assert.throws(() => validateFixture(missing), /missing case late-reply-rejects-stale-write/);
  const mutated = structuredClone(fixture);
  mutated.cases[0].expected.priority = 'low';
  const observed = replay(fixture, fixture.cases[0].events);
  assert.notEqual(observed.priority, mutated.cases[0].expected.priority);
});

test('owning document records job ownership, live priority and refused writes', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  assert.match(doc, /sequenceDiagram/);
  for (const required of [
    '#125',
    '#72',
    '#91',
    'deduplication key',
    'lease expiry',
    'revision guard',
    'opt-out',
    'retention limits',
    'configured local timezone',
    'bounded low priority',
    'listening history',
    'late provider reply'
  ]) {
    assert.ok(doc.includes(required), `missing ${required}`);
  }
});
