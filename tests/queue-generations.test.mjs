import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/queue-generations.json');
const docPath = resolve(root, 'docs/features/queue-generations.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Queue generation documentation is checked on a full checkout';
const allowedUnits = new Set(['ms']);
const allowedTypes = new Set(['select', 'stop', 'loaded', 'ended']);
const allowedIds = new Set(['A', 'B', 'C']);
const requiredCases = [
  'current-load',
  'replace-retain-b',
  'late-ended-from-a',
  'stop-a-then-b',
  'stop-b-then-a',
  'stale-generation'
];

class FakeClock {
  #now = 0;
  get now() { return this.#now; }
  advanceTo(timeMs) {
    if (!Number.isInteger(timeMs) || timeMs < this.#now) {
      throw new Error(`clock cannot move to ${timeMs} from ${this.#now}`);
    }
    this.#now = timeMs;
    return this.#now;
  }
}

function loadFixture(path = fixturePath) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function caseLabel(entry, index) {
  return entry?.name || `case[${index}]`;
}

function requireText(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} required`);
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (!allowedUnits.has(fixture.unit)) throw new Error(`invalid units: ${fixture.unit}`);
  if (!Array.isArray(fixture.cases) || fixture.cases.length === 0) throw new Error('fixture needs cases');
  const names = new Set();
  fixture.cases.forEach((entry, index) => {
    const label = caseLabel(entry, index);
    if (!entry || typeof entry !== 'object') throw new Error(`${label}: case must be an object`);
    requireText(entry.name, `${label}.name`);
    if (names.has(entry.name)) throw new Error(`${entry.name}: duplicate name`);
    names.add(entry.name);
    requireText(entry.reason, `${entry.name}.reason`);
    if (!Array.isArray(entry.events) || entry.events.length === 0) throw new Error(`${entry.name}: explicit input required`);
    if (!entry.expected || typeof entry.expected !== 'object') throw new Error(`${entry.name}: expected result required`);
    let previousTime = -1;
    for (const event of entry.events) {
      if (!event || typeof event !== 'object') throw new Error(`${entry.name}: event must be an object`);
      if (!Number.isInteger(event.t) || event.t < 0) throw new Error(`${entry.name}: event time must be a non-negative integer millisecond`);
      if (event.t < previousTime) throw new Error(`${entry.name}: event times must be monotonic`);
      previousTime = event.t;
      if (!allowedTypes.has(event.type)) throw new Error(`${entry.name}: unknown event type ${event.type}`);
      if (event.type === 'select' || event.type === 'loaded' || event.type === 'ended') {
        if (!allowedIds.has(event.id)) throw new Error(`${entry.name}: symbolic id required`);
      }
      if (event.type === 'select' && event.successor != null && !allowedIds.has(event.successor)) {
        throw new Error(`${entry.name}: successor must be a symbolic id`);
      }
      if ((event.type === 'loaded' || event.type === 'ended') && (!Number.isInteger(event.generation) || event.generation < 1)) {
        throw new Error(`${entry.name}: callback generation required`);
      }
    }
    const expected = entry.expected;
    if (!Number.isInteger(expected.generation) || expected.generation < 1) throw new Error(`${entry.name}: expected generation required`);
    if (expected.active != null && !allowedIds.has(expected.active)) throw new Error(`${entry.name}: expected active id invalid`);
    if (!Array.isArray(expected.queue)) throw new Error(`${entry.name}: expected queue required`);
    if (typeof expected.playIntent !== 'boolean' || typeof expected.autoplay !== 'boolean') {
      throw new Error(`${entry.name}: expected playIntent and autoplay required`);
    }
    if (expected.successor != null && !allowedIds.has(expected.successor)) throw new Error(`${entry.name}: expected successor invalid`);
    if (!Array.isArray(expected.applied) || !Array.isArray(expected.discarded)) {
      throw new Error(`${entry.name}: applied and discarded lists required`);
    }
  });
  for (const required of requiredCases) {
    if (!names.has(required)) throw new Error(`missing ${required}`);
  }
  return fixture;
}

function replay(entry) {
  const clock = new FakeClock();
  const state = {
    generation: 0,
    active: null,
    queue: [],
    playIntent: false,
    autoplay: false,
    successor: null,
    applied: [],
    discarded: []
  };

  for (const event of entry.events) {
    clock.advanceTo(event.t);
    if (event.type === 'select') {
      state.generation += 1;
      state.active = event.id;
      state.queue = [event.id];
      state.playIntent = true;
      state.autoplay = true;
      state.successor = event.successor ?? null;
      continue;
    }
    if (event.type === 'stop') {
      state.generation += 1;
      state.active = null;
      state.queue = [];
      state.playIntent = false;
      state.autoplay = false;
      state.successor = null;
      continue;
    }
    const current = event.generation === state.generation && event.id === state.active;
    if (!current) {
      state.discarded.push(event.id);
      continue;
    }
    if (event.type === 'loaded') {
      state.applied.push(event.id);
      state.queue = [event.id];
      continue;
    }
    if (event.type === 'ended') {
      state.applied.push(event.id);
      if (state.successor) {
        state.active = state.successor;
        state.queue = [state.successor];
        state.successor = null;
      } else {
        state.active = null;
        state.queue = [];
        state.playIntent = false;
        state.autoplay = false;
      }
    }
  }

  return {
    generation: state.generation,
    active: state.active,
    queue: state.queue,
    playIntent: state.playIntent,
    autoplay: state.autoplay,
    successor: state.successor,
    applied: state.applied,
    discarded: state.discarded
  };
}

test('owning document records generation discard, Stop and retain-B paths', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    'Stop',
    'Retain only B',
    'Late ended',
    'stale generation',
    '#53',
    'device evidence'
  ]) {
    assert.ok(doc.includes(required), `missing ${required}`);
  }
});

test('queue generation fixtures replay Stop, replacement and stale callbacks', () => {
  const fixture = validateFixture(loadFixture());
  for (const entry of fixture.cases) {
    assert.deepEqual(replay(entry), entry.expected, entry.name);
  }
});

test('invalid units, duplicate names and a mutated expected field fail', () => {
  const fixture = loadFixture();
  assert.throws(() => validateFixture({...fixture, unit: 's'}), /invalid units/);
  const duplicated = structuredClone(fixture);
  duplicated.cases.push(structuredClone(duplicated.cases[0]));
  assert.throws(() => validateFixture(duplicated), /duplicate name/);

  const mutated = structuredClone(fixture);
  const target = mutated.cases.find(entry => entry.name === 'replace-retain-b');
  target.expected.active = 'A';
  assert.throws(() => {
    validateFixture(mutated);
    for (const entry of mutated.cases) {
      assert.deepEqual(replay(entry), entry.expected, entry.name);
    }
  });
  assert.deepEqual(replay(fixture.cases.find(entry => entry.name === 'replace-retain-b')), fixture.cases.find(entry => entry.name === 'replace-retain-b').expected);
});
