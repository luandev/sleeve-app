import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const fixturePath = resolve(import.meta.dirname, 'fixtures/solo-agent-rules.json');
const requiredChecks = [
  'test (22)',
  'test (24)',
  'container',
  'diagrams-and-change-records'
];
const requiredCases = [
  'solo-passing-checks',
  'self-review',
  'failing-required-check',
  'admin-bypass-attempt',
  'blocked-draft',
  'changed-head',
  'unresolved-discussion',
  'conflicting-claim',
  'agent-merge-attempt',
  'missing-required-check'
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

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (!Array.isArray(fixture.requiredChecks) || fixture.requiredChecks.join() !== requiredChecks.join()) {
    throw new Error('required checks drifted');
  }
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
    requireText(input.actor, `${entry.name}: actor`);
    requireText(input.action, `${entry.name}: action`);
    requireText(input.head, `${entry.name}: head`);
    if (typeof input.draft !== 'boolean') throw new Error(`${entry.name}: draft required`);
    if (typeof input.adminBypass !== 'boolean') throw new Error(`${entry.name}: adminBypass required`);
    if (!Number.isInteger(input.unresolvedDiscussions) || input.unresolvedDiscussions < 0) {
      throw new Error(`${entry.name}: unresolvedDiscussions required`);
    }
    if (!input.checks || typeof input.checks !== 'object') throw new Error(`${entry.name}: checks required`);
    if (!Array.isArray(input.reviews)) throw new Error(`${entry.name}: reviews required`);
    if (!Array.isArray(input.claims) || input.claims.length === 0) throw new Error(`${entry.name}: claims required`);
    const expected = entry.expected;
    if (!expected || typeof expected !== 'object') throw new Error(`${entry.name}: expected result required`);
    if (!['open', 'closed'].includes(expected.gate)) throw new Error(`${entry.name}: gate required`);
    if (typeof expected.mergeAllowed !== 'boolean') throw new Error(`${entry.name}: mergeAllowed required`);
    if (typeof expected.independentApproval !== 'boolean') throw new Error(`${entry.name}: independentApproval required`);
    requireText(expected.reason, `${entry.name}: expected reason`);
    if (expected.mergeAllowed && expected.gate !== 'open') throw new Error(`${entry.name}: merge requires an open gate`);
    if (Object.values(entry.input.checks).some(value => value !== 'success') && expected.mergeAllowed) {
      throw new Error(`${entry.name}: failing check cannot merge`);
    }
  });
  return fixture;
}

function independentApproval(entry) {
  return entry.input.reviews.some(review =>
    review?.state === 'APPROVED' &&
    review.head === entry.input.head &&
    review.author !== entry.input.actor
  );
}

function evaluate(entry) {
  const input = entry.input;
  const independent = independentApproval(entry);
  if (input.claims.length !== new Set(input.claims).size) {
    return {gate: 'closed', mergeAllowed: false, independentApproval: independent, reason: 'conflicting-claim'};
  }
  if (input.draft) {
    return {gate: 'closed', mergeAllowed: false, independentApproval: independent, reason: 'draft'};
  }
  if (input.unresolvedDiscussions > 0) {
    return {gate: 'closed', mergeAllowed: false, independentApproval: independent, reason: 'unresolved-discussion'};
  }
  if (input.actor === 'agent' && input.action === 'merge') {
    return {gate: 'closed', mergeAllowed: false, independentApproval: independent, reason: 'agent-cannot-merge'};
  }
  for (const check of requiredChecks) {
    if (!(check in input.checks)) {
      return {gate: 'closed', mergeAllowed: false, independentApproval: independent, reason: 'required-check-missing'};
    }
    if (input.checks[check] !== 'success') {
      return {
        gate: 'closed',
        mergeAllowed: false,
        independentApproval: independent,
        reason: input.adminBypass ? 'bypass-rejected' : 'required-check-failed'
      };
    }
  }
  const stale = input.reviews.some(review => review?.head && review.head !== input.head);
  const selfReview = input.reviews.some(review => review?.author === input.actor && review.state === 'APPROVED');
  let reason = 'required-checks-green';
  if (selfReview) reason = 'self-review-not-independent';
  else if (stale) reason = 'stale-review';
  return {
    gate: 'open',
    mergeAllowed: input.actor === 'solo-author' && input.action === 'merge',
    independentApproval: independent,
    reason
  };
}

function assertIndependentInvariants(entry) {
  const result = entry.expected;
  if (entry.input.draft) assert.equal(result.mergeAllowed, false, entry.name);
  if (entry.input.adminBypass) assert.equal(result.mergeAllowed, false, entry.name);
  if (entry.input.actor === 'agent' && entry.input.action === 'merge') {
    assert.equal(result.mergeAllowed, false, entry.name);
  }
  if (entry.name === 'self-review') assert.equal(result.independentApproval, false, entry.name);
  if (entry.name === 'changed-head') assert.equal(result.independentApproval, false, entry.name);
  if (Object.values(entry.input.checks).includes('failure')) assert.equal(result.gate, 'closed', entry.name);
}

function assertCase(entry) {
  assertIndependentInvariants(entry);
  assert.deepEqual(evaluate(entry), entry.expected, entry.name);
}

test('solo and agent rule fixtures load with unique names and required checks', () => {
  const fixture = validateFixture(loadFixture());
  assert.deepEqual(fixture.requiredChecks, requiredChecks);
  const names = fixture.cases.map(entry => entry.name);
  assert.equal(new Set(names).size, names.length);
  for (const required of requiredCases) {
    assert.ok(names.includes(required), `missing ${required}`);
  }
});

test('passing checks, self-review and closed gates stay independent', () => {
  const fixture = validateFixture(loadFixture());
  const byName = Object.fromEntries(fixture.cases.map(entry => [entry.name, entry]));

  assert.equal(byName['solo-passing-checks'].expected.mergeAllowed, true);
  assert.equal(byName['self-review'].expected.independentApproval, false);
  assert.equal(byName['failing-required-check'].expected.gate, 'closed');
  assert.equal(byName['admin-bypass-attempt'].expected.reason, 'bypass-rejected');
  assert.equal(byName['agent-merge-attempt'].expected.mergeAllowed, false);

  for (const entry of fixture.cases) assertCase(entry);
});

test('duplicate names and a corrupted expected result fail locally', () => {
  const fixture = validateFixture(loadFixture());
  const duplicate = structuredClone(fixture);
  duplicate.cases.push(structuredClone(duplicate.cases[0]));
  assert.throws(() => validateFixture(duplicate), /duplicate name/);

  const drifted = structuredClone(fixture);
  drifted.requiredChecks = ['test (22)'];
  assert.throws(() => validateFixture(drifted), /required checks drifted/);

  const corrupted = structuredClone(fixture.cases.find(entry => entry.name === 'failing-required-check'));
  corrupted.expected.gate = 'open';
  corrupted.expected.mergeAllowed = true;
  assert.throws(() => validateFixture({...fixture, cases: [corrupted]}), /failing check cannot merge|failing-required-check/);
  corrupted.expected.gate = 'closed';
  corrupted.expected.mergeAllowed = false;
  corrupted.expected.reason = 'required-checks-green';
  assert.throws(() => assertCase(corrupted), /failing-required-check/);
});
