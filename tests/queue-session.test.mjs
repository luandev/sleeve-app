import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const root = resolve(import.meta.dirname, '..');
const publicPath = resolve(root, 'public/queue-session.js');
const modulePath = resolve(root, 'apps/listener/src/queue-session.mjs');
const playerPath = resolve(root, 'apps/listener/src/Player.tsx');
const transportPath = resolve(root, 'apps/listener/src/Transport.tsx');
const appPath = resolve(root, 'public/app.js');
const htmlPath = resolve(root, 'public/index.html');
const docPath = resolve(root, 'docs/features/queue-cancellation.md');
const fixturePath = resolve(root, 'tests/fixtures/queue-generations.json');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipListener = !existsSync(modulePath) && reducedTree && 'Listener queue session is checked when listener sources are present';
const skipPlayer = !existsSync(playerPath) && reducedTree && 'Expo player sources are checked when listener TSX is present';
const skipDoc = !existsSync(docPath) && reducedTree && 'Queue cancellation documentation is checked on a full checkout';

const album = (id, tracks) => tracks.map((title, index) => ({
  album: {id, title: id, artist: 'Synthetic', genres: []},
  track: {id: id + '-' + index, title, duration: 30, index: index + 1}
}));

async function loadSession(path = publicPath) {
  return import(pathToFileURL(path).href);
}

test('owning document records the state table and stale-drop path', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    'idle',
    'preparing',
    'playing',
    'paused',
    'seeking',
    'overlap',
    'retry',
    'stopped',
    'one successor',
    '#7'
  ]) {
    assert.ok(doc.includes(required), `missing ${required}`);
  }
});

test('slow A after B and Stop cannot change the queue or resume playback', async () => {
  const {createQueueSession} = await loadSession();
  const session = createQueueSession();
  const tokenA = session.select('A');
  const tokenB = session.select('B');
  session.stop();
  assert.equal(session.commit(tokenA, album('A', ['Signal Garden'])), false);
  assert.equal(session.commit(tokenB, album('B', ['Paper Satellites'])), false);
  assert.equal(session.ended(tokenA, 1), false);
  const snap = session.snapshot();
  assert.equal(snap.state, 'stopped');
  assert.equal(snap.playIntent, false);
  assert.deepEqual(snap.entries, []);
  assert.equal(snap.owner, null);
  assert.equal(snap.successor, null);
});

test('replacement without Stop retains only B and ignores a late ended event from A', async () => {
  const {createQueueSession} = await loadSession();
  const session = createQueueSession();
  const tokenA = session.select('A');
  assert.equal(session.commit(tokenA, album('A', ['Signal Garden', 'Paper Satellites'])), true);
  const tokenB = session.select('B');
  assert.equal(session.commit(tokenA, album('A', ['Late A'])), false);
  assert.equal(session.commit(tokenB, album('B', ['Low Orbit'])), true);
  assert.equal(session.ended(tokenA, 1), false);
  const snap = session.snapshot();
  assert.equal(snap.owner, 'B');
  assert.equal(snap.entries.length, 1);
  assert.equal(snap.entries[0].album.id, 'B');
  assert.equal(snap.state, 'playing');
});

test('cancelling a planned successor drops its in-flight append and keeps one owner', async () => {
  const {createQueueSession} = await loadSession();
  const session = createQueueSession();
  const tokenA = session.select('A');
  session.commit(tokenA, album('A', ['Signal Garden']));
  const appendToken = session.append('B');
  session.cancelSuccessor();
  assert.equal(session.commit(appendToken, album('B', ['Paper Satellites']), {append: true}), false);
  const snap = session.snapshot();
  assert.equal(snap.owner, 'A');
  assert.equal(snap.successor, null);
  assert.equal(snap.albumCount, 1);
});

test('queue stays bounded to the current album and one successor', async () => {
  const {boundEntries, QUEUE_ALBUM_LIMIT} = await loadSession();
  const entries = [
    ...album('A', ['One']),
    ...album('B', ['Two']),
    ...album('C', ['Three'])
  ];
  const kept = boundEntries(entries, 0, QUEUE_ALBUM_LIMIT);
  assert.deepEqual([...new Set(kept.map(entry => entry.album.id))], ['A', 'B']);
});

