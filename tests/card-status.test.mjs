import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {
  POLL_DELAYS_MS,
  cardsFromEvidence,
  createCardStatusStore,
  createStatusSession,
  defaultCards,
  projectStatus,
  statusCopy
} from '../context/card-status.mjs';
import {openEvidenceStore, subjectKey} from '../context/evidence-store.mjs';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/card-status.json');
const docPath = resolve(root, 'docs/features/card-status.md');
const listenerModule = resolve(root, 'apps/listener/src/card-status.mjs');
const contextModule = resolve(root, 'context/card-status.mjs');
const browserModule = resolve(root, 'public/card-status.js');
const notesPath = resolve(root, 'apps/listener/src/RecordNotes.tsx');
const uiPath = resolve(root, 'apps/listener/src/CardStatus.tsx');
const panelPath = resolve(root, 'public/record-panel.js');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Card-status documentation is checked on a full checkout';
const skipSources = (!existsSync(notesPath) || !existsSync(uiPath) || !existsSync(listenerModule))
  && reducedTree && 'Listener card-status sources are checked on a full checkout';
const skipBrowser = !existsSync(browserModule) && reducedTree && 'Browser card status is checked when the reference app is present';

function loadFixture() {
  return JSON.parse(readFileSync(fixturePath, 'utf8'));
}

test('owning document publishes availability, late replies and polling limits', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#74',
    '#92',
    '#8',
    '#72',
    'availability',
    'freshness',
    'A to B to A',
    'ETag',
    '304',
    'late',
    'denominator',
    'focus'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});

test('fixture copy stays truthful for ready counts, unknown totals and refresh', () => {
  const fixture = loadFixture();
  for (const entry of fixture.cases) {
    const snapshot = projectStatus({
      albumId: 'amber-ledger',
      revision: 1,
      eligible: entry.input.eligible,
      previousContent: entry.input.previousContent,
      cards: entry.input.cards
    });
    assert.equal(snapshot.visible, entry.expected.visible, entry.name);
    assert.equal(snapshot.spoken, entry.expected.spoken, entry.name);
    assert.equal(snapshot.ready, entry.expected.ready, entry.name);
    assert.equal(snapshot.percent, null, entry.name);
  }
});

test('availability stays separate from work, and restricted stays distinct from missing', () => {
  const snapshot = projectStatus({
    albumId: 'amber-ledger',
    cards: {
      ...defaultCards({artworkReady: true, providersDisabled: false}),
      artwork: {availability: 'restricted', work: 'idle', content: 'Local cover'},
      info: {availability: 'partial', work: 'refreshing', content: 'Label and year'}
    },
    previousContent: 'Label and year'
  });
  assert.equal(snapshot.cards.artwork.availability, 'restricted');
  assert.equal(snapshot.cards.info.availability, 'partial');
  assert.equal(snapshot.cards.info.work, 'refreshing');
  assert.match(snapshot.visible, /Artwork restricted/);
  assert.match(snapshot.visible, /Label and year/);
  assert.equal(snapshot.album.local, true);
});

