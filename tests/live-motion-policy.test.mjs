import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {
  PLAYER_ID,
  TRANSITION_MS,
  createMotionController,
  resolveMotionPolicy
} from '../context/motion-policy.mjs';

const root = resolve(import.meta.dirname, '..');
const docPath = resolve(root, 'docs/features/live-motion-policy.md');
const listenerModule = resolve(root, 'apps/listener/src/motion-policy.mjs');
const listenerFiles = [
  'apps/listener/src/design.tsx',
  'apps/listener/src/ListeningRoom.tsx',
  'apps/listener/src/MotionPolicy.tsx',
  'apps/listener/src/app/_layout.tsx',
  'apps/listener/src/visual/Atmosphere.tsx',
  'apps/listener/src/visual/Atmosphere.web.tsx'
].map(file => resolve(root, file));
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Live motion policy documentation is checked on a full checkout';
const skipListener = (!existsSync(listenerModule) || listenerFiles.some(file => !existsSync(file))) && reducedTree && 'Listener motion consumers are checked when listener sources are present';

function fakeClock() {
  let now = 0;
  const timers = [];
  return {
    now: () => now,
    schedule(fn, ms) {
      const timer = {fn, at: now + ms};
      timers.push(timer);
      return timer;
    },
    cancel(timer) {
      const index = timers.indexOf(timer);
      if (index >= 0) timers.splice(index, 1);
    },
    pending() {
      return timers.length;
    },
    advance(ms) {
      now += ms;
      const due = timers.filter(timer => timer.at <= now).sort((a, b) => a.at - b.at);
      for (const timer of due) {
        const index = timers.indexOf(timer);
        if (index >= 0) timers.splice(index, 1);
        timer.fn();
      }
    }
  };
}

function readyController(clock = fakeClock()) {
  const controller = createMotionController({
    schedule: clock.schedule,
    cancel: clock.cancel
  });
  controller.mount();
  controller.setListenerMotion(true, true);
  return {controller, clock};
}

test('truth table stays still until motion is explicitly permitted', () => {
  assert.equal(resolveMotionPolicy().reduced, true);
  assert.equal(resolveMotionPolicy({preferencesReady: false, listenerMotion: true, system: 'permitted'}).reason, 'unresolved');
  assert.equal(resolveMotionPolicy({preferencesReady: true, listenerMotion: true, system: 'unresolved'}).reduced, true);
  assert.equal(resolveMotionPolicy({preferencesReady: true, listenerMotion: true, system: 'failed'}).reason, 'failed');
  assert.equal(resolveMotionPolicy({preferencesReady: true, listenerMotion: true, system: 'unavailable'}).reason, 'unavailable');
  assert.equal(resolveMotionPolicy({preferencesReady: true, listenerMotion: true, system: 'reduced'}).reason, 'reduced');
  assert.equal(resolveMotionPolicy({preferencesReady: true, listenerMotion: false, system: 'permitted'}).reason, 'listener');
  const permitted = resolveMotionPolicy({preferencesReady: true, listenerMotion: true, system: 'permitted'});
  assert.equal(permitted.reduced, false);
  assert.equal(permitted.permitted, true);
  assert.equal(permitted.readable, true);
});

test('delayed and failed preference reads keep content readable and the same player', () => {
  const {controller} = readyController();
  const delayed = controller.snapshot();
  assert.equal(delayed.reduced, true);
  assert.equal(delayed.readable, true);
  assert.equal(delayed.playerId, PLAYER_ID);
  const token = controller.beginPreferenceRead();
  controller.openSheet();
  const waiting = controller.snapshot();
  assert.equal(waiting.sheet, 'open');
  assert.equal(waiting.pendingCallbacks, 0);
  assert.equal(waiting.readable, true);
  controller.failPreference(token);
  const failed = controller.snapshot();
  assert.equal(failed.reason, 'failed');
  assert.equal(failed.reduced, true);
  assert.equal(failed.readable, true);
  assert.equal(failed.playerId, PLAYER_ID);
  assert.deepEqual(failed.queue, ['amber-1']);
});

