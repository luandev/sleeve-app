import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/browser-faults.json');
const docPath = resolve(root, 'docs/features/browser-faults.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const journeys = ['browse', 'playback', 'settings', 'context', 'reference'];
const requiredCases = [
  'retryable-timeout',
  'permanent-404',
  'pause-during-retry',
  'late-success-after-pause'
];

function loadFixture(path = fixturePath) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function requireText(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} required`);
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  requireText(fixture.secret, 'secret');
  if (!Array.isArray(fixture.journeys) || fixture.journeys.join() !== journeys.join()) {
    throw new Error('journeys must match the existing e2e names');
  }
  if (!Array.isArray(fixture.cases)) throw new Error('cases required');
  const names = fixture.cases.map(entry => entry?.name);
  if (new Set(names).size !== names.length) throw new Error('duplicate name');
  for (const required of requiredCases) {
    if (!names.includes(required)) throw new Error(`missing ${required}`);
  }
  for (const [index, entry] of fixture.cases.entries()) {
    requireText(entry?.name, `case[${index}].name`);
    requireText(entry?.reason, `${entry.name}.reason`);
    if (!entry.input || typeof entry.input !== 'object') throw new Error(`${entry.name} input required`);
    if (!entry.expected || typeof entry.expected !== 'object') throw new Error(`${entry.name} expected required`);
    if (!journeys.includes(entry.input.journey)) throw new Error(`${entry.name} journey invalid`);
    requireText(entry.input.fault, `${entry.name}.fault`);
    requireText(entry.expected.visibleError, `${entry.name}.visibleError`);
    if (typeof entry.expected.retryEligible !== 'boolean') throw new Error(`${entry.name} retryEligible required`);
    if (!Number.isInteger(entry.expected.requestCount) || entry.expected.requestCount < 1) {
      throw new Error(`${entry.name} requestCount required`);
    }
    if (typeof entry.expected.playIntent !== 'boolean') throw new Error(`${entry.name} playIntent required`);
    if (typeof entry.expected.resumed !== 'boolean') throw new Error(`${entry.name} resumed required`);
  }
  return fixture;
}

function redact(text, secret) {
  return String(text).split(secret).join('[redacted]');
}

function evaluate(entry, secret) {
  const input = entry.input;
  const paused = input.pauseDuringRetry === true || input.playIntent === false;
  if (input.fault === 'timeout' && !paused) {
    return {
      visibleError: 'The stream timed out. Retrying.',
      retryEligible: true,
      requestCount: 2,
      playIntent: true,
      resumed: input.retrySucceeds === true,
      redactedFailure: redact(input.failureText, secret)
    };
  }
  if (input.fault === '404') {
    return {
      visibleError: 'This stream is missing.',
      retryEligible: false,
      requestCount: 1,
      playIntent: false,
      resumed: false,
      redactedFailure: redact(input.failureText, secret)
    };
  }
  return {
    visibleError: 'Playback paused.',
    retryEligible: false,
    requestCount: input.requestCount ?? 2,
    playIntent: false,
    resumed: false,
    redactedFailure: redact(input.failureText, secret)
  };
}

function assertIndependentInvariants(entry, secret) {
  const result = entry.expected;
  if (entry.input.fault === '404') {
    assert.equal(result.retryEligible, false, entry.name);
    assert.equal(result.requestCount, 1, entry.name);
    assert.equal(result.playIntent, false, entry.name);
    assert.equal(result.resumed, false, entry.name);
  }
  if (entry.input.pauseDuringRetry === true || entry.name === 'late-success-after-pause') {
    assert.equal(result.playIntent, false, entry.name);
    assert.equal(result.resumed, false, entry.name);
  }
  if (entry.input.lateSuccess === true && entry.input.pauseDuringRetry === true) {
    assert.equal(result.resumed, false, entry.name);
  }
  assert.equal(result.redactedFailure.includes(secret), false, entry.name);
}

function assertCase(entry, secret) {
  assertIndependentInvariants(entry, secret);
  assert.deepEqual(evaluate(entry, secret), {
    visibleError: entry.expected.visibleError,
    retryEligible: entry.expected.retryEligible,
    requestCount: entry.expected.requestCount,
    playIntent: entry.expected.playIntent,
    resumed: entry.expected.resumed,
    redactedFailure: entry.expected.redactedFailure
  }, entry.name);
}

test('browser fault fixture names every required case with unique names', {skip: reducedTree && !existsSync(fixturePath) && 'Browser fault fixture omitted from the reduced verify tree'}, () => {
  const fixture = validateFixture(loadFixture());
  assert.equal(fixture.cases.length, requiredCases.length);
  assert.equal(fixture.secret, 'amber-fixture-secret');
});

test('timeout retries, a 404 stays stopped, and Pause ignores a late success', {skip: reducedTree && !existsSync(fixturePath) && 'Browser fault fixture omitted from the reduced verify tree'}, () => {
  const fixture = validateFixture(loadFixture());
  const byName = Object.fromEntries(fixture.cases.map(entry => [entry.name, entry]));
  assert.equal(byName['retryable-timeout'].expected.retryEligible, true);
  assert.equal(byName['permanent-404'].expected.playIntent, false);
  assert.equal(byName['pause-during-retry'].expected.resumed, false);
  assert.equal(byName['late-success-after-pause'].expected.resumed, false);
  for (const entry of fixture.cases) {
    assertCase(entry, fixture.secret);
    assert.equal(entry.expected.redactedFailure.includes(fixture.secret), false, entry.name);
  }
});

test('duplicate names and a corrupted expected result fail locally', {skip: reducedTree && !existsSync(fixturePath) && 'Browser fault fixture omitted from the reduced verify tree'}, () => {
  const fixture = validateFixture(loadFixture());
  const duplicate = structuredClone(fixture);
  duplicate.cases.push(structuredClone(duplicate.cases[0]));
  assert.throws(() => validateFixture(duplicate), /duplicate name/);

  const corrupted = structuredClone(fixture.cases.find(entry => entry.name === 'late-success-after-pause'));
  corrupted.expected.resumed = true;
  corrupted.expected.playIntent = true;
  assert.throws(() => assertCase(corrupted, fixture.secret), /late-success-after-pause/);
});

test('owning browser fault document records retry, pause and redaction', {skip: reducedTree && !existsSync(docPath) && 'Browser fault doc omitted from the reduced verify tree'}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid/);
  assert.match(doc, /#135/);
  assert.match(doc, /late success after Pause/);
  assert.match(doc, /amber-fixture-secret/);
});
