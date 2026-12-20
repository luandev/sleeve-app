import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const fixturePath = resolve(import.meta.dirname, 'fixtures/card-status.json');
const allowedUnits = new Set(['cards']);
const allowedAvailability = new Set(['ready', 'partial', 'missing', 'restricted', 'needs-review']);
const allowedWork = new Set(['idle', 'queued', 'fetching', 'refreshing', 'retry_wait', 'failed', 'disabled']);
const requiredCases = [
  'idle',
  'queued',
  'fresh',
  'partial-refreshing',
  'restricted',
  'offline',
  'unknown-total',
  'retry',
  'three-ready-of-five',
  'stale-refresh'
];

function loadFixture(path = fixturePath) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function caseLabel(entry, index) {
  return entry?.name || `case[${index}]`;
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (!allowedUnits.has(fixture.unit)) throw new Error(`invalid units: ${fixture.unit}`);
  if (!Array.isArray(fixture.eligibleCards) || fixture.eligibleCards.length !== 5) {
    throw new Error('five eligible cards required');
  }
  if (fixture.eligibleCards.includes('album')) throw new Error('album stays outside the eligible count');
  if (!Array.isArray(fixture.cases) || fixture.cases.length === 0) throw new Error('fixture needs cases');
  const names = new Set();
  fixture.cases.forEach((entry, index) => {
    const label = caseLabel(entry, index);
    if (!entry || typeof entry !== 'object') throw new Error(`${label}: case must be an object`);
    if (typeof entry.name !== 'string' || !entry.name.trim()) throw new Error(`${label}: unique name required`);
    if (names.has(entry.name)) throw new Error(`${entry.name}: duplicate name`);
    names.add(entry.name);
    if (typeof entry.reason !== 'string' || !entry.reason.trim()) throw new Error(`${entry.name}: reason required`);
    const input = entry.input;
    if (!input || typeof input !== 'object') throw new Error(`${entry.name}: explicit input required`);
    if (typeof input.album !== 'string' || !input.album.trim()) throw new Error(`${entry.name}: album required`);
    if (input.eligible != null && input.eligible !== 5) throw new Error(`${entry.name}: eligible must be 5 or unknown`);
    if (input.previousContent != null && (typeof input.previousContent !== 'string' || !input.previousContent.trim())) {
      throw new Error(`${entry.name}: previousContent must be a string or missing`);
    }
    if (!input.cards || typeof input.cards !== 'object') throw new Error(`${entry.name}: cards required`);
    for (const card of fixture.eligibleCards) {
      const state = input.cards[card];
      if (!state || typeof state !== 'object') throw new Error(`${entry.name}: ${card} required`);
      if (!allowedAvailability.has(state.availability)) throw new Error(`${entry.name}: ${card} availability invalid`);
      if (!allowedWork.has(state.work)) throw new Error(`${entry.name}: ${card} work invalid`);
    }
    const expected = entry.expected;
    if (!expected || typeof expected !== 'object') throw new Error(`${entry.name}: expected result required`);
    if (!Number.isInteger(expected.ready) || expected.ready < 0) throw new Error(`${entry.name}: ready required`);
    if (expected.eligible != null && expected.eligible !== 5) throw new Error(`${entry.name}: expected eligible must be 5 or unknown`);
    if (typeof expected.visible !== 'string' || !expected.visible.trim()) throw new Error(`${entry.name}: visible required`);
    if (typeof expected.spoken !== 'string' || !expected.spoken.trim()) throw new Error(`${entry.name}: spoken required`);
    if (expected.visible !== expected.spoken) throw new Error(`${entry.name}: visible and spoken must agree`);
    if (expected.percent !== null) throw new Error(`${entry.name}: percentage is not allowed`);
    if (typeof expected.previousKept !== 'boolean') throw new Error(`${entry.name}: previousKept required`);
  });
  return fixture;
}

function deriveStatus(fixture, entry) {
  const cards = fixture.eligibleCards.map(name => entry.input.cards[name]);
  const ready = cards.filter(card => card.availability === 'ready').length;
  const eligible = entry.input.eligible;
  const parts = [];
  if (eligible == null) parts.push(`${ready} ready`, 'Total unknown');
  else parts.push(`${ready} of ${eligible} ready`);

  const work = cards.map(card => card.work);
  if (work.includes('refreshing') || work.includes('fetching')) parts.push('Checking credits');
  else if (work.includes('queued')) parts.push('Credits check queued');
  else if (work.includes('retry_wait')) parts.push('Lyrics retry scheduled');
  else if (work.includes('failed')) parts.push('Offline');

  if (entry.input.cards.artwork.availability === 'restricted') parts.push('Artwork restricted');

  const previousKept = Boolean(entry.input.previousContent) && (
    work.includes('refreshing') || work.includes('failed') || entry.input.cards.artwork.availability === 'restricted'
  );
  if (previousKept) parts.push(entry.input.previousContent);

  const visible = parts.join(' · ');
  return {
    ready,
    eligible,
    visible,
    spoken: visible,
    percent: null,
    previousKept
  };
}

