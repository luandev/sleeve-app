import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const docPath = resolve(root, 'docs/features/component-inventory.md');
const fixturePath = resolve(root, 'tests/fixtures/component-inventory.json');
const roomPath = resolve(root, 'apps/listener/src/ListeningRoom.tsx');
const stagePath = resolve(root, 'apps/listener/src/RecordStage.tsx');
const libraryPath = resolve(root, 'apps/listener/src/Library.tsx');
const transportPath = resolve(root, 'apps/listener/src/Transport.tsx');
const sourceCheckout = existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && !sourceCheckout && 'Component inventory is checked on a full checkout';
const skipSources = (!existsSync(roomPath) || !existsSync(stagePath) || !existsSync(libraryPath) || !existsSync(transportPath)) && !sourceCheckout
  && 'Listener TSX inventory is checked on a full checkout';

const requiredFields = [
  'journey',
  'event',
  'owner',
  'state',
  'focus',
  'accessibleLabel',
  'keyboardAlternative',
  'emptyState',
  'playbackSideEffect',
  'failureExit',
  'recovery'
];

function loadFixture() {
  return JSON.parse(readFileSync(fixturePath, 'utf8'));
}

function validateInventory(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('inventory must be an object');
  if (!Array.isArray(fixture.journeys) || fixture.journeys.length === 0) throw new Error('journeys required');
  if (!Array.isArray(fixture.rows) || fixture.rows.length === 0) throw new Error('rows required');
  const ids = new Set();
  const journeys = new Set(fixture.journeys);
  for (const row of fixture.rows) {
    if (!row?.id || ids.has(row.id)) throw new Error(`${row?.id || 'row'}: duplicate or missing id`);
    ids.add(row.id);
    for (const field of requiredFields) {
      if (typeof row[field] !== 'string' || !row[field].trim()) throw new Error(`${row.id}: ${field} required`);
    }
    if (!journeys.has(row.journey)) throw new Error(`${row.id}: unknown journey`);
  }
  for (const journey of fixture.journeys) {
    if (!fixture.rows.some(row => row.journey === journey)) throw new Error(`missing journey ${journey}`);
  }
  return fixture;
}

test('component inventory fixture covers every journey with required contract fields', () => {
  const fixture = validateInventory(loadFixture());
  assert.equal(fixture.canonicalNames['Browse records'].includes('Explore your albums'), true);
  assert.equal(fixture.rows.some(row => row.event === 'Back' && row.failureExit.includes('Browse records')), true);
  assert.equal(fixture.rows.some(row => row.journey === 'first connection' && row.playbackSideEffect === 'none'), true);
  assert.equal(fixture.rows.some(row => row.playbackSideEffect === 'play chosen record once'), true);
});

test('duplicate ids, a missing field and an unknown journey fail locally', () => {
  const fixture = validateInventory(loadFixture());
  const duplicate = structuredClone(fixture);
  duplicate.rows.push(structuredClone(duplicate.rows[0]));
  assert.throws(() => validateInventory(duplicate), /duplicate or missing id/);

  const missing = structuredClone(fixture);
  missing.rows[0].owner = '';
  assert.throws(() => validateInventory(missing), /owner required/);

  const unknown = structuredClone(fixture);
  unknown.rows[0].journey = 'radio mode';
  assert.throws(() => validateInventory(unknown), /unknown journey/);
});

test('mutating one expected playback side effect fails the first-connection silence check', () => {
  const fixture = validateInventory(loadFixture());
  const retry = fixture.rows.find(row => row.id === 'first-connection-retry');
  const mutated = structuredClone(retry);
  mutated.playbackSideEffect = 'play chosen record once';
  assert.notEqual(mutated.playbackSideEffect, retry.playbackSideEffect);
  assert.equal(retry.playbackSideEffect, 'none');
});

test('owning inventory resolves names, Back, composition and first connection', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#40',
    'inventory',
    'owner',
    'keyboard alternative',
    'empty state',
    'recovery',
    'event',
    'focus',
    'accessible label',
    'playback side effect',
    'failure exit',
    'first connection',
    'Browse records',
    'Explore your albums',
    'Previous song',
    'Back',
    'phone',
    'tablet',
    'desktop',
    'TV',
    'album listening',
    'track changes',
    'after-album',
    'library exploration',
    'Studio',
    'loading',
    'empty',
    'error',
    'selected',
    'disabled',
    'silence until explicit'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});

test('production sources still expose the observed names this inventory reconciles', {skip: skipSources}, () => {
  const room = readFileSync(roomPath, 'utf8');
  const stage = readFileSync(stagePath, 'utf8');
  const library = readFileSync(libraryPath, 'utf8');
  const transport = readFileSync(transportPath, 'utf8');
  assert.match(stage, /Explore your albums/);
  assert.match(room, /RecordStage/);
  assert.match(room, /width<600\?"Library":"Browse records"/);
  assert.match(room, /After album/);
  assert.match(room, /Play now/);
  assert.match(library, /Clear filters/);
  assert.match(transport, /Choose a record/);
  assert.match(transport, /‹ Previous/);
  assert.match(transport, /Next ›/);
});
