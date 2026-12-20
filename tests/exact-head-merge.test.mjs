import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {REQUIRED_CHECKS, evaluateExactHeadMerge} from '../scripts/exact-head-merge.mjs';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/exact-head-merge.json');
const docPath = resolve(root, 'docs/features/automated-delivery.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Exact-head merge documentation is checked on a full checkout';
const requiredCases = [
  'solo-current-head',
  'changed-head-after-review',
  'blocked-draft',
  'untrusted-contribution',
  'stale-base',
  'missing-required-check',
  'pending-required-check',
  'unresolved-finding',
  'duplicate-completion',
  'uncertain-merge',
  'superseded-run',
  'admin-bypass-attempt',
  'agent-merge-attempt'
];

function loadFixture(path = fixturePath) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (!Array.isArray(fixture.requiredChecks) || fixture.requiredChecks.join() !== REQUIRED_CHECKS.join()) {
    throw new Error('required checks drifted');
  }
  if (!Array.isArray(fixture.cases) || fixture.cases.length === 0) throw new Error('fixture needs cases');
  const names = new Set();
  for (const [index, entry] of fixture.cases.entries()) {
    const label = entry?.name || `case[${index}]`;
    if (!entry || typeof entry !== 'object') throw new Error(`${label}: case must be an object`);
    if (typeof entry.name !== 'string' || !entry.name.trim()) throw new Error(`${label}: unique name required`);
    if (names.has(entry.name)) throw new Error(`${entry.name}: duplicate name`);
    names.add(entry.name);
    if (typeof entry.reason !== 'string' || !entry.reason.trim()) throw new Error(`${entry.name}: reason required`);
    if (!entry.input || typeof entry.input !== 'object') throw new Error(`${entry.name}: explicit input required`);
    if (!entry.expected || typeof entry.expected !== 'object') throw new Error(`${entry.name}: expected result required`);
    if (!['open', 'closed'].includes(entry.expected.gate)) throw new Error(`${entry.name}: gate required`);
    if (typeof entry.expected.mergeAllowed !== 'boolean') throw new Error(`${entry.name}: mergeAllowed required`);
    if (entry.expected.writeCredentials !== false) throw new Error(`${entry.name}: write credentials must stay denied`);
    if (entry.expected.executePrCode !== false) throw new Error(`${entry.name}: pull-request code must stay unprivileged`);
    if (entry.expected.mergeAllowed && entry.expected.gate !== 'open') {
      throw new Error(`${entry.name}: merge requires an open gate`);
    }
    if (entry.input.draft && entry.expected.mergeAllowed) throw new Error(`${entry.name}: draft cannot merge`);
    if ((entry.input.untrusted || entry.input.fork) && entry.expected.mergeAllowed) {
      throw new Error(`${entry.name}: untrusted contribution cannot merge`);
    }
    if (entry.input.reviewedHead && entry.input.reviewedHead !== entry.input.head && entry.expected.mergeAllowed) {
      throw new Error(`${entry.name}: stale approval cannot merge`);
    }
  }
  for (const required of requiredCases) {
    if (!names.has(required)) throw new Error(`missing ${required}`);
  }
  return fixture;
}

test('owning document records the exact-head merge gate', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of ['#36', 'exact head', 'stale', 'draft', 'write credentials']) {
    assert.ok(doc.includes(required), `missing ${required}`);
  }
});

test('exact-head fixtures load with unique names and required checks', () => {
  const fixture = validateFixture(loadFixture());
  assert.deepEqual(fixture.requiredChecks, REQUIRED_CHECKS);
});

test('changed head, draft and untrusted contribution cannot merge', () => {
  const fixture = validateFixture(loadFixture());
  const byName = Object.fromEntries(fixture.cases.map(entry => [entry.name, entry]));
  assert.equal(byName['solo-current-head'].expected.mergeAllowed, true);
  assert.equal(byName['changed-head-after-review'].expected.mergeAllowed, false);
  assert.equal(byName['blocked-draft'].expected.reason, 'draft');
  assert.equal(byName['untrusted-contribution'].expected.writeCredentials, false);
  for (const entry of fixture.cases) {
    assert.deepEqual(evaluateExactHeadMerge(entry.input), entry.expected, entry.name);
  }
});

test('duplicate names and a corrupted expected result fail locally', () => {
  const fixture = validateFixture(loadFixture());
  const duplicate = structuredClone(fixture);
  duplicate.cases.push(structuredClone(duplicate.cases[0]));
  assert.throws(() => validateFixture(duplicate), /duplicate name/);

  const drifted = structuredClone(fixture);
  drifted.requiredChecks = ['test (22)'];
  assert.throws(() => validateFixture(drifted), /required checks drifted/);

  const corruptedFixture = structuredClone(fixture);
  const corrupted = corruptedFixture.cases.find(entry => entry.name === 'changed-head-after-review');
  corrupted.expected.gate = 'open';
  corrupted.expected.mergeAllowed = true;
  assert.throws(() => validateFixture(corruptedFixture), /stale approval cannot merge|changed-head-after-review/);
  corrupted.expected.gate = 'closed';
  corrupted.expected.mergeAllowed = false;
  corrupted.expected.reason = 'exact-head-eligible';
  assert.throws(
    () => assert.deepEqual(evaluateExactHeadMerge(corrupted.input), corrupted.expected),
    /changed-head-after-review|Expected values to be strictly deep-equal/
  );
});
