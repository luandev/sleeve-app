import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/credit-subject.json');
const docPath = resolve(root, 'docs/features/credit-subject.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Credit-subject documentation is checked on a full checkout';
const requiredCases = [
  'matched-edition-album-producer-stays-album-scoped',
  'matched-edition-guest-only-on-track-two',
  'matched-edition-track-one-hides-guest',
  'mismatched-edition-withholds-guest-and-uses-local-fallback',
  'missing-source-withholds-credit'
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

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  requireText(fixture.album?.albumId, 'album id');
  requireText(fixture.album?.title, 'album title');
  if (!Array.isArray(fixture.album?.tracks) || fixture.album.tracks.length < 2) {
    throw new Error('track two required');
  }
  requireText(fixture.editions?.matched, 'matched edition');
  requireText(fixture.editions?.mismatched, 'mismatched edition');
  requireText(fixture.missingSource, 'missing source');
  if (!Array.isArray(fixture.localFallback) || fixture.localFallback.length === 0) {
    throw new Error('local fallback required');
  }
  if (!Array.isArray(fixture.credits) || fixture.credits.length === 0) throw new Error('credits required');
  if (!Array.isArray(fixture.cases) || fixture.cases.length === 0) throw new Error('cases required');
  const names = new Set();
  for (const entry of fixture.cases) {
    if (!entry?.name || names.has(entry.name)) throw new Error('duplicate or missing case name');
    names.add(entry.name);
    requireText(entry.reason, `${entry.name}: reason`);
    requireText(entry.currentEditionId, `${entry.name}: current edition`);
    requireText(entry.currentSubject?.kind, `${entry.name}: subject kind`);
    requireText(entry.currentSubject?.id, `${entry.name}: subject id`);
    if (!entry.expected || typeof entry.expected !== 'object') throw new Error(`${entry.name}: expected result required`);
    if (!Array.isArray(entry.expected.displayed)) throw new Error(`${entry.name}: displayed credits required`);
    if (!Array.isArray(entry.expected.withheld)) throw new Error(`${entry.name}: withheld credits required`);
  }
  for (const required of requiredCases) {
    if (!names.has(required)) throw new Error(`missing ${required}`);
  }
  const namesUsed = new Set([
    fixture.album.artist,
    ...fixture.credits.map(credit => credit.name),
    ...fixture.localFallback.map(credit => credit.name)
  ]);
  if (namesUsed.size < 3) throw new Error('invented names required');
  const evidence = fixture.credits.map(credit => credit.evidenceId);
  if (evidence.some(id => typeof id !== 'string' || !id.trim())) throw new Error('evidence ids required');
  if (!fixture.credits.some(credit => credit.source === fixture.missingSource)) {
    throw new Error('one missing source required');
  }
  return fixture;
}

function creditKey(credit) {
  return {
    name: credit.name,
    role: credit.role,
    scope: credit.scope,
    ...(credit.trackId ? {trackId: credit.trackId} : {}),
    source: credit.source,
    evidenceId: credit.evidenceId
  };
}

function belongsToSubject(credit, subject) {
  if (credit.scope === 'album') return true;
  if (credit.scope === 'track') return subject.kind === 'track' && credit.trackId === subject.id;
  return false;
}

function replay(fixture, entry) {
  const inputHash = hashSnapshot({
    credits: fixture.credits,
    localFallback: fixture.localFallback,
    currentEditionId: entry.currentEditionId,
    currentSubject: entry.currentSubject
  });
  const matched = entry.currentEditionId === fixture.editions.matched;
  const displayed = [];
  const withheld = [];

  if (!matched) {
    for (const credit of fixture.credits) withheld.push(credit.name);
    for (const credit of fixture.localFallback) displayed.push(creditKey(credit));
  } else {
    for (const credit of fixture.credits) {
      const sourceMissing = credit.source === fixture.missingSource;
      const editionMatch = credit.editionId === fixture.editions.matched;
      if (!editionMatch || sourceMissing || !belongsToSubject(credit, entry.currentSubject)) {
        withheld.push(credit.name);
        continue;
      }
      displayed.push(creditKey(credit));
    }
  }

  const uniqueWithheld = [...new Set(withheld)].filter(name => !displayed.some(credit => credit.name === name));
  if (hashSnapshot({
    credits: fixture.credits,
    localFallback: fixture.localFallback,
    currentEditionId: entry.currentEditionId,
    currentSubject: entry.currentSubject
  }) !== inputHash) {
    throw new Error(`${entry.name}: invented inputs changed`);
  }
  return {
    displayed,
    withheld: uniqueWithheld,
    fallback: !matched,
    inventedCredits: displayed.some(credit => !credit.evidenceId || credit.source === fixture.missingSource)
  };
}

test('credit subject fixtures use invented names, evidence ids and one missing source', () => {
  const fixture = validateFixture(loadFixture());
  assert.equal(fixture.album.title, 'Amber Ledger');
  assert.equal(fixture.missingSource, 'src-missing');
  assert.ok(fixture.credits.every(credit => credit.evidenceId));
});

test('album producer, track guest and mismatched edition match the fixture', () => {
  const fixture = validateFixture(loadFixture());
  const before = hashSnapshot(fixture);
  for (const entry of fixture.cases) {
    const result = replay(fixture, entry);
    assert.deepEqual(result.displayed, entry.expected.displayed, entry.name);
    assert.deepEqual(result.withheld, entry.expected.withheld, entry.name);
    assert.equal(result.fallback, entry.expected.fallback, entry.name);
    assert.equal(result.inventedCredits, entry.expected.inventedCredits, entry.name);
  }
  assert.equal(hashSnapshot(fixture), before);
});

test('a missing case and a mutated expected guest fail locally', () => {
  const fixture = validateFixture(loadFixture());
  const missing = structuredClone(fixture);
  missing.cases = missing.cases.filter(entry => entry.name !== 'matched-edition-guest-only-on-track-two');
  assert.throws(() => validateFixture(missing), /missing matched-edition-guest-only-on-track-two/);

  const guest = fixture.cases.find(entry => entry.name === 'matched-edition-guest-only-on-track-two');
  const result = replay(fixture, guest);
  assert.deepEqual(result.displayed, guest.expected.displayed);
  const mutated = structuredClone(guest);
  mutated.expected.displayed = mutated.expected.displayed.filter(credit => credit.role !== 'guest');
  assert.notDeepEqual(result.displayed, mutated.expected.displayed);
});

test('owning document records album producer, track guest, mismatched edition and missing source', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#124',
    '#90',
    '#10',
    'album producer',
    'album-scoped',
    'guest',
    'track two',
    'matched edition',
    'mismatched edition',
    'local fallback',
    'invented credits',
    'missing source',
    'invented names',
    'evidence ids'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});