function countReady(fixture, entry) {
  return fixture.eligibleCards.filter(name => entry.input.cards[name].availability === 'ready').length;
}

function keepsPreviousContent(entry) {
  const work = Object.values(entry.input.cards).map(card => card.work);
  return Boolean(entry.input.previousContent) && (
    work.includes('refreshing') || work.includes('failed') || entry.input.cards.artwork.availability === 'restricted'
  );
}

function assertIndependentInvariants(fixture, entry) {
  const ready = countReady(fixture, entry);
  assert.equal(entry.expected.ready, ready, entry.name);
  assert.equal(entry.expected.visible, entry.expected.spoken, entry.name);
  assert.equal(entry.expected.percent, null, entry.name);
  assert.doesNotMatch(entry.expected.visible, /%/, entry.name);
  if (entry.input.eligible == null) {
    assert.equal(entry.expected.eligible, null, entry.name);
    assert.match(entry.expected.visible, new RegExp(`^${ready} ready`), entry.name);
    assert.match(entry.expected.visible, /Total unknown/, entry.name);
    assert.doesNotMatch(entry.expected.visible, / of /, entry.name);
  } else {
    assert.equal(entry.input.eligible, 5, entry.name);
    assert.equal(entry.expected.eligible, 5, entry.name);
    assert.match(entry.expected.visible, new RegExp(`^${ready} of 5 ready`), entry.name);
  }
  const previousKept = keepsPreviousContent(entry);
  assert.equal(entry.expected.previousKept, previousKept, entry.name);
  if (previousKept) {
    assert.match(entry.expected.visible, new RegExp(entry.input.previousContent), entry.name);
  }
}

function assertCase(fixture, entry) {
  assertIndependentInvariants(fixture, entry);
  assert.deepEqual(deriveStatus(fixture, entry), entry.expected, entry.name);
}

test('card status fixtures load with unique names, card units and expected copy', () => {
  const fixture = validateFixture(loadFixture());
  assert.equal(fixture.unit, 'cards');
  const names = fixture.cases.map(entry => entry.name);
  assert.equal(new Set(names).size, names.length);
  for (const required of requiredCases) {
    assert.ok(names.includes(required), `missing ${required}`);
  }
});

test('three ready of five, unknown totals and stale refresh keep truthful copy', () => {
  const fixture = validateFixture(loadFixture());
  const byName = Object.fromEntries(fixture.cases.map(entry => [entry.name, entry]));

  const three = byName['three-ready-of-five'];
  assert.equal(three.expected.ready, 3);
  assert.equal(three.expected.eligible, 5);
  assert.match(three.expected.visible, /3 of 5/);
  assert.equal(three.expected.visible, three.expected.spoken);

  const unknown = byName['unknown-total'];
  assert.equal(unknown.input.eligible, null);
  assert.equal(unknown.expected.percent, null);
  assert.doesNotMatch(unknown.expected.visible, /%/);
  assert.doesNotMatch(unknown.expected.visible, / of /);
  assert.equal(unknown.expected.visible, unknown.expected.spoken);

  const stale = byName['stale-refresh'];
  assert.equal(stale.expected.previousKept, true);
  assert.match(stale.expected.visible, /Release-era note/);

  const partial = byName['partial-refreshing'];
  assert.equal(partial.expected.previousKept, true);
  assert.match(partial.expected.visible, /Label and year/);

  for (const entry of fixture.cases) {
    assert.equal(entry.expected.visible, entry.expected.spoken, entry.name);
    assertCase(fixture, entry);
  }
});

test('duplicate names, invalid units and a corrupted expected result fail locally', () => {
  const fixture = validateFixture(loadFixture());
  const duplicate = structuredClone(fixture);
  duplicate.cases.push(structuredClone(duplicate.cases[0]));
  assert.throws(() => validateFixture(duplicate), /duplicate name/);

  const invalidUnits = structuredClone(fixture);
  invalidUnits.unit = 'percent';
  assert.throws(() => validateFixture(invalidUnits), /invalid units/);

  const corrupted = structuredClone(fixture.cases.find(entry => entry.name === 'three-ready-of-five'));
  corrupted.expected.visible = '60% ready';
  corrupted.expected.spoken = '60% ready';
  corrupted.expected.percent = 60;
  assert.throws(() => validateFixture({...fixture, cases: [corrupted]}), /percentage is not allowed|visible and spoken must agree|three-ready-of-five/);
  corrupted.expected.percent = null;
  assert.throws(() => assertCase(fixture, corrupted), /three-ready-of-five/);
});
