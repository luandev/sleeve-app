import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const fixturePath = resolve(import.meta.dirname, 'fixtures/playback-events.json');
const allowedUnits = new Set(['ms']);
const allowedTypes = new Set(['intent', 'playing', 'waiting', 'progress', 'pause', 'seek', 'skip']);
const allowedIntents = new Set(['play', 'pause', 'seek', 'skip']);
const allowedOutcomes = new Set(['resumed', 'cancelled']);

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

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (!allowedUnits.has(fixture.unit)) throw new Error(`invalid units: ${fixture.unit}`);
  if (!Array.isArray(fixture.cases) || fixture.cases.length === 0) throw new Error('fixture needs cases');
  const names = new Set();
  fixture.cases.forEach((entry, index) => {
    const label = caseLabel(entry, index);
    if (!entry || typeof entry !== 'object') throw new Error(`${label}: case must be an object`);
    if (typeof entry.name !== 'string' || !entry.name.trim()) throw new Error(`${label}: unique name required`);
    if (names.has(entry.name)) throw new Error(`${entry.name}: duplicate name`);
    names.add(entry.name);
    if (typeof entry.reason !== 'string' || !entry.reason.trim()) throw new Error(`${entry.name}: reason required`);
    if (!Array.isArray(entry.events) || entry.events.length === 0) throw new Error(`${entry.name}: explicit input required`);
    if (!entry.expected || !Array.isArray(entry.expected.incidents)) throw new Error(`${entry.name}: expected result required`);
    let previousTime = -1;
    let previousPlayhead = null;
    for (const event of entry.events) {
      if (!event || typeof event !== 'object') throw new Error(`${entry.name}: event must be an object`);
      if (!Number.isInteger(event.t) || event.t < 0) throw new Error(`${entry.name}: event time must be a non-negative integer millisecond`);
      if (event.t < previousTime) throw new Error(`${entry.name}: event times must be monotonic`);
      previousTime = event.t;
      if (!allowedTypes.has(event.type)) throw new Error(`${entry.name}: unknown event type ${event.type}`);
      if (event.type === 'intent' && !allowedIntents.has(event.intent)) throw new Error(`${entry.name}: intent required`);
      if (event.playheadMs != null) {
        if (!Number.isInteger(event.playheadMs) || event.playheadMs < 0) {
          throw new Error(`${entry.name}: playhead must be a non-negative integer millisecond`);
        }
        if (event.type !== 'seek' && previousPlayhead != null && event.playheadMs < previousPlayhead) {
          throw new Error(`${entry.name}: playhead moved backwards without a seek`);
        }
        previousPlayhead = event.playheadMs;
      }
    }
    for (const incident of entry.expected.incidents) {
      if (!incident || typeof incident !== 'object') throw new Error(`${entry.name}: incident must be an object`);
      if (!Number.isInteger(incident.startMs) || !Number.isInteger(incident.endMs) || !Number.isInteger(incident.durationMs)) {
        throw new Error(`${entry.name}: incident times must be integer milliseconds`);
      }
      if (incident.endMs < incident.startMs) throw new Error(`${entry.name}: incident ended before it started`);
      if (incident.durationMs !== incident.endMs - incident.startMs) throw new Error(`${entry.name}: incident duration must match the fake clock`);
      if (!allowedOutcomes.has(incident.outcome)) throw new Error(`${entry.name}: incident outcome must be resumed or cancelled`);
    }
  });
  return fixture;
}

function accountStalls(entry) {
  const clock = new FakeClock();
  const incidents = [];
  let intent = null;
  let playing = false;
  let seeking = false;
  let open = null;

  const close = (outcome) => {
    if (!open) return;
    incidents.push({
      startMs: open.startMs,
      endMs: clock.now,
      durationMs: clock.now - open.startMs,
      outcome
    });
    open = null;
  };

  for (const event of entry.events) {
    clock.advanceTo(event.t);
    if (event.type === 'intent') {
      intent = event.intent;
      if (intent === 'pause' || intent === 'skip') {
        playing = false;
        seeking = false;
        close('cancelled');
      } else if (intent === 'seek') {
        seeking = true;
        close('cancelled');
      } else if (intent === 'play') {
        seeking = false;
      }
      continue;
    }
    if (event.type === 'pause') {
      intent = 'pause';
      playing = false;
      seeking = false;
      close('cancelled');
      continue;
    }
    if (event.type === 'seek') {
      intent = 'seek';
      seeking = true;
      close('cancelled');
      continue;
    }
    if (event.type === 'skip') {
      intent = 'skip';
      playing = false;
      seeking = false;
      close('cancelled');
      continue;
    }
    if (event.type === 'playing' || event.type === 'progress') {
      playing = true;
      seeking = false;
      if (intent == null) intent = 'play';
      close('resumed');
      continue;
    }
    if (event.type === 'waiting') {
      const eligible = playing && intent === 'play' && !seeking;
      if (eligible && !open) open = {startMs: clock.now};
    }
  }
  if (open) close('cancelled');
  return incidents;
}

function assertCase(entry) {
  assert.deepEqual(accountStalls(entry), entry.expected.incidents, entry.name);
}

test('playback event fixtures load with unique names, millisecond units and expected incidents', () => {
  const fixture = validateFixture(loadFixture());
  assert.equal(fixture.unit, 'ms');
  const names = fixture.cases.map(entry => entry.name);
  assert.equal(new Set(names).size, names.length);
  for (const required of ['initial-load', 'pause', 'seek', 'one-real-stall', 'repeated-waiting', 'skip-during-stall']) {
    assert.ok(names.includes(required), `missing ${required}`);
  }
});

test('fake clock replay counts one stall for repeated waiting and none for pause or seek', () => {
  const fixture = validateFixture(loadFixture());
  const byName = Object.fromEntries(fixture.cases.map(entry => [entry.name, entry]));
  const repeated = byName['repeated-waiting'];
  const waitingTimes = repeated.events.filter(event => event.type === 'waiting').map(event => event.t);
  const recovered = repeated.events.find(event => event.type === 'progress' && event.t === 2750);
  assert.deepEqual(waitingTimes, [2000, 2100]);
  assert.ok(recovered);
  assert.deepEqual(repeated.expected.incidents, [{startMs: 2000, endMs: 2750, durationMs: 750, outcome: 'resumed'}]);
  assert.deepEqual(byName.pause.expected.incidents, []);
  assert.deepEqual(byName.seek.expected.incidents, []);
  assert.equal(byName['skip-during-stall'].expected.incidents[0]?.outcome, 'cancelled');
  for (const entry of fixture.cases) assertCase(entry);
});

test('duplicate names, invalid units and a corrupted expected result fail locally', () => {
  const fixture = validateFixture(loadFixture());
  const duplicate = structuredClone(fixture);
  duplicate.cases.push(structuredClone(duplicate.cases[0]));
  assert.throws(() => validateFixture(duplicate), /duplicate name/);

  const invalidUnits = structuredClone(fixture);
  invalidUnits.unit = 's';
  assert.throws(() => validateFixture(invalidUnits), /invalid units/);

  const corrupted = structuredClone(fixture.cases.find(entry => entry.name === 'repeated-waiting'));
  corrupted.expected.incidents[0].durationMs = 100;
  assert.throws(() => validateFixture({unit: 'ms', cases: [corrupted]}), /duration must match/);
  corrupted.expected.incidents[0].durationMs = 750;
  corrupted.expected.incidents[0].endMs = 2800;
  corrupted.expected.incidents[0].durationMs = 800;
  assert.throws(() => assertCase(corrupted), /repeated-waiting/);
});