test('reduced motion halfway through a sheet cancels the timer and keeps pause', () => {
  const {controller, clock} = readyController();
  const token = controller.beginPreferenceRead();
  controller.resolvePreference(token, false);
  controller.pauseByUser();
  const opening = controller.openSheet();
  assert.equal(opening.sheet, 'opening');
  assert.equal(opening.pendingCallbacks, 1);
  clock.advance(TRANSITION_MS / 2);
  const reduced = controller.notifySystem(true);
  assert.equal(reduced.sheet, 'open');
  assert.equal(reduced.pendingCallbacks, 0);
  assert.equal(clock.pending(), 0);
  assert.equal(reduced.playerId, PLAYER_ID);
  assert.equal(reduced.pausedByUser, true);
  assert.deepEqual(reduced.queue, ['amber-1']);
  clock.advance(TRANSITION_MS);
  assert.equal(controller.snapshot().sheet, 'open');
  assert.equal(controller.snapshot().pendingCallbacks, 0);
});

test('rapid toggle, stale read and unmount leave no orphan timer', () => {
  const {controller, clock} = readyController();
  const first = controller.beginPreferenceRead();
  controller.resolvePreference(first, false);
  controller.openSheet();
  controller.notifySystem(true);
  controller.notifySystem(false);
  controller.notifySystem(true);
  const settled = controller.snapshot();
  assert.equal(settled.reason, 'reduced');
  assert.equal(settled.pendingCallbacks, 0);
  const stale = controller.beginPreferenceRead();
  controller.notifySystem(false);
  controller.resolvePreference(stale, true);
  assert.equal(controller.snapshot().reason, 'permitted');
  assert.equal(controller.snapshot().ignoredStaleReads, 1);
  controller.openSheet();
  const unmounted = controller.unmount();
  assert.equal(unmounted.subscriptions, 0);
  assert.equal(unmounted.pendingCallbacks, 0);
  assert.equal(clock.pending(), 0);
  controller.resolvePreference(stale, true);
  assert.equal(controller.snapshot().ignoredStaleReads, 2);
});

test('listener policy module matches the shared verify copy', {skip: skipListener}, () => {
  assert.equal(readFileSync(listenerModule, 'utf8'), readFileSync(resolve(root, 'context/motion-policy.mjs'), 'utf8'));
});

test('listener consumers share the provider and start readable', {skip: skipListener}, () => {
  const design = readFileSync(listenerFiles[0], 'utf8');
  const room = readFileSync(listenerFiles[1], 'utf8');
  const provider = readFileSync(listenerFiles[2], 'utf8');
  const layout = readFileSync(listenerFiles[3], 'utf8');
  const atmosphere = readFileSync(listenerFiles[4], 'utf8');
  const atmosphereWeb = readFileSync(listenerFiles[5], 'utf8');
  assert.match(design, /useMotionPolicy/);
  assert.match(design, /new Animated\.Value\(1\)/);
  assert.match(design, /pressed && !reduced \? 0\.98 : 1/);
  assert.doesNotMatch(design, /AccessibilityInfo/);
  assert.match(room, /useMotionPolicy/);
  assert.match(room, /animationType=\{reduced \? "none" : "slide"\}/);
  assert.doesNotMatch(room, /AccessibilityInfo/);
  assert.match(provider, /reduceMotionChanged/);
  assert.match(provider, /sub\.remove\(\)/);
  assert.match(layout, /MotionPolicyProvider/);
  assert.match(atmosphere, /useMotionPolicy/);
  assert.doesNotMatch(atmosphere, /isReduceMotionEnabled/);
  assert.match(atmosphereWeb, /useMotionPolicy/);
  assert.doesNotMatch(atmosphereWeb, /isReduceMotionEnabled/);
});

test('owning document records still startup, live cancel and stale reads', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#80',
    'truth table',
    'unresolved',
    'failed',
    'readable',
    'same player',
    'stale',
    '220 ms',
    'player-amber'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});
