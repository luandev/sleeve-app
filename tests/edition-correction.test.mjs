import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createEditionCorrection} from '../context/edition-correction.mjs';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/edition-correction.json');
const docPath = resolve(root, 'docs/features/edition-correction.md');
const listenerModule = resolve(root, 'apps/listener/src/edition-correction.mjs');
const contextModule = resolve(root, 'context/edition-correction.mjs');
const identityContext = resolve(root, 'context/edition-identity.mjs');
const identityListener = resolve(root, 'apps/listener/src/edition-identity.mjs');
const notesPath = resolve(root, 'apps/listener/src/RecordNotes.tsx');
const editionUiPath = resolve(root, 'apps/listener/src/EditionCorrection.tsx');
const browserPath = resolve(root, 'public/edition-correction.js');
const panelPath = resolve(root, 'public/record-panel.js');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Edition-correction documentation is checked on a full checkout';
const skipSources = (!existsSync(notesPath) || !existsSync(editionUiPath) || !existsSync(listenerModule))
  && reducedTree && 'Listener edition-correction sources are checked on a full checkout';
const skipBrowser = !existsSync(browserPath) && reducedTree && 'Browser edition correction is checked when the reference app is present';

function loadFixture() {
  return JSON.parse(readFileSync(fixturePath, 'utf8'));
}

function boundStore(fixture, extras = {}) {
  const store = createEditionCorrection(extras);
  store.bind({
    library: fixture.album.library,
    candidates: fixture.album.candidates,
    queue: fixture.album.queue
  });
  return store;
}

test('owning document publishes inspect, persist, restart and reset', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#126',
    'inspect',
    'choose',
    'reset',
    'attribution',
    'local overlay',
    'restart',
    'late old response',
    'offline',
    'keyboard return',
    'queue',
    '#8',
    '#72'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});

test('inspect lists two pressings and keeps the library copy unconfirmed', () => {
  const fixture = loadFixture();
  const expected = fixture.cases.find(entry => entry.name === 'inspect-two-pressings').expected;
  const store = boundStore(fixture);
  const inspected = store.inspect(fixture.album.library.albumId);
  assert.equal(inspected.pressings.length, expected.pressingCount);
  assert.equal(inspected.uncertain, expected.uncertain);
  assert.equal(inspected.attribution, expected.attribution);
  assert.equal(inspected.returnFocus, expected.returnFocus);
  assert.equal(inspected.plex.title, fixture.album.library.title);
  assert.deepEqual(inspected.queue, fixture.album.queue);
});

test('choose persists a local override without changing Plex metadata or the queue', () => {
  const fixture = loadFixture();
  const entry = fixture.cases.find(item => item.name === 'choose-local-override');
  let saved = null;
  const store = boundStore(fixture, {save: snapshot => { saved = snapshot; }});
  const chosen = store.choose(fixture.album.library.albumId, entry.input.releaseId);
  assert.equal(chosen.selectedReleaseId, entry.expected.selectedReleaseId);
  assert.equal(chosen.correctionActive, entry.expected.correctionActive);
  assert.match(chosen.attribution, /Local correction/);
  assert.equal(chosen.plex.title, entry.expected.plexTitle);
  assert.equal(chosen.plex.artist, entry.expected.plexArtist);
  assert.equal(chosen.plex.year, entry.expected.plexYear);
  assert.deepEqual(chosen.queue, entry.expected.queue);
  assert.equal(saved.albums[fixture.album.library.albumId].correction.releaseId, entry.expected.selectedReleaseId);
  assert.equal(saved.schemaVersion, 1);
});

test('restart and a late old response keep only the corrected edition', () => {
  const fixture = loadFixture();
  const chosenCase = fixture.cases.find(item => item.name === 'choose-local-override');
  const restart = fixture.cases.find(item => item.name === 'restart-keeps-correction').expected;
  const late = fixture.cases.find(item => item.name === 'late-old-response');
  const store = boundStore(fixture);
  store.choose(fixture.album.library.albumId, chosenCase.input.releaseId);
  const snapshot = store.snapshot();
  const reopened = createEditionCorrection({saved: snapshot});
  const visible = reopened.visible(fixture.album.library.albumId);
  assert.equal(visible.selectedReleaseId, restart.selectedReleaseId);
  assert.equal(visible.correctionActive, restart.correctionActive);
  const stale = reopened.applyLate(fixture.album.library.albumId, late.input);
  assert.equal(stale.ignored, late.expected.ignored);
  assert.equal(stale.selectedReleaseId, late.expected.selectedReleaseId);
});

test('reset restores uncertainty and offline recovery keeps the saved overlay', () => {
  const fixture = loadFixture();
  const chosenCase = fixture.cases.find(item => item.name === 'choose-local-override');
  const resetExpected = fixture.cases.find(item => item.name === 'reset-restores-uncertainty').expected;
  const offlineExpected = fixture.cases.find(item => item.name === 'offline-recovery').expected;
  let saved = null;
  const store = boundStore(fixture, {save: snapshot => { saved = snapshot; }});
  store.choose(fixture.album.library.albumId, chosenCase.input.releaseId);
  const offline = createEditionCorrection({saved});
  const recovered = offline.recoverOffline(fixture.album.library.albumId);
  assert.equal(recovered.selectedReleaseId, offlineExpected.selectedReleaseId);
  assert.equal(recovered.correctionActive, offlineExpected.correctionActive);
  const reset = store.reset(fixture.album.library.albumId);
  assert.equal(reset.selectedReleaseId, resetExpected.selectedReleaseId);
  assert.equal(reset.uncertain, resetExpected.uncertain);
  assert.equal(reset.attribution, resetExpected.attribution);
  assert.equal(reset.returnFocus, resetExpected.returnFocus);
  assert.deepEqual(reset.queue, fixture.album.queue);
  assert.equal(reset.plex.title, fixture.album.library.title);
});

test('listener overlay matches the context module', {skip: skipSources}, () => {
  assert.equal(readFileSync(listenerModule, 'utf8'), readFileSync(contextModule, 'utf8'));
  assert.equal(readFileSync(identityListener, 'utf8'), readFileSync(identityContext, 'utf8'));
  const notes = readFileSync(notesPath, 'utf8');
  const ui = readFileSync(editionUiPath, 'utf8');
  assert.match(notes, /EditionCorrection/);
  assert.match(ui, /Inspect editions/);
  assert.match(ui, /Reset edition/);
  assert.match(ui, /Local correction|attribution/);
  assert.match(ui, /Keyboard return/);
});

test('browser overlay exposes the same local correction contract', {skip: skipBrowser}, async () => {
  const browser = await import(pathToFileURL(browserPath).href);
  const fixture = loadFixture();
  const store = browser.createEditionCorrection();
  store.bind({
    library: fixture.album.library,
    candidates: fixture.album.candidates,
    queue: fixture.album.queue
  });
  const chosen = store.choose(fixture.album.library.albumId, 'rel-amber-ledger-press-a');
  assert.equal(chosen.selectedReleaseId, 'rel-amber-ledger-press-a');
  const panel = readFileSync(panelPath, 'utf8');
  assert.match(panel, /Inspect editions/);
  assert.match(panel, /Reset edition/);
  assert.match(panel, /next\?\.focus/);
  assert.match(panel, /Keyboard return/);
});
