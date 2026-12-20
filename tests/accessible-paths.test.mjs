import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/accessible-paths.json');
const docPath = resolve(root, 'docs/features/accessible-paths.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Accessible-path documentation is checked on a full checkout';
const requiredCases = [
  'keyboard-browse-normal-text',
  'keyboard-browse-enlarged-text',
  'pin-card-records-focus-and-spoken-update',
  'pin-card-enlarged-text',
  'seek-records-focus-without-play',
  'seek-enlarged-text',
  'close-panel-returns-focus',
  'close-panel-enlarged-text',
  'removed-opener-focuses-header-library',
  'removed-opener-enlarged-text',
  'delayed-loading-no-unintended-playback',
  'delayed-loading-enlarged-text',
  'loading-tick-does-not-repeat-announcement',
  'loading-tick-enlarged-text'
];
const sizedActions = ['browse', 'pin', 'seek', 'close-panel', 'delayed-loading'];

function loadFixture() {
  return JSON.parse(readFileSync(fixturePath, 'utf8'));
}

function hashSnapshot(snapshot) {
  return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
}

function requireText(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} required`);
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (!Array.isArray(fixture.textSizes) || fixture.textSizes.join() !== 'normal,enlarged') {
    throw new Error('normal and enlarged text sizes required');
  }
  if (fixture.screenReader !== 'pending') throw new Error('screen-reader results pending until observed');
  if (!Array.isArray(fixture.cases) || fixture.cases.length === 0) throw new Error('cases required');
  const names = new Set();
  for (const entry of fixture.cases) {
    if (!entry?.name || names.has(entry.name)) throw new Error('duplicate or missing case name');
    names.add(entry.name);
    requireText(entry.reason, `${entry.name}: reason`);
    requireText(entry.textSize, `${entry.name}: text size`);
    if (!fixture.textSizes.includes(entry.textSize)) throw new Error(`${entry.name}: unknown text size`);
    if (!Array.isArray(entry.steps) || entry.steps.length === 0) throw new Error(`${entry.name}: steps required`);
    for (const step of entry.steps) {
      requireText(step.action, `${entry.name}: action`);
      requireText(step.role, `${entry.name}: role`);
      requireText(step.name, `${entry.name}: name`);
      requireText(step.focus, `${entry.name}: focus`);
      requireText(step.spokenUpdate, `${entry.name}: spoken update`);
      requireText(step.exit, `${entry.name}: exit`);
    }
    if (!entry.expected || typeof entry.expected !== 'object') throw new Error(`${entry.name}: expected result required`);
  }
  for (const required of requiredCases) {
    if (!names.has(required)) throw new Error(`missing ${required}`);
  }
  for (const action of sizedActions) {
    for (const textSize of fixture.textSizes) {
      const found = fixture.cases.some(entry => entry.textSize === textSize && entry.steps.some(step => step.action === action));
      if (!found) throw new Error(`missing ${action} at ${textSize} text`);
    }
  }
  return fixture;
}

function replay(fixture, entry) {
  const inputHash = hashSnapshot(entry.steps);
  const last = entry.steps[entry.steps.length - 1];
  let focus = last.focus;
  let exit = last.exit;
  if (last.action === 'close-panel' && last.openerPresent === false) {
    focus = 'header-library';
    exit = 'header-library';
  }
  const playRequests = entry.steps.reduce((sum, step) => sum + (step.playRequests || 0), 0);
  const announcements = entry.steps.filter(step => step.announcePerTick === true).length;
  if (hashSnapshot(entry.steps) !== inputHash) throw new Error(`${entry.name}: invented inputs changed`);
  return {
    focus,
    spokenUpdate: last.spokenUpdate,
    exit,
    playRequests,
    focusTrap: false,
    repeatedAnnouncement: announcements > 0,
    screenReader: fixture.screenReader
  };
}

test('accessible path fixtures record normal and enlarged text with pending screen-reader results', () => {
  const fixture = validateFixture(loadFixture());
  assert.deepEqual(fixture.textSizes, ['normal', 'enlarged']);
  assert.equal(fixture.screenReader, 'pending');
});

test('browse, pin, seek, close, removed opener and delayed loading match the fixture', () => {
  const fixture = validateFixture(loadFixture());
  const before = hashSnapshot(fixture);
  for (const entry of fixture.cases) {
    const result = replay(fixture, entry);
    assert.equal(result.focus, entry.expected.focus, entry.name);
    assert.equal(result.spokenUpdate, entry.expected.spokenUpdate, entry.name);
    assert.equal(result.exit, entry.expected.exit, entry.name);
    assert.equal(result.playRequests, entry.expected.playRequests, entry.name);
    assert.equal(result.focusTrap, entry.expected.focusTrap, entry.name);
    assert.equal(result.repeatedAnnouncement, entry.expected.repeatedAnnouncement, entry.name);
    assert.equal(result.screenReader, entry.expected.screenReader, entry.name);
    assert.equal(result.playRequests, 0, `${entry.name}: unintended playback`);
  }
  assert.equal(hashSnapshot(fixture), before);
});

test('a missing case and a mutated expected focus fail locally', () => {
  const fixture = validateFixture(loadFixture());
  const missing = structuredClone(fixture);
  missing.cases = missing.cases.filter(entry => entry.name !== 'removed-opener-focuses-header-library');
  assert.throws(() => validateFixture(missing), /missing removed-opener-focuses-header-library/);

  const removed = fixture.cases.find(entry => entry.name === 'removed-opener-focuses-header-library');
  const result = replay(fixture, removed);
  assert.equal(result.focus, removed.expected.focus);
  const mutated = structuredClone(removed);
  mutated.expected.focus = 'library-opener';
  assert.notEqual(result.focus, mutated.expected.focus);
});

test('owning document records role, name, focus, spoken update, pending screen reader and no playback', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#137',
    '#140',
    '#84',
    '#85',
    '#86',
    '#87',
    'role',
    'name',
    'focus',
    'spoken update',
    'exit',
    'normal',
    'enlarged',
    'removed opener',
    'delayed loading',
    'focus trap',
    'repeated announcement',
    'unintended playback',
    'pending until observed'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});