test('partial refresh, provider failure and A to B to A keep permitted data and drop late replies', () => {
  const store = createCardStatusStore();
  store.put({
    albumId: 'album-a',
    revision: 2,
    previousContent: 'Last permitted credits',
    cards: {
      ...defaultCards({artworkReady: true, providersDisabled: false}),
      info: {availability: 'ready', work: 'idle', content: 'Last permitted credits'}
    }
  });
  const refreshing = store.apply('album-a', {
    revision: 3,
    previousContent: 'Last permitted credits',
    cards: {info: {availability: 'partial', work: 'refreshing', content: 'Last permitted credits'}}
  });
  assert.equal(refreshing.accepted, true);
  assert.match(refreshing.snapshot.visible, /Last permitted credits/);

  const failed = store.apply('album-a', {
    revision: 4,
    previousContent: 'Last permitted credits',
    cards: {info: {availability: 'partial', work: 'failed', failureCode: 'offline', content: 'Last permitted credits'}}
  });
  assert.match(failed.snapshot.visible, /Offline/);
  assert.match(failed.snapshot.visible, /Last permitted credits/);

  const stale = store.apply('album-a', {revision: 3, cards: {info: {availability: 'ready', work: 'idle'}}});
  assert.equal(stale.accepted, false);
  assert.equal(stale.reason, 'stale-revision');
  assert.equal(store.get('album-a').revision, 4);

  const session = createStatusSession();
  const first = session.select('album-a');
  session.accept({...store.get('album-a'), generation: first.generation});
  session.select('album-b');
  const back = session.select('album-a');
  const late = session.accept({
    ...store.get('album-a'),
    generation: first.generation,
    visible: '5 of 5 ready',
    spoken: '5 of 5 ready'
  });
  assert.equal(late.accepted, false);
  assert.equal(late.reason, 'stale-generation');
  const current = session.accept({...store.get('album-a'), generation: back.generation});
  assert.equal(current.accepted, true);
  assert.equal(current.mediaRestart, false);
  assert.equal(current.focusSteal, false);
});

test('polling uses ETag delays, stops on terminal state, and announces once', () => {
  const session = createStatusSession();
  const selected = session.select('album-a');
  const snapshot = projectStatus({
    albumId: 'album-a',
    cards: defaultCards({artworkReady: true, providersDisabled: true})
  });
  const first = session.accept({...snapshot, generation: selected.generation});
  assert.equal(first.announce, true);
  const second = session.accept({...snapshot, generation: selected.generation});
  assert.equal(second.announce, false);
  assert.equal(session.nextPollMs(), null);
  assert.deepEqual(POLL_DELAYS_MS, [3000, 10000, 30000]);

  const busy = createStatusSession();
  const busySelect = busy.select('album-a');
  const refreshing = projectStatus({
    albumId: 'album-a',
    cards: {
      ...defaultCards({providersDisabled: false}),
      info: {availability: 'partial', work: 'refreshing'}
    }
  });
  busy.accept({...refreshing, generation: busySelect.generation});
  assert.equal(busy.nextPollMs(), 3000);
  assert.equal(busy.nextPollMs(), 10000);
  assert.equal(busy.nextPollMs(), 30000);
  busy.setVisible(false);
  assert.equal(busy.nextPollMs(), null);
  busy.setVisible(true);
  busy.dispose();
  assert.equal(busy.accept({...refreshing, generation: busySelect.generation}).accepted, false);
});

test('wrong version, disabled providers and zero eligible jobs stay explicit', () => {
  assert.throws(() => projectStatus({albumId: 'album-a', schemaVersion: 2}), /wrong version/);
  const disabled = projectStatus({
    albumId: 'album-a',
    cards: defaultCards({providersDisabled: true})
  });
  assert.equal(disabled.cards.info.work, 'disabled');
  assert.equal(disabled.cards.info.availability, 'missing');
  const idle = statusCopy(projectStatus({
    albumId: 'album-a',
    eligible: 5,
    cards: {
      artwork: {availability: 'ready', work: 'idle'},
      info: {availability: 'ready', work: 'idle'},
      lyrics: {availability: 'ready', work: 'idle'},
      files: {availability: 'ready', work: 'idle'},
      summary: {availability: 'ready', work: 'idle'}
    }
  }));
  assert.equal(idle.visible, '5 of 5 ready');
  const unknown = statusCopy(projectStatus({
    albumId: 'album-a',
    eligible: null,
    cards: defaultCards({artworkReady: true})
  }));
  assert.match(unknown.visible, /Total unknown/);
  assert.doesNotMatch(unknown.visible, / of /);
});

