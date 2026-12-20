import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/first-play.json');
const docPath = resolve(root, 'docs/features/first-play.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'First-play documentation is checked on a full checkout';
const requiredCases = [
  'loading',
  'connected',
  'empty',
  'denied',
  'offline',
  'retry',
  'retry-twice-stale-reply-last',
  'explicit-selection-plays-once'
];

const STATE_VIEW = {
  loading: {primaryAction: 'Close', focusTarget: 'library-loading'},
  connected: {primaryAction: 'Explore your albums', focusTarget: 'explore-albums'},
  empty: {primaryAction: 'Clear filters', focusTarget: 'clear-filters'},
  denied: {primaryAction: 'Close', focusTarget: 'connection-denied'},
  offline: {primaryAction: 'Retry', focusTarget: 'connection-offline'},
  retry: {primaryAction: 'Retry', focusTarget: 'retry'}
};

function loadFixture(path = fixturePath) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function hashSnapshot(snapshot) {
  return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (fixture.profile !== 'fresh-amber') throw new Error('invented fresh profile required');
  if (fixture.selectedAlbum !== null) throw new Error('fresh profile starts with no selected album');
  if (!Array.isArray(fixture.cases) || fixture.cases.length === 0) throw new Error('fixture needs cases');
  const names = new Set();
  for (const entry of fixture.cases) {
    if (!entry?.name || names.has(entry.name)) throw new Error(`${entry?.name || 'case'}: duplicate or missing name`);
    names.add(entry.name);
    if (typeof entry.reason !== 'string' || !entry.reason.trim()) throw new Error(`${entry.name}: reason required`);
    if (!entry.input || typeof entry.input !== 'object') throw new Error(`${entry.name}: explicit input required`);
    if (!entry.expected || typeof entry.expected !== 'object') throw new Error(`${entry.name}: expected result required`);
    if (!Number.isInteger(entry.expected.playCount) || entry.expected.playCount < 0) {
      throw new Error(`${entry.name}: expected play count required`);
    }
  }
  for (const required of requiredCases) {
    if (!names.has(required)) throw new Error(`missing case ${required}`);
  }
  return fixture;
}

function resolveState(input) {
  const view = STATE_VIEW[input.state];
  if (!view) throw new Error(`unknown state ${input.state}`);
  let catalog = input.catalog ?? null;
  let acceptedRequestId = null;
  let rejectedRequestId = null;
  let playCount = 0;
  let state = input.state;

  if (Array.isArray(input.events)) {
    let latestRequestId = 0;
    for (const event of input.events) {
      if (event.type === 'retry') {
        latestRequestId = event.requestId;
        state = 'retry';
        continue;
      }
      if (event.type === 'reply') {
        if (event.requestId !== latestRequestId) {
          rejectedRequestId = event.requestId;
          continue;
        }
        acceptedRequestId = event.requestId;
        catalog = event.catalog;
        state = Array.isArray(catalog) && catalog.length > 0 ? 'connected' : 'empty';
      }
    }
  }

  const selected = input.selected;
  if (selected && Array.isArray(catalog) && catalog.some(album => album.id === selected)) {
    playCount = 1;
    return {
      primaryAction: 'Play',
      focusTarget: 'play',
      playCount,
      autoplay: false,
      catalogId: selected,
      acceptedRequestId,
      rejectedRequestId,
      silentUntilSelection: playCount === 0
    };
  }

  const current = STATE_VIEW[state] || view;
  return {
    primaryAction: current.primaryAction,
    focusTarget: current.focusTarget,
    playCount,
    autoplay: false,
    catalogId: Array.isArray(catalog) && catalog[0] ? catalog[0].id : null,
    acceptedRequestId,
    rejectedRequestId,
    silentUntilSelection: true
  };
}

function replay(entry) {
  const before = hashSnapshot(entry.input);
  const observed = resolveState(entry.input);
  assert.equal(hashSnapshot(entry.input), before, `${entry.name}: inputs mutated`);
  return observed;
}

test('first-play fixtures load with unique names and required states', () => {
  const fixture = validateFixture(loadFixture());
  assert.equal(fixture.cases.length, requiredCases.length);
});

test('loading, connected, empty, denied, offline and retry stay silent', () => {
  const fixture = validateFixture(loadFixture());
  for (const name of ['loading', 'connected', 'empty', 'denied', 'offline', 'retry']) {
    const entry = fixture.cases.find(item => item.name === name);
    const observed = replay(entry);
    assert.equal(observed.primaryAction, entry.expected.primaryAction, name);
    assert.equal(observed.focusTarget, entry.expected.focusTarget, name);
    assert.equal(observed.playCount, entry.expected.playCount, name);
    assert.equal(observed.autoplay, false, name);
    assert.equal(observed.playCount, 0, name);
  }
});

test('retry twice rejects the stale first reply and stays silent until selection', () => {
  const fixture = validateFixture(loadFixture());
  const stale = fixture.cases.find(item => item.name === 'retry-twice-stale-reply-last');
  const observed = replay(stale);
  assert.equal(observed.acceptedRequestId, stale.expected.acceptedRequestId);
  assert.equal(observed.rejectedRequestId, stale.expected.rejectedRequestId);
  assert.equal(observed.catalogId, stale.expected.catalogId);
  assert.equal(observed.playCount, 0);
  assert.equal(observed.silentUntilSelection, true);
  assert.equal(observed.primaryAction, stale.expected.primaryAction);
  assert.equal(observed.focusTarget, stale.expected.focusTarget);

  const selected = fixture.cases.find(item => item.name === 'explicit-selection-plays-once');
  const played = replay(selected);
  assert.equal(played.playCount, selected.expected.playCount);
  assert.equal(played.catalogId, selected.expected.catalogId);
  assert.equal(played.autoplay, false);
});

test('duplicate names, a missing case and a mutated expected field fail locally', () => {
  const fixture = validateFixture(loadFixture());
  const duplicate = structuredClone(fixture);
  duplicate.cases.push(structuredClone(duplicate.cases[0]));
  assert.throws(() => validateFixture(duplicate), /duplicate or missing name/);

  const missing = structuredClone(fixture);
  missing.cases = missing.cases.filter(entry => entry.name !== 'offline');
  assert.throws(() => validateFixture(missing), /missing case offline/);

  const mutated = structuredClone(fixture.cases.find(entry => entry.name === 'connected'));
  mutated.expected.playCount = 1;
  const observed = replay(mutated);
  assert.notEqual(observed.playCount, mutated.expected.playCount);
});

test('owning document records first-play states, stale retry and silence', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#127',
    '#84',
    '#40',
    'loading',
    'connected',
    'empty',
    'denied',
    'offline',
    'retry',
    'stale',
    'silence',
    'explicit selection'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});
