import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const root = resolve(import.meta.dirname, '..');
const publicPath = resolve(root, 'public/edition-identity.js');
const modulePath = resolve(root, 'apps/listener/src/edition-identity.mjs');
const docPath = resolve(root, 'docs/features/edition-identity.md');
const casesPath = resolve(root, 'tests/fixtures/edition-cases.json');
const conflictsPath = resolve(root, 'tests/fixtures/edition-conflicts.json');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipListener = !existsSync(modulePath) && reducedTree && 'Listener edition identity is checked when listener sources are present';
const skipDoc = !existsSync(docPath) && reducedTree && 'Edition identity documentation is checked on a full checkout';

async function loadIdentity(path = publicPath) {
  return import(pathToFileURL(path).href);
}

function loadJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

test('owning document publishes hierarchy, tolerance, vetoes and correction', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    'Identifier hierarchy',
    '2000 ms',
    'withhold release photos',
    'library album id',
    '#8'
  ]) {
    assert.ok(doc.includes(required), `missing ${required}`);
  }
});

test('edition corpus abstains without decisive evidence and confirms only an exact consistent identifier', async () => {
  const {resolveEdition, WITHHELD_LINKS} = await loadIdentity();
  const fixture = loadJson(casesPath);
  for (const entry of fixture.cases) {
    const observed = resolveEdition(entry.input);
    assert.equal(observed.libraryAlbumId, entry.input.library.albumId, entry.name);
    assert.equal(observed.library.title, entry.input.library.title, entry.name);
    assert.equal(observed.library.artist, entry.input.library.artist, entry.name);
    assert.equal(observed.library.year, entry.input.library.year, entry.name);
    assert.equal(observed.decision, entry.expected.decision, entry.name);
    assert.equal(observed.confirmedReleaseId, entry.expected.confirmedReleaseId, entry.name);
    if (entry.expected.decision === 'confirm') {
      assert.equal(observed.releaseConfidence, 'confirmed', entry.name);
      assert.deepEqual(observed.withheld, [], entry.name);
      assert.equal(observed.recordingConfidence[0].confidence, 'confirmed', entry.name);
    } else {
      assert.equal(observed.releaseConfidence, 'withheld', entry.name);
      assert.deepEqual(observed.withheld, WITHHELD_LINKS, entry.name);
      assert.equal(observed.recordingConfidence[0].recordingId, null, entry.name);
    }
  }
});

test('a precise identifier with conflicting disc order stays unconfirmed and keeps the library album', async () => {
  const {resolveEdition} = await loadIdentity();
  const fixture = loadJson(conflictsPath);
  const byName = Object.fromEntries(fixture.cases.map(entry => [entry.name, entry]));
  const conflict = resolveEdition(byName['conflicting-disc-order'].input);
  assert.equal(conflict.decision, 'conflict');
  assert.equal(conflict.confirmedReleaseId, null);
  assert.equal(conflict.libraryAlbumId, 'lib-amber-ledger-owned');
  assert.equal(conflict.conflictField, 'disc');
  assert.equal(conflict.releaseConfidence, 'conflict');
  const recovered = resolveEdition(byName['conflict-removed'].input);
  assert.equal(recovered.decision, 'confirm');
  assert.equal(recovered.confirmedReleaseId, 'rel-amber-ledger-press-a');
  const renamed = resolveEdition(byName['track-id-change'].input);
  assert.equal(renamed.libraryAlbumId, recovered.libraryAlbumId);
  assert.notEqual(
    byName['track-id-change'].input.library.tracks[0].id,
    byName['conflict-removed'].input.library.tracks[0].id
  );
});

test('duration tolerance, artwork veto, correction and undo stay local to the library album', async () => {
  const {resolveEdition, createEditionStore, DURATION_TOLERANCE_MS} = await loadIdentity();
  const fixture = loadJson(casesPath);
  const exact = fixture.cases.find(entry => entry.name === 'exact-identifier');
  const close = structuredClone(exact.input);
  close.candidates[0].tracks[0].durationMs += DURATION_TOLERANCE_MS;
  assert.equal(resolveEdition(close).decision, 'confirm');
  const far = structuredClone(exact.input);
  far.candidates[0].tracks[0].durationMs += DURATION_TOLERANCE_MS + 1;
  const vetoed = resolveEdition(far);
  assert.equal(vetoed.decision, 'conflict');
  assert.equal(vetoed.conflictField, 'durationMs');

  const art = structuredClone(exact.input);
  art.library.artworkId = 'art-local-cover';
  art.candidates[0].artworkId = 'art-other-cover';
  const artConflict = resolveEdition(art);
  assert.equal(artConflict.decision, 'conflict');
  assert.equal(artConflict.conflictField, 'artwork');

  const store = createEditionStore();
  const ambiguous = fixture.cases.find(entry => entry.name === 'same-year-pressings');
  const withheld = store.resolve(ambiguous.input);
  assert.equal(withheld.decision, 'abstain');
  const corrected = store.correct(ambiguous.input.library.albumId, 'rel-amber-ledger-press-a');
  assert.equal(corrected.decision, 'confirm');
  assert.equal(corrected.confirmedReleaseId, 'rel-amber-ledger-press-a');
  assert.equal(corrected.libraryAlbumId, ambiguous.input.library.albumId);
  assert.ok(corrected.revision > withheld.revision);
  const undone = store.undo(ambiguous.input.library.albumId);
  assert.equal(undone.decision, 'abstain');
  assert.equal(undone.confirmedReleaseId, null);
  assert.equal(undone.libraryAlbumId, ambiguous.input.library.albumId);
  assert.ok(undone.revision > corrected.revision);
  const reset = store.reset(ambiguous.input.library.albumId);
  assert.equal(reset.decision, 'abstain');

  const {genreFallback} = await loadIdentity();
  assert.deepEqual(genreFallback({albumGenre: 'Night jazz', artistGenre: 'Jazz'}), {
    genre: 'Night jazz',
    source: 'album',
    labelled: false
  });
  assert.deepEqual(genreFallback({artistGenre: 'Jazz'}), {
    genre: 'Jazz',
    source: 'artist',
    labelled: true
  });
});

test('listener matcher matches the browser module', {skip: skipListener}, async () => {
  const browser = await loadIdentity(publicPath);
  const listener = await loadIdentity(modulePath);
  const fixture = loadJson(casesPath);
  for (const entry of fixture.cases) {
    assert.deepEqual(listener.resolveEdition(entry.input), browser.resolveEdition(entry.input), entry.name);
  }
  assert.equal(listener.DURATION_TOLERANCE_MS, browser.DURATION_TOLERANCE_MS);
  assert.deepEqual(listener.IDENTIFIER_HIERARCHY, browser.IDENTIFIER_HIERARCHY);
});