test('unconfirmed identity withholds timed lyrics and keeps the library album id', () => {
  const snapshot = projectStatus({
    albumId: '95',
    identity: {decision: 'abstain', mappingRevision: 2},
    cards: {
      ...defaultCards({artworkReady: true, providersDisabled: false}),
      lyrics: {availability: 'ready', work: 'idle', content: 'Timed verse'}
    }
  });
  assert.equal(snapshot.identity.libraryAlbumId, '95');
  assert.equal(snapshot.identity.decision, 'abstain');
  assert.deepEqual(snapshot.identity.withheldLinks, ['release-photos', 'timed-lyrics', 'edition-credits']);
  assert.equal(snapshot.cards.lyrics.availability, 'needs-review');
  assert.equal(snapshot.cards.lyrics.content, null);
  const confirmed = projectStatus({
    albumId: '95',
    identity: {decision: 'confirm', mappingRevision: 3},
    cards: {
      ...defaultCards({artworkReady: true, providersDisabled: false}),
      lyrics: {availability: 'ready', work: 'idle', content: 'Timed verse'}
    }
  });
  assert.equal(confirmed.cards.lyrics.content, 'Timed verse');
  assert.deepEqual(confirmed.identity.withheldLinks, []);
});

test('stored evidence fills a card and a later 304 keeps the current line', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sleeve-card-status-'));
  const file = join(dir, 'evidence.sqlite');
  const store = openEvidenceStore(file, {now: () => 10});
  try {
    const row = {
      libraryNamespace: 'local-library',
      subjectKind: 'album',
      subjectId: '95',
      editionOrRecording: 'pressing-original',
      provider: 'local',
      locale: 'en',
      schemaRevision: 1,
      fieldScope: 'credits',
      source: 'invented-notes',
      rights: 'permitted',
      identity: 'pressing-original',
      payload: {identity: 'pressing-original', content: 'Label and year', ready: true},
      revision: 2,
      retrievedAt: 10
    };
    store.lease(subjectKey(row), 'worker-a', 2);
    assert.equal(store.commitEvidence({...row, worker: 'worker-a', jobKey: subjectKey(row)}).committed, true);
    const listed = store.listBySubjectId('95');
    assert.equal(listed.length, 1);
    const projected = cardsFromEvidence(listed, {providersDisabled: false, now: () => 10});
    assert.equal(projected.cards.info.availability, 'ready');
    assert.equal(projected.cards.info.content, 'Label and year');
    const status = createCardStatusStore({now: () => 10});
    const snapshot = status.get('95', null, {providersDisabled: false, evidenceRows: listed});
    assert.equal(snapshot.revision, 2);
    assert.equal(snapshot.cards.info.content, 'Label and year');
    const session = createStatusSession();
    const selected = session.select('95');
    const first = session.accept({...snapshot, generation: selected.generation});
    assert.equal(first.announce, true);
    const cached = session.acceptNotModified();
    assert.equal(cached.accepted, true);
    assert.equal(cached.announce, false);
    assert.equal(cached.mediaRestart, false);
    assert.equal(cached.focusSteal, false);
  } finally {
    store.close();
    rmSync(dir, {recursive: true, force: true});
  }
});

test('listener card-status module matches the context copy', {skip: skipSources}, () => {
  assert.equal(readFileSync(listenerModule, 'utf8'), readFileSync(contextModule, 'utf8'));
  const notes = readFileSync(notesPath, 'utf8');
  const ui = readFileSync(uiPath, 'utf8');
  assert.match(notes, /CardStatus/);
  assert.match(ui, /card-status/);
  assert.match(ui, /If-None-Match/);
  assert.match(ui, /accessibilityLiveRegion/);
});

test('browser card-status module matches the context copy', {skip: skipBrowser}, () => {
  assert.equal(readFileSync(browserModule, 'utf8'), readFileSync(contextModule, 'utf8'));
  if (existsSync(panelPath)) {
    const panel = readFileSync(panelPath, 'utf8');
    assert.match(panel, /card-status/);
    assert.match(panel, /If-None-Match/);
  }
});
