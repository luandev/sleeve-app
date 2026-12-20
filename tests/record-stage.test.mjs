import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {
  assertSingleOwner,
  createRecordSession,
  presentRows,
  queueIdentity
} from '../context/record-stage.mjs';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/record-stage.json');
const docPath = resolve(root, 'docs/features/record-stage.md');
const roomPath = resolve(root, 'apps/listener/src/ListeningRoom.tsx');
const stagePath = resolve(root, 'apps/listener/src/RecordStage.tsx');
const rowPath = resolve(root, 'apps/listener/src/TrackRow.tsx');
const listenerModule = resolve(root, 'apps/listener/src/record-stage.mjs');
const contextModule = resolve(root, 'context/record-stage.mjs');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Record-stage documentation is checked on a full checkout';
const skipSources = (!existsSync(roomPath) || !existsSync(stagePath) || !existsSync(rowPath) || !existsSync(listenerModule))
  && reducedTree && 'Listener RecordStage sources are checked on a full checkout';

function loadFixture() {
  return JSON.parse(readFileSync(fixturePath, 'utf8'));
}

test('duplicate titles on two discs keep distinct queue identities', () => {
  const fixture = loadFixture();
  const rows = presentRows(fixture.entries);
  assert.equal(rows[0].title, rows[1].title);
  assert.notEqual(rows[0].identity, rows[1].identity);
  assert.notEqual(rows[0].playLabel, rows[1].playLabel);
  assert.equal(queueIdentity(fixture.entries[1]), '1:t-amber-2:2');
});

test('inspecting a row does not play it and explicit Play dispatches once', () => {
  const fixture = loadFixture();
  const session = createRecordSession();
  const inspected = session.inspect(queueIdentity(fixture.entries[1]));
  assert.deepEqual(inspected.playCalls, fixture.cases[0].expected.playCalls);
  assert.equal(inspected.inspected, fixture.cases[0].expected.inspected);
  assert.equal(inspected.current, fixture.cases[0].expected.current);
  const played = session.play(queueIdentity(fixture.entries[1]));
  assert.equal(played.accepted, true);
  assert.deepEqual(played.playCalls, fixture.cases[1].expected.playCalls);
  assert.equal(played.current, fixture.cases[1].expected.current);
  assert.equal(played.playCalls.length, 1);
});

test('stale callbacks and duplicate media owners are rejected', () => {
  const fixture = loadFixture();
  const session = createRecordSession();
  const seen = session.generation();
  session.replaceQueue();
  const stale = session.play(queueIdentity(fixture.entries[0]), seen);
  assert.equal(stale.accepted, fixture.cases[2].expected.accepted);
  assert.equal(stale.reason, fixture.cases[2].expected.reason);
  assert.deepEqual(stale.playCalls, fixture.cases[2].expected.playCalls);
  assert.throws(() => assertSingleOwner(['root', 'row']), /duplicate media owners/);
  assert.equal(assertSingleOwner(['root']), 'root');
});

test('a mutated expected play identity fails locally', () => {
  const fixture = loadFixture();
  const session = createRecordSession();
  session.inspect(queueIdentity(fixture.entries[1]));
  const played = session.play(queueIdentity(fixture.entries[1]));
  assert.equal(played.current, fixture.cases[1].expected.current);
  const mutated = structuredClone(fixture.cases[1].expected);
  mutated.current = '0:t-amber-1:1';
  assert.notEqual(played.current, mutated.current);
});

test('listener record-stage module matches the shared verify copy', {skip: skipSources}, () => {
  assert.equal(readFileSync(listenerModule, 'utf8'), readFileSync(contextModule, 'utf8'));
});

test('extracted sources keep playback on the root and inspection off Play', {skip: skipSources}, () => {
  const room = readFileSync(roomPath, 'utf8');
  const stage = readFileSync(stagePath, 'utf8');
  const row = readFileSync(rowPath, 'utf8');
  assert.match(room, /RecordStage/);
  assert.match(room, /TrackRow/);
  assert.match(room, /p\.select\(entry\.queueIndex\)/);
  assert.match(room, /setInspected/);
  assert.match(room, /queueStampRef/);
  assert.doesNotMatch(room, /setInspectedIdentity\(""\)/);
  assert.doesNotMatch(stage, /usePlayer|Player/);
  assert.doesNotMatch(row, /usePlayer|Player/);
  assert.match(row, /Inspect /);
  assert.match(row, /Play /);
  assert.match(row, /discLabel/);
  assert.match(row, /onInspect/);
  assert.match(row, /onPlay/);
  assert.match(stage, /Explore your albums/);
  assert.match(stage, /Cover unavailable/);
  assert.match(stage, /Inspecting /);
  assert.doesNotMatch(stage, /inspectedTitle !== track\.title/);
  assert.match(stage, /RecordNotes/);
});

test('inspect keeps generation and render counts stay comparable', () => {
  const fixture = loadFixture();
  const session = createRecordSession();
  const before = session.snapshot();
  const inspected = session.inspect(queueIdentity(fixture.entries[1]));
  assert.equal(inspected.generation, before.generation);
  assert.equal(inspected.playCalls.length, 0);
  assert.ok(inspected.renderCount > before.renderCount);
  const played = session.play(queueIdentity(fixture.entries[1]));
  assert.equal(played.generation, before.generation);
  assert.equal(played.playCalls.length, 1);
});

test('owning document records extraction, inspect silence and stale rejection', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#82',
    '#40',
    '#62',
    '#14',
    'inspecting a row does not play',
    'queue identity',
    'stale row callback',
    'duplicate media owners',
    'root player still owns playback'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});
