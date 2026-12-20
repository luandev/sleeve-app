import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {
  FIELDS,
  REGISTER,
  TERMS_REVIEWED,
  createRightsStore,
  decideUse,
  lookupRights
} from '../context/provider-rights.mjs';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/provider-rights.json');
const docPath = resolve(root, 'docs/features/provider-rights.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Provider rights documentation is checked on a full checkout';

function loadFixture() {
  return JSON.parse(readFileSync(fixturePath, 'utf8'));
}

test('register records every required field with terms, expiry and a local alternative', () => {
  assert.equal(TERMS_REVIEWED, '2026-12-20');
  assert.deepEqual(FIELDS, [
    'local-metadata',
    'artwork',
    'press-photos',
    'credits',
    'lyrics',
    'release-era'
  ]);
  const covered = new Set(REGISTER.map(entry => entry.field));
  for (const field of FIELDS) assert.ok(covered.has(field), `missing field ${field}`);
  for (const entry of REGISTER) {
    for (const key of ['display', 'cache', 'attribution', 'expiry', 'region', 'removal', 'termsUrl', 'termsReviewed', 'localAlternative', 'rights']) {
      assert.equal(typeof entry[key], 'string', `${entry.source}:${entry.field} ${key}`);
      assert.ok(entry[key].trim(), `${entry.source}:${entry.field} ${key}`);
    }
    assert.equal(entry.termsReviewed, TERMS_REVIEWED);
    assert.match(entry.termsUrl, /^https:\/\//);
  }
});

test('unknown rights default to unavailable and blocked lyrics cannot be served', () => {
  const unknown = decideUse({source: 'cover-art-archive', field: 'artwork'});
  assert.equal(unknown.status, 'unavailable');
  assert.equal(unknown.available, false);
  assert.equal(unknown.reason, 'unknown-rights');
  const lyrics = decideUse({source: 'lrclib', field: 'lyrics', rights: 'unknown'});
  assert.equal(lyrics.serve, false);
  assert.equal(lyrics.refresh, false);
  const missing = decideUse({source: 'unknown-provider', field: 'lyrics'});
  assert.equal(missing.reason, 'unknown-rights');
  assert.equal(lookupRights('genius', 'lyrics').display, 'unavailable');
});

test('permitted, blocked and revoked sources follow the fixture decisions', () => {
  const fixture = loadFixture();
  const store = createRightsStore();
  for (const entry of fixture.cases) {
    store.put({
      id: entry.name,
      source: entry.source,
      field: entry.field,
      rights: entry.rights,
      payload: entry.payload
    });
    if (entry.withdrawAfterCache) store.withdraw(entry.name);
    const decision = decideUse({
      source: entry.source,
      field: entry.field,
      rights: entry.withdrawAfterCache ? 'withdrawn' : entry.rights,
      withdrawn: Boolean(entry.withdrawAfterCache)
    });
    assert.equal(decision.status, entry.expected.status, entry.name);
    assert.equal(decision.available, entry.expected.available, entry.name);
    assert.equal(decision.serve, entry.expected.serve, entry.name);
    assert.equal(decision.refresh, entry.expected.refresh, entry.name);
    assert.equal(decision.reason, entry.expected.reason, entry.name);
    const served = store.serve(entry.name);
    assert.equal(served.available, entry.expected.available, entry.name);
    if (!entry.expected.available) assert.equal(served.payload, null, entry.name);
  }
});

test('withdrawal while cached blocks serve and refresh of restricted bytes and excerpts', () => {
  const store = createRightsStore();
  store.put({
    id: 'cached-cover',
    source: 'commons',
    field: 'artwork',
    rights: 'cc-by',
    payload: 'invented-bytes-amber'
  });
  store.put({
    id: 'cached-lyrics',
    source: 'local-lyrics',
    field: 'lyrics',
    rights: 'owner-supplied',
    payload: 'invented-excerpt-amber'
  });
  assert.equal(store.serve('cached-cover').payload, 'invented-bytes-amber');
  assert.equal(store.serve('cached-lyrics').payload, 'invented-excerpt-amber');
  store.withdraw('cached-cover');
  store.withdraw('cached-lyrics');
  assert.deepEqual(store.serve('cached-cover'), {available: false, payload: null, reason: 'withdrawn'});
  assert.deepEqual(store.serve('cached-lyrics'), {available: false, payload: null, reason: 'withdrawn'});
  assert.deepEqual(store.refresh('cached-cover', 'invented-bytes-amber-2'), {refreshed: false, reason: 'withdrawn'});
  assert.deepEqual(store.refresh('cached-lyrics', 'invented-excerpt-amber-2'), {refreshed: false, reason: 'withdrawn'});
  assert.equal(store.serve('cached-cover').payload, null);
  assert.equal(store.serve('cached-lyrics').payload, null);
});

test('a mutated expected decision fails locally', () => {
  const fixture = loadFixture();
  const mutated = structuredClone(fixture.cases[0]);
  mutated.expected.status = 'unavailable';
  const observed = decideUse(fixture.cases[0]);
  assert.notEqual(observed.status, mutated.expected.status);
});

test('owning document records permitted use, unknown default and withdrawal', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#119',
    'Unknown rights default to unavailable',
    'permitted',
    'blocked',
    'revoked',
    '2026-12-20',
    'https://musicbrainz.org/doc/About/Data_License',
    'https://musicbrainz.org/doc/Cover_Art_Archive',
    'https://lrclib.net/docs',
    'local cover',
    'cannot be served or refreshed'
  ]) {
    assert.ok(doc.includes(required), `missing ${required}`);
  }
});
