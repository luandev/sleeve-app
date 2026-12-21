import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const docPath = resolve(root, 'docs/features/listening-return-paths.md');
const roomPath = resolve(root, 'apps/listener/src/ListeningRoom.tsx');
const stagePath = resolve(root, 'apps/listener/src/RecordStage.tsx');
const transportPath = resolve(root, 'apps/listener/src/Transport.tsx');
const sourceCheckout = existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && !sourceCheckout && 'Listening return-path map is checked on a full checkout';
const skipSources = (!existsSync(roomPath) || !existsSync(stagePath) || !existsSync(transportPath)) && !sourceCheckout
  && 'Listener TSX inventory is checked on a full checkout';

function loadDoc() {
  return readFileSync(docPath, 'utf8');
}

test('listening return paths document phone and wide journeys with required states', {skip: skipDoc}, () => {
  const doc = loadDoc();
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    'no selection',
    'connection pending',
    'empty library',
    'failed connection',
    'active playback',
    'prior session',
    'compact',
    'wide',
    'immersive',
    'restored focus',
    'missing row',
    'large text',
    'landscape',
    'keyboard',
    'remote',
    'No records match these filters. Try clearing one.',
    'reopening the library does not by itself retry'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});

test('focus and navigation do not start playback, and a missing opener falls back to Library', {skip: skipDoc}, () => {
  const doc = loadDoc();
  assert.match(doc, /Focus and navigation do not start playback/);
  assert.match(doc, /fallback.*Library|Library.*fallback/i);
  assert.match(doc, /observed/i);
  assert.match(doc, /proposed/i);
});

test('production listening sources stay the inventory inputs', {skip: skipSources}, () => {
  const room = readFileSync(roomPath, 'utf8');
  const stage = readFileSync(stagePath, 'utf8');
  const transport = readFileSync(transportPath, 'utf8');
  assert.match(stage, /Explore your albums/);
  assert.match(room, /RecordStage/);
  assert.match(room, /ImmersiveExit/);
  assert.match(readFileSync(resolve(root, "apps/listener/src/ImmersiveMode.tsx"), "utf8"), /Exit immersive mode/);
  assert.match(room, /width<600\?"Library":"Browse records"/);
  assert.match(room, /width >= 650/);
  assert.match(room, /width >= 1000/);
  assert.match(transport, /Choose a record/);
  assert.match(transport, /▶ Play/);
  assert.match(transport, /width >= 850/);
});
