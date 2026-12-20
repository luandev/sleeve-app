import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {
  RING_LIMIT,
  accountStalls,
  createPlaybackMeasure,
  redactEvent,
  stallRatio,
  startupGaps,
  syntheticBaseline
} from '../public/playback-measure.js';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/playback-events.json');
const ratioPath = resolve(root, 'tests/fixtures/playback-ratio.json');
const docPath = resolve(root, 'docs/features/playback-measure.md');
const listenerPath = resolve(root, 'apps/listener/src/playback-measure.mjs');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Playback measurement documentation is checked on a full checkout';
const skipListener = !existsSync(listenerPath) && reducedTree && 'Listener measurement module is checked when listener sources are present';

function loadJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

test('owning document records measurement, unknown signals and redaction', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of ['#70', 'unknown', '200', 'Clear', 'first-byte']) {
    assert.ok(doc.includes(required), `missing ${required}`);
  }
});

test('synthetic traces match fixture incident counts and durations', () => {
  const fixture = loadJson(fixturePath);
  for (const entry of fixture.cases) {
    assert.deepEqual(accountStalls(entry.events), entry.expected.incidents, entry.name);
  }
  const repeated = fixture.cases.find(entry => entry.name === 'repeated-waiting');
  assert.deepEqual(repeated.expected.incidents, [{startMs: 2000, endMs: 2750, durationMs: 750, outcome: 'resumed'}]);
  assert.deepEqual(accountStalls(fixture.cases.find(entry => entry.name === 'pause').events), []);
  assert.deepEqual(accountStalls(fixture.cases.find(entry => entry.name === 'seek').events), []);
  assert.deepEqual(accountStalls(fixture.cases.find(entry => entry.name === 'initial-load').events), []);
});

test('stall ratio uses playing plus stalled time and stays unknown for a zero denominator', () => {
  const ratio = loadJson(ratioPath).cases.find(entry => entry.name === 'repeated-waiting-ratio');
  assert.deepEqual(stallRatio(ratio.expected.stalledMs, ratio.playingMs), {
    status: 'known',
    ratio: 0.25,
    percent: 25,
    denominatorMs: 3000
  });
  assert.equal(stallRatio(0, 0).ratio, 'unknown');
});

test('the diagnostic ring stays bounded, redacted and clearable', () => {
  const measure = createPlaybackMeasure({now: () => 10, limit: RING_LIMIT});
  measure.record({type: 'request', url: 'http://example.test/api/stream/12', title: 'Paper Satellites'});
  measure.record({type: 'first-byte', path: '/library/parts/42/file.flac', token: 'secret'});
  const kept = measure.snapshot().events[0];
  assert.equal(kept.type, 'request');
  assert.equal(kept.url, undefined);
  assert.equal(kept.title, undefined);
  assert.equal(redactEvent({type: 'request', url: 'https://example.test/track'})?.url, undefined);
  assert.equal(redactEvent({type: 'https://example.test/track'}), null);
  const dumped = JSON.stringify(measure.snapshot());
  assert.equal(dumped.includes('/library'), false);
  assert.equal(dumped.includes('token'), false);
  assert.equal(dumped.includes('Paper Satellites'), false);
  for (let index = 0; index < RING_LIMIT + 5; index++) {
    measure.record({t: index, type: 'progress', playheadMs: index});
  }
  assert.equal(measure.snapshot().events.length, RING_LIMIT);
  measure.clear();
  assert.equal(measure.snapshot().events.length, 0);
  assert.equal(measure.snapshot().unknown.firstByte, 'unknown');
});

test('delayed headers, body starvation, seek and pause replay with a fake clock', () => {
  const delayed = [
    {t: 0, type: 'request'},
    {t: 400, type: 'headers'},
    {t: 800, type: 'first-byte'},
    {t: 0, type: 'intent', intent: 'play'},
    {t: 50, type: 'waiting', playheadMs: 0},
    {t: 1200, type: 'playing', playheadMs: 0},
    {t: 1600, type: 'first-advance', playheadMs: 400},
    {t: 1600, type: 'progress', playheadMs: 400}
  ];
  assert.deepEqual(accountStalls(delayed), []);
  assert.deepEqual(startupGaps(delayed), {
    requestToHeadersMs: 400,
    firstByteMs: 800,
    firstAdvanceMs: 1600
  });
  const starvation = [
    {t: 0, type: 'intent', intent: 'play'},
    {t: 100, type: 'playing', playheadMs: 0},
    {t: 2000, type: 'progress', playheadMs: 1900},
    {t: 4000, type: 'waiting', playheadMs: 3900},
    {t: 4100, type: 'waiting', playheadMs: 3900},
    {t: 7000, type: 'progress', playheadMs: 3950}
  ];
  assert.deepEqual(accountStalls(starvation), [
    {startMs: 4000, endMs: 7000, durationMs: 3000, outcome: 'resumed'}
  ]);
  const fixture = loadJson(fixturePath);
  assert.deepEqual(accountStalls(fixture.cases.find(entry => entry.name === 'pause').events), []);
  assert.deepEqual(accountStalls(fixture.cases.find(entry => entry.name === 'seek').events), []);
  assert.deepEqual(accountStalls(fixture.cases.find(entry => entry.name === 'skip-during-stall').events), [
    {startMs: 2000, endMs: 2300, durationMs: 300, outcome: 'cancelled'}
  ]);
});

test('synthetic cold and warm baselines match and native traces omit first-byte', () => {
  const fixture = loadJson(fixturePath);
  const baseline = syntheticBaseline(fixture.cases);
  assert.deepEqual(baseline.cold, baseline.warm);
  assert.equal(baseline.cold.find(entry => entry.name === 'repeated-waiting').stalledMs, 750);
  const web = [
    {t: 0, type: 'request'},
    {t: 200, type: 'headers'},
    {t: 350, type: 'first-byte'},
    ...fixture.cases.find(entry => entry.name === 'one-real-stall').events
  ];
  const native = fixture.cases.find(entry => entry.name === 'one-real-stall').events;
  assert.deepEqual(accountStalls(web), accountStalls(native));
  assert.equal(startupGaps(native).firstByteMs, 'unknown');
  assert.equal(startupGaps(web).firstByteMs, 350);
});

test('listener measurement matches the browser module', {skip: skipListener}, async () => {
  const listener = await import('../apps/listener/src/playback-measure.mjs');
  const fixture = loadJson(fixturePath);
  for (const entry of fixture.cases) {
    assert.deepEqual(listener.accountStalls(entry.events), accountStalls(entry.events), entry.name);
  }
  assert.equal(listener.RING_LIMIT, RING_LIMIT);
});
