import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const docPath = resolve(root, 'docs/features/album-card-states.md');
const roomPath = resolve(root, 'apps/listener/src/ListeningRoom.tsx');
const stagePath = resolve(root, 'apps/listener/src/RecordStage.tsx');
const notesPath = resolve(root, 'apps/listener/src/RecordNotes.tsx');
const transportPath = resolve(root, 'apps/listener/src/Transport.tsx');
const sourceCheckout = existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && !sourceCheckout && 'Album card-state map is checked on a full checkout';
const skipSources = (!existsSync(roomPath) || !existsSync(stagePath) || !existsSync(notesPath) || !existsSync(transportPath)) && !sourceCheckout
  && 'Listener TSX inventory is checked on a full checkout';

function loadDoc() {
  return readFileSync(docPath, 'utf8');
}

test('album card states name all six destinations and required journeys', {skip: skipDoc}, () => {
  const doc = loadDoc();
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    'Album',
    'Artwork',
    'Info',
    'Lyrics',
    'Files',
    'Summary',
    'pinned missing lyric',
    'late response',
    'album change',
    'one-handed next',
    'named picker',
    'pin',
    'unpin',
    'explicit resume',
    'gallery zoom',
    'queued',
    'partial',
    'ready',
    'restricted',
    'stale',
    'retrying',
    'reduced motion',
    'keyboard-only gallery exit',
    'nested swipe',
    'controlling gesture',
    'focus destination'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});

test('playback stays distinct from card navigation, and a pinned gap keeps its heading', {skip: skipDoc}, () => {
  const doc = loadDoc();
  assert.match(doc, /Previous song/);
  assert.match(doc, /Previous card/);
  assert.match(doc, /Previous image/);
  assert.match(doc, /pinned unavailable destination retains its heading/i);
  assert.match(doc, /observed/i);
  assert.match(doc, /proposed/i);
});

test('production listening sources stay the inventory inputs', {skip: skipSources}, () => {
  const room = readFileSync(roomPath, 'utf8');
  const stage = readFileSync(stagePath, 'utf8');
  const notes = readFileSync(notesPath, 'utf8');
  const transport = readFileSync(transportPath, 'utf8');
  assert.match(room, /RecordStage/);
  assert.match(stage, /Open sleeve|RecordNotes/);
  assert.match(notes, /Open sleeve/);
  assert.match(notes, /Close sleeve/);
  assert.match(transport, /‹ Previous/);
  assert.match(transport, /Next ›/);
  assert.match(transport, /▶ Play/);
});
