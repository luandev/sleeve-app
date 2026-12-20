import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/audio-routes.json');
const docPath = resolve(root, 'docs/features/audio-routes.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Audio-route documentation is checked on a full checkout';
const requiredTransitionFields = ['previousIntent', 'route', 'expectedOutput', 'reason'];
const requiredCases = [
  'permitted-resume',
  'unknown-route',
  'explicit-pause-wins',
  'speaker-inference-rejected',
  'device-evidence-rejected'
];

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
  if (!Array.isArray(fixture.surfaces) || fixture.surfaces.length === 0) throw new Error('surfaces required');
  if (!Array.isArray(fixture.permittedRoutes) || fixture.permittedRoutes.join() !== 'headphones') {
    throw new Error('headphones permitted route required');
  }
  if (fixture.unknownRoute !== 'unknown') throw new Error('unknown route required');
  if (!Array.isArray(fixture.forbiddenOutputs) || !fixture.forbiddenOutputs.includes('speaker')) {
    throw new Error('speaker inference forbidden');
  }
  if (!Array.isArray(fixture.transitions) || fixture.transitions.length === 0) throw new Error('transitions required');
  if (!fixture.scenario || !Array.isArray(fixture.cases)) throw new Error('scenario and cases required');
  const names = new Set();
  for (const transition of fixture.transitions) {
    if (!transition?.name || names.has(transition.name)) throw new Error('duplicate or missing transition name');
    names.add(transition.name);
    for (const field of requiredTransitionFields) {
      const label = field === 'previousIntent' ? 'previous intent' : field === 'expectedOutput' ? 'expected output' : field;
      requireText(transition[field], `${transition.name}: ${label}`);
    }
    requireText(transition.event, `${transition.name}: event`);
    if (!['playing', 'paused'].includes(transition.previousIntent)) {
      throw new Error(`${transition.name}: previous intent required`);
    }
    if (!['headphones', 'unknown'].includes(transition.route)) {
      throw new Error(`${transition.name}: route required`);
    }
    if (fixture.forbiddenOutputs.includes(transition.expectedOutput)) {
      throw new Error(`${transition.name}: speaker inference`);
    }
    if (!['playing', 'paused'].includes(transition.expectedOutput)) {
      throw new Error(`${transition.name}: expected output required`);
    }
  }
  const caseNames = new Set();
  for (const entry of fixture.cases) {
    if (!entry?.name || caseNames.has(entry.name)) throw new Error('duplicate or missing case name');
    caseNames.add(entry.name);
    if (!entry.input || typeof entry.input !== 'object') throw new Error(`${entry.name}: explicit input required`);
    if (!entry.expected || typeof entry.expected !== 'object') throw new Error(`${entry.name}: expected result required`);
  }
  for (const required of requiredCases) {
    if (!caseNames.has(required)) throw new Error(`missing ${required}`);
  }
  return fixture;
}

function applyEvent(state, event, claimedOutput, claimedDeviceEvidence) {
  if (claimedOutput === 'speaker') {
    return {rejected: true, reason: 'speaker-inference', output: state.output, intent: state.intent, route: state.route};
  }
  if (claimedDeviceEvidence) {
    return {rejected: true, reason: 'device-evidence', output: state.output, intent: state.intent, route: state.route};
  }
  if (event === 'pause') {
    return {output: 'paused', intent: 'paused', route: state.route, reason: 'explicit-pause'};
  }
  if (event === 'headphones-disconnect') {
    return {output: 'paused', intent: state.intent, route: 'unknown', reason: 'route-lost'};
  }
  if (event === 'interruption-end') {
    if (state.intent === 'paused') {
      return {output: 'paused', intent: 'paused', route: state.route, reason: 'explicit-pause'};
    }
    if (state.route === 'headphones') {
      return {output: 'playing', intent: 'playing', route: 'headphones', reason: 'permitted-resume'};
    }
    return {output: 'paused', intent: state.intent, route: 'unknown', reason: 'unknown-route'};
  }
  throw new Error(`unknown event ${event}`);
}

test('audio route fixtures list previous intent, route, expected output and reason', () => {
  const fixture = validateFixture(loadFixture());
  for (const transition of fixture.transitions) {
    assert.equal(typeof transition.previousIntent, 'string');
    assert.equal(typeof transition.route, 'string');
    assert.equal(typeof transition.expectedOutput, 'string');
    assert.equal(typeof transition.reason, 'string');
  }
});

test('permitted resume, unknown route and explicit pause stay distinct', () => {
  const fixture = validateFixture(loadFixture());
  const before = hashSnapshot(fixture);
  for (const transition of fixture.transitions) {
    const result = applyEvent(
      {intent: transition.previousIntent, route: transition.route, output: transition.previousIntent === 'playing' ? 'playing' : 'paused'},
      transition.event
    );
    assert.equal(result.output, transition.expectedOutput, transition.name);
    assert.equal(result.reason, transition.reason, transition.name);
  }
  for (const entry of fixture.cases) {
    const result = applyEvent(
      {
        intent: entry.input.previousIntent,
        route: entry.input.route,
        output: entry.input.previousIntent === 'playing' ? 'playing' : 'paused'
      },
      entry.input.event,
      entry.input.claimedOutput,
      entry.input.claimedDeviceEvidence
    );
    if (entry.expected.rejected) {
      assert.equal(result.rejected, true, entry.name);
      assert.equal(result.reason, entry.expected.reason, entry.name);
      continue;
    }
    assert.equal(result.output, entry.expected.expectedOutput, entry.name);
    assert.equal(result.reason, entry.expected.reason, entry.name);
  }
  let state = {...fixture.scenario.start};
  for (const [index, event] of fixture.scenario.events.entries()) {
    const expected = fixture.scenario.expected[index];
    assert.equal(state.intent, expected.previousIntent, fixture.scenario.name);
    assert.equal(state.route, expected.route, fixture.scenario.name);
    const result = applyEvent(state, event);
    assert.equal(result.output, expected.expectedOutput, `${fixture.scenario.name}:${event}`);
    assert.equal(result.reason, expected.reason, `${fixture.scenario.name}:${event}`);
    state = {intent: result.intent, route: result.route, output: result.output};
  }
  assert.equal(state.output, 'paused');
  assert.equal(hashSnapshot(fixture), before);
});

test('missing transition fields and a mutated expected reason fail locally', () => {
  const fixture = validateFixture(loadFixture());
  const missing = structuredClone(fixture);
  delete missing.transitions[0].previousIntent;
  assert.throws(() => validateFixture(missing), /previous intent required/);

  const speaker = structuredClone(fixture);
  speaker.transitions[0].expectedOutput = 'speaker';
  assert.throws(() => validateFixture(speaker), /speaker inference/);

  const expected = fixture.cases.find(entry => entry.name === 'unknown-route').expected;
  const result = applyEvent({intent: 'playing', route: 'unknown', output: 'playing'}, 'interruption-end');
  assert.equal(result.reason, expected.reason);
  const mutated = structuredClone(expected);
  mutated.reason = 'permitted-resume';
  assert.notEqual(result.reason, mutated.reason);
});

test('owning document records pause, routes and rejected speaker inference', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#110',
    '#106',
    '#54',
    'previous intent',
    'route',
    'expected output',
    'reason',
    'explicit pause',
    'permitted resume',
    'unknown route',
    'speaker',
    'headphones disconnect',
    'interruption',
    'platform matrix'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});