test('pause or Stop during preparation keeps the later completion from resuming', async () => {
  const {createQueueSession} = await loadSession();
  const paused = createQueueSession();
  const pauseToken = paused.select('A');
  paused.pause();
  assert.equal(paused.commit(pauseToken, album('A', ['Signal Garden'])), true);
  assert.equal(paused.snapshot().state, 'paused');
  assert.equal(paused.snapshot().playIntent, false);
  const stopped = createQueueSession();
  const stopToken = stopped.select('A');
  stopped.stop();
  assert.equal(stopped.commit(stopToken, album('A', ['Signal Garden'])), false);
  assert.equal(stopped.snapshot().state, 'stopped');
});

test('rapid album changes keep only the latest selection', async () => {
  const {createQueueSession} = await loadSession();
  const session = createQueueSession();
  const tokenA = session.select('A');
  const tokenB = session.select('B');
  const tokenC = session.select('C');
  assert.equal(session.commit(tokenA, album('A', ['One'])), false);
  assert.equal(session.commit(tokenB, album('B', ['Two'])), false);
  assert.equal(session.commit(tokenC, album('C', ['Three'])), true);
  assert.equal(session.snapshot().owner, 'C');
});

test('seek during overlap leaves the session seeking until play intent is restored', async () => {
  const {createQueueSession} = await loadSession();
  const session = createQueueSession();
  const token = session.select('A');
  session.commit(token, album('A', ['One', 'Two']));
  session.overlap();
  assert.equal(session.snapshot().state, 'overlap');
  session.seek();
  assert.equal(session.snapshot().state, 'seeking');
  session.play();
  assert.equal(session.snapshot().state, 'playing');
});

test('fixture generations match production acceptance for Stop and retain-B', async () => {
  const {createQueueSession} = await loadSession();
  const fixture = JSON.parse(readFileSync(fixturePath, 'utf8'));
  for (const entry of fixture.cases) {
    const session = createQueueSession();
    const tokens = new Map();
    for (const event of entry.events) {
      if (event.type === 'select') tokens.set(event.id, session.select(event.id));
      if (event.type === 'stop') session.stop();
      if (event.type === 'loaded') {
        session.commit(tokens.get(event.id) ?? event.generation, album(event.id, [event.id]));
      }
      if (event.type === 'ended') session.ended(tokens.get(event.id) ?? event.generation, 1);
    }
    const snap = session.snapshot();
    if (entry.expected.active == null) {
      assert.equal(snap.owner, null, entry.name);
      assert.deepEqual(snap.entries, [], entry.name);
      assert.equal(snap.playIntent, false, entry.name);
    } else {
      assert.equal(snap.owner, entry.expected.active, entry.name);
    }
  }
});

test('listener session matches the browser reference session', {skip: skipListener}, async () => {
  const browser = await loadSession(publicPath);
  const listener = await loadSession(modulePath);
  assert.deepEqual(listener.QUEUE_STATES, browser.QUEUE_STATES);
  assert.equal(listener.QUEUE_ALBUM_LIMIT, browser.QUEUE_ALBUM_LIMIT);
  const left = listener.createQueueSession();
  const right = browser.createQueueSession();
  const token = left.select('A');
  right.select('A');
  left.stop();
  right.stop();
  assert.equal(left.commit(token, album('A', ['One'])), false);
  assert.equal(right.commit(token, album('A', ['One'])), false);
  assert.deepEqual(left.snapshot(), right.snapshot());
});

test('both adapters take generation before applying a delayed load', {skip: skipPlayer}, () => {
  const player = readFileSync(playerPath, 'utf8');
  const transport = readFileSync(transportPath, 'utf8');
  const app = readFileSync(appPath, 'utf8');
  const html = readFileSync(htmlPath, 'utf8');
  assert.match(player, /createQueueSession/);
  assert.match(player, /session\.accept\(request\)/);
  assert.match(player, /session\.cancelSuccessor\(\)/);
  assert.match(player, /queue\.current\.stop\(\)/);
  assert.match(transport, /p\.stop\(\)/);
  assert.match(app, /const token=queueSession\.select\(a\.id\);loadVersion=token;/);
  assert.match(app, /if\(!queueSession\.accept\(token\)\)return;/);
  assert.match(app, /queueSession\.stop\(\)/);
  assert.match(html, /id="stop"/);
});

test('browser reference takes generation before the album fetch', () => {
  const app = readFileSync(appPath, 'utf8');
  const html = readFileSync(htmlPath, 'utf8');
  const load = app.slice(app.indexOf('async function loadRecord'));
  const selectAt = load.indexOf('queueSession.select(a.id)');
  const fetchAt = load.indexOf('await Promise.all');
  assert.ok(selectAt >= 0 && fetchAt > selectAt, 'loadRecord must select before fetching');
  assert.match(app, /queueSession\.stop\(\)/);
  assert.match(html, /id="stop"/);
});
