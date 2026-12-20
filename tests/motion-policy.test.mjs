import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/motion-policy.json');
const docPath = resolve(root, 'docs/features/motion-policy.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Motion policy documentation is checked on a full checkout';
const allowedUnits = new Set(['ms']);
const allowedTypes = new Set([
  'start',
  'permit-motion',
  'open-sheet',
  'reduce-motion',
  'notify-preference',
  'dismiss-panel',
  'stale-callback'
]);
const requiredCases = [
  'unresolved-startup-readable',
  'reduced-motion-during-sheet',
  'repeated-notify-keeps-player',
  'stale-callback-cannot-reopen'
];

class FakeScheduler {
  #now = 0;
  #nextId = 1;
  #pending = new Map();
  #cancelled = new Map();

  get now() { return this.#now; }
  get pendingCount() { return this.#pending.size; }

  advanceTo(timeMs) {
    if (!Number.isInteger(timeMs) || timeMs < this.#now) {
      throw new Error(`scheduler cannot move to ${timeMs} from ${this.#now}`);
    }
    this.#now = timeMs;
    for (const [id, job] of [...this.#pending]) {
      if (job.due <= this.#now) {
        this.#pending.delete(id);
        job.run({stale: false, id});
      }
    }
    return this.#now;
  }

  schedule(delayMs, run) {
    if (!Number.isInteger(delayMs) || delayMs < 0) throw new Error('delay must be a non-negative integer');
    const id = this.#nextId++;
    this.#pending.set(id, {due: this.#now + delayMs, run});
    return id;
  }

  cancelAll() {
    for (const [id, job] of this.#pending) this.#cancelled.set(id, job);
    this.#pending.clear();
  }

  fireStale() {
    const last = [...this.#cancelled.entries()].at(-1);
    if (!last) return false;
    const [id, job] = last;
    job.run({stale: true, id});
    return true;
  }
}

function loadFixture(path = fixturePath) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function hashSnapshot(snapshot) {
  return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (fixture.playerId !== 'player-amber') throw new Error('invented player identity required');
  if (!allowedUnits.has(fixture.unit)) throw new Error(`invalid units: ${fixture.unit}`);
  if (!Number.isInteger(fixture.transitionMs) || fixture.transitionMs <= 0) {
    throw new Error('transitionMs required');
  }
  if (!Array.isArray(fixture.cases) || fixture.cases.length === 0) throw new Error('fixture needs cases');
  const names = new Set();
  for (const entry of fixture.cases) {
    if (!entry?.name || names.has(entry.name)) throw new Error(`${entry?.name || 'case'}: duplicate or missing name`);
    names.add(entry.name);
    if (typeof entry.reason !== 'string' || !entry.reason.trim()) throw new Error(`${entry.name}: reason required`);
    if (!Array.isArray(entry.events) || entry.events.length === 0) throw new Error(`${entry.name}: explicit input required`);
    if (!entry.expected || typeof entry.expected !== 'object') throw new Error(`${entry.name}: expected result required`);
    let previousTime = -1;
    for (const event of entry.events) {
      if (!event || typeof event !== 'object') throw new Error(`${entry.name}: event must be an object`);
      if (!Number.isInteger(event.t) || event.t < 0) throw new Error(`${entry.name}: event time must be a non-negative integer millisecond`);
      if (event.t < previousTime) throw new Error(`${entry.name}: event times must be monotonic`);
      previousTime = event.t;
      if (!allowedTypes.has(event.type)) throw new Error(`${entry.name}: unknown event type ${event.type}`);
    }
  }
  for (const required of requiredCases) {
    if (!names.has(required)) throw new Error(`missing case ${required}`);
  }
  return fixture;
}

function replay(fixture, events) {
  const scheduler = new FakeScheduler();
  let preference = 'unresolved';
  let readable = false;
  let finalState = 'startup';
  let panelOpen = false;
  let started = false;
  let playerId = fixture.playerId;
  let playbackRestarts = 0;
  let generation = 0;
  const inputHash = hashSnapshot(events);

  const applyFinal = (state, open) => {
    panelOpen = open;
    finalState = state;
    readable = true;
  };

  for (const event of events) {
    scheduler.advanceTo(event.t);

    if (event.type === 'start') {
      if (started) {
        playbackRestarts += 1;
        playerId = `${fixture.playerId}-restart`;
      }
      started = true;
      preference = 'unresolved';
      scheduler.cancelAll();
      generation += 1;
      applyFinal('readable', false);
      continue;
    }

    if (event.type === 'permit-motion') {
      preference = 'full';
      continue;
    }

    if (event.type === 'open-sheet') {
      generation += 1;
      const current = generation;
      panelOpen = true;
      readable = true;
      if (preference === 'full') {
        finalState = 'opening';
        scheduler.schedule(fixture.transitionMs, ({stale}) => {
          if (stale || current !== generation || !panelOpen || preference !== 'full') return;
          applyFinal('open', true);
        });
      } else {
        scheduler.cancelAll();
        applyFinal('open', true);
      }
      continue;
    }

    if (event.type === 'reduce-motion' || event.type === 'notify-preference') {
      preference = 'reduced';
      scheduler.cancelAll();
      readable = true;
      if (panelOpen) applyFinal('open', true);
      continue;
    }

    if (event.type === 'dismiss-panel') {
      generation += 1;
      scheduler.cancelAll();
      applyFinal('closed', false);
      continue;
    }

    if (event.type === 'stale-callback') {
      scheduler.fireStale();
      if (!panelOpen) applyFinal('closed', false);
    }
  }

  return {
    readable,
    pendingCallbacks: scheduler.pendingCount,
    finalState,
    playerId,
    playbackRestarts,
    panelOpen,
    inputHash
  };
}

test('motion policy fixtures keep unique names and required cases', () => {
  const fixture = validateFixture(loadFixture());
  assert.equal(fixture.playerId, 'player-amber');
  assert.equal(fixture.unit, 'ms');
});

test('startup, reduced motion, repeated notify and stale callback match the fixture', () => {
  const fixture = validateFixture(loadFixture());
  const before = hashSnapshot(fixture.cases.map(entry => entry.events));
  for (const entry of fixture.cases) {
    const observed = replay(fixture, entry.events);
    assert.equal(observed.readable, entry.expected.readable, entry.name);
    assert.equal(observed.pendingCallbacks, entry.expected.pendingCallbacks, entry.name);
    assert.equal(observed.finalState, entry.expected.finalState, entry.name);
    assert.equal(observed.playerId, entry.expected.playerId, entry.name);
    assert.equal(observed.playbackRestarts, entry.expected.playbackRestarts, entry.name);
    assert.equal(observed.panelOpen, entry.expected.panelOpen, entry.name);
  }
  assert.equal(hashSnapshot(fixture.cases.map(entry => entry.events)), before);
});

test('duplicate names, a missing case and a mutated expected field fail locally', () => {
  const fixture = loadFixture();
  const duplicate = structuredClone(fixture);
  duplicate.cases[1].name = duplicate.cases[0].name;
  assert.throws(() => validateFixture(duplicate), /duplicate or missing name/);
  const missing = structuredClone(fixture);
  missing.cases = missing.cases.filter(entry => entry.name !== 'stale-callback-cannot-reopen');
  assert.throws(() => validateFixture(missing), /missing case stale-callback-cannot-reopen/);
  const mutated = structuredClone(fixture);
  mutated.cases[0].expected.pendingCallbacks = 1;
  const observed = replay(fixture, fixture.cases[0].events);
  assert.notEqual(observed.pendingCallbacks, mutated.cases[0].expected.pendingCallbacks);
});

test('owning document records unresolved preference, reduced motion and stale callbacks', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#114',
    '#80',
    'unresolved preference',
    'reduced motion',
    'readable content',
    'pending animation',
    'stale animation callback',
    'player identity',
    'fake scheduler'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});
