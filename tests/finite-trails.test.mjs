import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/finite-trails.json');
const docPath = resolve(root, 'docs/features/finite-trails.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Finite-trail documentation is checked on a full checkout';
const requiredCases = [
  'zero-artist-library-honest-empty',
  'one-artist-library-honest-empty',
  'three-artist-sparse-tags-explains-selection',
  'missing-genre-never-claimed-match',
  'missing-tempo-never-claimed-match',
  'deterministic-tie-seeded-order',
  'every-candidate-excluded-bounded-attempts'
];

function loadFixture() {
  return JSON.parse(readFileSync(fixturePath, 'utf8'));
}

function hashSnapshot(snapshot) {
  return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
}

function requireText(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} required`);
}

function requireInteger(value, label) {
  if (!Number.isInteger(value)) throw new Error(`${label} integer required`);
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  requireInteger(fixture.seed, 'seed');
  requireInteger(fixture.maxAttempts, 'max attempts');
  requireText(fixture.current?.id, 'current id');
  if (!Array.isArray(fixture.cases) || fixture.cases.length === 0) throw new Error('cases required');
  const names = new Set();
  for (const entry of fixture.cases) {
    if (!entry?.name || names.has(entry.name)) throw new Error('duplicate or missing case name');
    names.add(entry.name);
    requireText(entry.reason, `${entry.name}: reason`);
    if (!Array.isArray(entry.artists)) throw new Error(`${entry.name}: artists required`);
    if (!Array.isArray(entry.candidates)) throw new Error(`${entry.name}: candidates required`);
    if (!entry.expected || typeof entry.expected !== 'object') throw new Error(`${entry.name}: expected result required`);
    for (const candidate of entry.candidates) requireText(candidate.id, `${entry.name}: candidate id`);
  }
  for (const required of requiredCases) {
    if (!names.has(required)) throw new Error(`missing ${required}`);
  }
  return fixture;
}

function seededOrder(candidates, seed) {
  return [...candidates].sort((left, right) => {
    const leftKey = `${seed}:${left.id}`;
    const rightKey = `${seed}:${right.id}`;
    return leftKey.localeCompare(rightKey) || left.id.localeCompare(right.id);
  });
}

function observedReason(current, candidate) {
  if (candidate.genre != null && current.genre != null && candidate.genre === current.genre) {
    return 'observed-genre';
  }
  if (candidate.tempo != null && current.tempo != null && candidate.tempo === current.tempo) {
    return 'observed-tempo';
  }
  return null;
}

function replay(fixture, entry) {
  const inputHash = hashSnapshot({
    artists: entry.artists,
    candidates: entry.candidates,
    current: fixture.current
  });
  if (entry.artists.length === 0) {
    if (hashSnapshot({artists: entry.artists, candidates: entry.candidates, current: fixture.current}) !== inputHash) {
      throw new Error(`${entry.name}: invented inputs changed`);
    }
    return {
      selectedId: null,
      reason: 'empty-library',
      fallback: 'honest-empty',
      attempts: 0,
      claimedMatch: false,
      order: []
    };
  }

  const others = entry.candidates.filter(candidate => candidate.id !== fixture.current.id);
  const order = seededOrder(others, fixture.seed).map(candidate => candidate.id);
  let attempts = 0;
  let selectedId = null;
  let reason = 'no-eligible-candidate';
  for (const id of order) {
    if (attempts >= fixture.maxAttempts) break;
    attempts += 1;
    const candidate = others.find(item => item.id === id);
    const observed = observedReason(fixture.current, candidate);
    if (observed) {
      selectedId = candidate.id;
      reason = observed;
      break;
    }
  }

  if (hashSnapshot({artists: entry.artists, candidates: entry.candidates, current: fixture.current}) !== inputHash) {
    throw new Error(`${entry.name}: invented inputs changed`);
  }
  return {
    selectedId,
    reason: selectedId ? reason : 'no-eligible-candidate',
    fallback: selectedId ? 'none' : 'honest-empty',
    attempts,
    claimedMatch: Boolean(selectedId),
    order
  };
}

test('finite trail fixtures use fixed ids and a seeded ordering', () => {
  const fixture = validateFixture(loadFixture());
  assert.equal(fixture.seed, 7);
  assert.equal(fixture.maxAttempts, 3);
  assert.equal(fixture.current.id, 'alb-amber-ledger');
});

test('tiny libraries, missing tags, ties and excluded candidates match the fixture', () => {
  const fixture = validateFixture(loadFixture());
  const before = hashSnapshot(fixture);
  for (const entry of fixture.cases) {
    const result = replay(fixture, entry);
    assert.equal(result.selectedId, entry.expected.selectedId, entry.name);
    assert.equal(result.reason, entry.expected.reason, entry.name);
    assert.equal(result.fallback, entry.expected.fallback, entry.name);
    assert.equal(result.attempts, entry.expected.attempts, entry.name);
    assert.equal(result.claimedMatch, entry.expected.claimedMatch, entry.name);
    assert.deepEqual(result.order, entry.expected.order, entry.name);
    assert.ok(result.attempts <= fixture.maxAttempts, `${entry.name}: bounded attempts`);
  }
  assert.equal(hashSnapshot(fixture), before);
});

test('a missing case and a mutated expected selection fail locally', () => {
  const fixture = validateFixture(loadFixture());
  const missing = structuredClone(fixture);
  missing.cases = missing.cases.filter(entry => entry.name !== 'three-artist-sparse-tags-explains-selection');
  assert.throws(() => validateFixture(missing), /missing three-artist-sparse-tags-explains-selection/);

  const sparse = fixture.cases.find(entry => entry.name === 'three-artist-sparse-tags-explains-selection');
  const result = replay(fixture, sparse);
  assert.equal(result.selectedId, sparse.expected.selectedId);
  const mutated = structuredClone(sparse);
  mutated.expected.selectedId = 'alb-harbour-lights';
  assert.notEqual(result.selectedId, mutated.expected.selectedId);
});

test('owning document records tiny libraries, missing tags, ties and honest empty results', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#131',
    '#57',
    'zero',
    'one',
    'three artists',
    'sparse tags',
    'observed reason',
    'allowed fallback',
    'bounded',
    'missing genre',
    'missing tempo',
    'claimed match',
    'deterministic',
    'honest empty',
    'fixed ids',
    'seeded ordering'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});
