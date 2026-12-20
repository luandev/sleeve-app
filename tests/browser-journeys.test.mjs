import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createServer} from 'node:http';
import {once} from 'node:events';

const root = resolve(import.meta.dirname, '..');
const reducedTree = !existsSync(resolve(root, '.git'));
const e2eRoot = resolve(root, 'e2e');
const skipE2e = !existsSync(resolve(e2eRoot, 'library.mjs')) && 'Browser journey sources are checked when e2e is present';
const docPath = resolve(root, 'docs/features/browser-journeys.md');
const skipDoc = !existsSync(docPath) && reducedTree && 'Browser journey documentation is checked on a full checkout';

test('owning document records double runs, recovery and sanitized evidence', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    'filter persistence',
    'ten seconds',
    'Reset active mapping',
    'amber-fixture-secret',
    'twice',
    'audible',
    '#21'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});

test('fixture serves synthetic audio and a bounded missing-part fault', {skip: skipE2e}, async t => {
  const {fixture, faults, secret} = await import('../e2e/library.mjs');
  faults.missing.clear();
  const server = createServer(fixture).listen(0, '127.0.0.1');
  t.after(() => {
    faults.missing.clear();
    server.close();
  });
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  const ok = await fetch(origin + '/library/parts/200/fixture.wav', {headers: {range: 'bytes=0-3'}});
  assert.equal(ok.status, 206);
  assert.equal(await ok.text(), 'RIFF');
  faults.missing.add('201');
  const missing = await fetch(origin + '/library/parts/201/fixture.wav');
  assert.equal(missing.status, 404);
  assert.match(await missing.text(), new RegExp(secret));
});

test('sanitizer removes planted secrets and private tokens from failure artifacts', {skip: skipE2e}, async () => {
  const {sanitizeEvidence, secret} = await import('../e2e/sanitize.mjs');
  const dirty = {
    error: 'stream failed ' + secret + ' token=synthetic path=/tmp/sleeve',
    nested: ['keep Magnetic Fields', secret]
  };
  const clean = sanitizeEvidence(dirty);
  const text = JSON.stringify(clean);
  assert.doesNotMatch(text, new RegExp(secret));
  assert.doesNotMatch(text, /token=synthetic/);
  assert.match(text, /Magnetic Fields/);
  assert.match(text, /\[redacted\]/);
});

test('assertion failure is the designated check and encoding failure keeps the result', {skip: skipE2e}, async () => {
  const {designatedOutcome} = await import('../e2e/outcome.mjs');
  assert.deepEqual(designatedOutcome([
    {name: 'browse', pass: 1, assertions: 'passed', recording: 'failed'}
  ]), {assertions: 'passed', recording: 'failed', exitCode: 0});
  assert.equal(designatedOutcome([
    {name: 'playback', pass: 2, assertions: 'failed', recording: 'ready'}
  ]).exitCode, 1);
});

test('journey sources name the five routes and the added coverage', {skip: skipE2e}, () => {
  const journeys = readFileSync(resolve(e2eRoot, 'journeys.mjs'), 'utf8');
  const runner = readFileSync(resolve(e2eRoot, 'run.mjs'), 'utf8');
  for (const name of ['browse', 'playback', 'settings', 'context', 'reference']) {
    assert.match(journeys, new RegExp(name));
  }
  for (const required of ['Magnetic', 'Reset active mapping', 'faults.missing', 'currentTime>=10', 'pass']) {
    assert.ok(journeys.includes(required) || runner.includes(required), `missing ${required}`);
  }
  assert.match(runner, /pass<=2|pass < 3|for \(let pass/);
});
