import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReport } from './soak-report.mjs';
import { observeSession, summarize } from './soak-metrics.mjs';

function healthy(seconds = 60) {
  const switches = Array.from({ length: Math.floor(seconds / 45) }, () =>
    ({ selectToAdvanceMs: 300, playToAdvanceMs: 150 }));
  const trace = Array.from({ length: seconds + 1 }, (_, t) => ({
    elapsedMs: t * 1000, mediaMs: (t % 45 % 30) * 1000,
    plays: Math.floor(t / 45) * 2 + (t % 45 >= 30 ? 1 : 0), paused: false,
    handoffs: Math.floor((t + 15) / 45), queueTracks: 3,
    cacheBytes: 4096, covers: 1, jsHeapBytes: 1000000, workers: 0,
  }));
  return {
    schema: 1, surface: 'reference', sourceRevision: 'a'.repeat(40), dirty: false,
    artifactDigest: 'sha256:' + 'b'.repeat(64),
    environment: { physical: false, platform: 'linux', arch: 'x64', browser: '125.0.0.1',
      mode: 'headless-chromium-software', thermal: null, energy: null, audibleFailures: null },
    profile: { viewport: 'desktop', width: 1280, height: 800, network: 'healthy', effects: 'off', duration: seconds === 60 ? 'baseline' : 'warm' },
    frames: seconds * 60, missed: 0, p95FrameMs: 16.7, elapsedMs: seconds * 1000,
    errors: 0, mediaErrors: 0, stalls: 0, stalledMs: 0, zeroMsWaits: 0, fluid: false,
    handoffs: switches.length, switches, contextRequests: 0, peakWorkers: 0, startup: switches[0], trace,
  };
}

test('synthetic runs keep physical, thermal, energy and audible coverage pending', () => {
  const control = healthy(), warm = healthy(600);
  warm.trace.forEach((p, i) => { p.jsHeapBytes += i * 500; });
  warm.environment.privateValue = 'never-include';
  control.trace[0].privateValue = 'never-include';
  const report = buildReport([control, warm]);
  assert.equal(JSON.stringify(report).includes('never-include'), false);
  assert.equal(report.environment.audibleFailures, null);
  assert.deepEqual(report.profiles.map(p => p.stable), ['pending-physical-and-audible', 'pending-physical-and-audible']);
  assert.deepEqual(report.profiles.map(p => p.samples.length), [5, 11]);
  assert.deepEqual(report.profiles.map(p => p.growth.heap), [null, true]);
  assert.equal(report.profiles[1].growth.cache, false);
  assert.equal(report.profiles[0].switchP95Ms, 300);
});

test('reject short traces, dirty sources, wrong identities and physical relabelling', () => {
  for (const corrupt of [
    r => r.trace.pop(), r => r.trace[3].elapsedMs = 1, r => r.trace[5].cacheBytes = null,
    r => r.profile.height = 844, r => r.terminalWait = {}, r => r.environment.physical = true, r => r.environment.audibleFailures = 0,
    r => r.environment.browser = 'unknown', r => r.dirty = true,
    r => r.sourceRevision = 'f'.repeat(40), r => r.artifactDigest = 'sha256:' + 'c'.repeat(64),
    r => r.profile.duration = 'smoke', r => r.elapsedMs = 599999,
  ]) {
    const run = healthy(600);
    corrupt(run);
    assert.throws(() => buildReport([healthy(), run]), /Invalid/);
  }
  assert.throws(() => buildReport([]));
  assert.throws(() => buildReport([healthy(), healthy()]));
});

test('detect playback failures and growth even at 60 fps and between retained checkpoints', () => {
  for (const [reason, corrupt] of [
    ['media-wait', r => r.stalls++],
    ['unexpected-pause', r => r.trace.at(-1).paused = true],
    ['unresolved-wait', r => r.terminalWait = true],
    ['incomplete-timeline', r => r.trace.slice(0, 5).forEach(p => p.elapsedMs = 4500)],
    ['runtime-error', r => r.mediaErrors++],
    ['clock-not-advancing', r => r.trace[7].mediaMs = r.trace[6].mediaMs],
    ['fixture-queue-size', r => r.trace[7].queueTracks++],
    ['cache-budget', r => r.trace[7].cacheBytes = 16 * 1024 * 1024 + 1],
    ['missing-handoff', r => r.handoffs = 0],
    ['missing-handoff', r => r.trace.slice(30, 45).forEach(p => p.plays = 0)],
    ['missing-switch', r => r.switches.pop()],
    ['visual-profile', r => r.profile.effects = 'visuals'],
    ['context-profile', r => r.profile.effects = 'enrichment'],
  ]) {
    const run = healthy();
    corrupt(run);
    run.summary = { disruptions: [], stable: 'pass' };
    const [result] = buildReport([run]).profiles;
    assert.ok(result.disruptions.includes(reason), reason);
    assert.equal(result.stable, 'blocked');
    assert.deepEqual(result.warnings, []);
  }
});

test('apply p95 and missed-frame limits independently from clock disruption', () => {
  const run = healthy();
  run.frames = 99;
  run.missed = 1;
  assert.deepEqual(summarize(run).warnings, ['frame-budget']);
  run.missed = 0;
  run.p95FrameMs = 16.8;
  const decision = summarize(run);
  assert.deepEqual(decision.warnings, ['frame-budget']);
  assert.deepEqual(decision.disruptions, []);
});

test('frame sampling and track-local media accounting survive more than 200 events', async t => {
  const media = Object.assign(new EventTarget(), { currentTime: 0, paused: false });
  let frame;
  const now = { value: 0 };
  t.mock.method(performance, 'now', () => now.value);
  const globals = {
    location: { origin: new URL('../public', import.meta.url).href },
    requestAnimationFrame: fn => { frame = fn; },
    document: { querySelector: id => id === '#audio' ? media : {
      textContent: 'WebGL2', getAttribute: () => 'false', childElementCount: 3,
    } },
    window: {},
  };
  for (const [key, value] of Object.entries(globals)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => old ? Object.defineProperty(globalThis, key, old) : delete globalThis[key]);
  }
  await observeSession();
  for (const ms of [0, 16.7, 33.4, 66.7]) frame(ms);
  const emit = (type, time, seconds) => {
    now.value = time;
    media.currentTime = seconds;
    media.dispatchEvent(new Event(type));
  };
  emit('timeupdate', 500, 0.5);
  emit('waiting', 550, 0.5);
  emit('waiting', 600, 0.5);
  emit('timeupdate', 800, 0.65);
  for (let i = 1; i <= 220; i++) emit('timeupdate', 800 + i * 100, 0.65 + i / 10);
  emit('ended', 25000, 25);
  emit('loadstart', 25000, 0);
  emit('play', 25001, 0);
  emit('waiting', 25001, 0);
  emit('playing', 25500, 0);
  emit('timeupdate', 25600, 0.1);
  assert.equal(window.readSoak().stalls, 1);
  emit('waiting', 25700, 0.1);
  now.value = 26500;
  const result = window.finishSoak();
  assert.equal(result.terminalWait, true);
  assert.equal(result.stalledMs, 250 + 800);
  assert.equal(result.handoffs, 1);
  assert.equal(result.frames, 3);
  assert.equal(result.missed, 1);
  assert.equal(result.p95FrameMs, 33.3);
});
