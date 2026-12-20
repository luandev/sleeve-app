import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/provider-expiry.json');
const docPath = resolve(root, 'docs/features/provider-expiry.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Provider expiry documentation is checked on a full checkout';
const requiredCases = [
  'retry-after-honored',
  'dedupe-second-request',
  'retry-once-at-expiry',
  'no-match-distinct-from-outage',
  'revoked-not-served-stale'
];

function loadFixture() {
  return JSON.parse(readFileSync(fixturePath, 'utf8'));
}

function hashSnapshot(snapshot) {
  return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (fixture.unit !== 'ms') throw new Error('millisecond units required');
  if (!Array.isArray(fixture.sources) || fixture.sources.length !== 2) throw new Error('two sources required');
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

function createGate() {
  const inflight = new Map();
  const retryAt = new Map();
  const retriedAt = new Map();
  const cache = new Map();
  let calls = 0;

  function outcomeFor(status) {
    if (status === 429) return 'rate-limited';
    if (status === 404) return 'no-match';
    if (status === 503) return 'outage';
    if (status === 200) return 'match';
    return 'outage';
  }

  function request({source, key, status, retryAfterMs = 0, at, hold = false, payload = null, revoked = false}) {
    const cached = cache.get(key);
    if (cached?.revoked || revoked) {
      return {suppressed: false, deduped: false, serve: false, stale: false, outcome: 'revoked', calls};
    }
    if ((retryAt.get(source) || 0) > at || (retriedAt.has(source) && retriedAt.get(source) === at)) {
      return {suppressed: true, deduped: false, serve: false, stale: false, outcome: 'rate-limited', calls, retryAt: retryAt.get(source)};
    }
    if (inflight.has(key)) {
      return {suppressed: false, deduped: true, serve: false, stale: false, outcome: inflight.get(key), calls};
    }
    calls += 1;
    const outcome = outcomeFor(status);
    if (hold) inflight.set(key, outcome);
    if (status === 429) retryAt.set(source, at + retryAfterMs);
    else if (retryAt.has(source) && retryAt.get(source) === at) retriedAt.set(source, at);
    if (status === 200 && payload) cache.set(key, {payload, revoked: false});
    if (!hold) inflight.delete(key);
    return {
      suppressed: false,
      deduped: false,
      serve: status === 200,
      stale: false,
      outcome,
      calls,
      retryAt: retryAt.get(source) || null
    };
  }

  function release(key) {
    inflight.delete(key);
  }

  function revoke(key) {
    const cached = cache.get(key);
    if (cached) cached.revoked = true;
  }

  return {request, release, revoke, calls: () => calls};
}

function replay(entry) {
  const before = hashSnapshot(entry.input);
  const gate = createGate();
  let last = null;
  let heldKey = null;
  let suppressed = false;
  let deduped = false;
  for (const [index, step] of entry.input.requests.entries()) {
    const status = index === 0 ? entry.input.status : (entry.input.retryStatus || entry.input.status);
    const result = gate.request({
      source: entry.input.source,
      key: entry.input.key,
      status,
      retryAfterMs: entry.input.retryAfterMs || 0,
      at: step.at,
      hold: Boolean(step.hold),
      payload: entry.input.payload || null
    });
    if (!result.suppressed && !result.deduped) last = result;
    else if (!last) last = result;
    suppressed = suppressed || result.suppressed;
    deduped = deduped || result.deduped;
    if (step.hold) heldKey = entry.input.key;
    else if (heldKey) {
      gate.release(heldKey);
      heldKey = null;
    }
    if (entry.input.revokeAfterCache && index === 0) gate.revoke(entry.input.key);
  }
  if (heldKey) gate.release(heldKey);
  let outageOutcome = null;
  if (entry.input.outage) {
    const outage = gate.request({
      source: entry.input.outage.source,
      key: entry.input.outage.key,
      status: entry.input.outage.status,
      at: 0
    });
    outageOutcome = outage.outcome;
  }
  const observed = {
    calls: gate.calls(),
    suppressed,
    deduped,
    retryAt: last?.retryAt ?? null,
    serve: last?.serve ?? false,
    stale: last?.stale ?? false,
    outcome: last?.outcome,
    outageOutcome,
    distinct: outageOutcome ? last?.outcome !== outageOutcome : undefined
  };
  assert.equal(hashSnapshot(entry.input), before, `${entry.name}: inputs mutated`);
  return observed;
}

test('provider expiry fixtures load with millisecond units and required cases', () => {
  const fixture = validateFixture(loadFixture());
  assert.equal(fixture.cases.length, requiredCases.length);
});

test('Retry-After, dedupe and one retry at expiry follow the fake clock', () => {
  const fixture = validateFixture(loadFixture());
  for (const name of ['retry-after-honored', 'dedupe-second-request', 'retry-once-at-expiry']) {
    const entry = fixture.cases.find(item => item.name === name);
    const observed = replay(entry);
    assert.equal(observed.calls, entry.expected.calls, name);
    if ('suppressed' in entry.expected) assert.equal(observed.suppressed, entry.expected.suppressed, name);
    if ('deduped' in entry.expected) assert.equal(observed.deduped, entry.expected.deduped, name);
    if ('retryAt' in entry.expected) assert.equal(observed.retryAt, entry.expected.retryAt, name);
    assert.equal(observed.outcome, entry.expected.outcome, name);
  }
});

test('no-match stays distinct from outage and a revoked item is not served stale', () => {
  const fixture = validateFixture(loadFixture());
  const noMatch = fixture.cases.find(item => item.name === 'no-match-distinct-from-outage');
  const observed = replay(noMatch);
  assert.equal(observed.outcome, 'no-match');
  assert.equal(observed.outageOutcome, 'outage');
  assert.equal(observed.distinct, true);
  assert.equal(observed.calls, noMatch.expected.calls);

  const revoked = fixture.cases.find(item => item.name === 'revoked-not-served-stale');
  const revokedObserved = replay(revoked);
  assert.equal(revokedObserved.serve, false);
  assert.equal(revokedObserved.stale, false);
  assert.equal(revokedObserved.outcome, 'revoked');
  assert.equal(revokedObserved.calls, 1);
});

test('duplicate names, a missing case and a mutated expected field fail locally', () => {
  const fixture = validateFixture(loadFixture());
  const duplicate = structuredClone(fixture);
  duplicate.cases.push(structuredClone(duplicate.cases[0]));
  assert.throws(() => validateFixture(duplicate), /duplicate or missing name/);

  const missing = structuredClone(fixture);
  missing.cases = missing.cases.filter(entry => entry.name !== 'retry-after-honored');
  assert.throws(() => validateFixture(missing), /missing case retry-after-honored/);

  const mutated = structuredClone(fixture.cases.find(entry => entry.name === 'retry-after-honored'));
  mutated.expected.calls = 2;
  const observed = replay(mutated);
  assert.notEqual(observed.calls, mutated.expected.calls);
});

test('owning document records Retry-After, no-match and revoked stale refusal', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#121',
    '#9',
    '#119',
    'retry-after',
    'fake clock',
    'deduplicated',
    'retry',
    'expiry',
    'no match',
    'outage',
    'revoked',
    'stale'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});
