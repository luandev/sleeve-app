import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {
  DEADLINE_MS,
  RETRY_DELAYS_MS,
  RETRY_LIMIT,
  classifyFailure,
  createPlaybackRecovery
} from '../public/playback-recovery.js';

const root = resolve(import.meta.dirname, '..');
const docPath = resolve(root, 'docs/features/playback-recovery.md');
const listenerPath = resolve(root, 'apps/listener/src/playback-recovery.mjs');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Playback recovery documentation is checked on a full checkout';
const skipListener = !existsSync(listenerPath) && reducedTree && 'Listener recovery module is checked when listener sources are present';

function clock() {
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

function session() {
  const time = clock();
  const resumes = [];
  const terminals = [];
  const recovery = createPlaybackRecovery({
    now: time.now,
    schedule: time.schedule,
    cancel: time.cancel,
    jitter: () => 0,
    onResume: detail => resumes.push(detail),
    onTerminal: snap => terminals.push(snap)
  });
  recovery.select();
  recovery.play();
  recovery.progress(4.2);
  return {time, recovery, resumes, terminals};
}

test('owning document records retry, pause and terminal choices', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of ['#52', '1 s', '3 s', 'Retry', 'Next', 'playhead']) {
    assert.ok(doc.includes(required), `missing ${required}`);
  }
});

test('listener recovery module matches the browser module', {skip: skipListener}, async () => {
  const listener = await import('../apps/listener/src/playback-recovery.mjs');
  assert.equal(listener.RETRY_LIMIT, RETRY_LIMIT);
  assert.deepEqual(listener.RETRY_DELAYS_MS, RETRY_DELAYS_MS);
  const browser = readFileSync(resolve(root, 'public/playback-recovery.js'), 'utf8');
  const native = readFileSync(listenerPath, 'utf8');
  assert.equal(native, browser);
});

test('transient failure retries twice then offers Retry and Next', () => {
  const {time, recovery, resumes, terminals} = session();
  recovery.fail({code: 2, position: 4.2, seekable: true});
  assert.equal(recovery.snapshot().state, 'interrupted');
  time.advance(RETRY_DELAYS_MS[0]);
  assert.equal(resumes.length, 1);
  assert.equal(resumes[0].position, 4.2);
  recovery.fail({code: 'dropped-body', position: 4.2, seekable: true});
  time.advance(RETRY_DELAYS_MS[1]);
  assert.equal(resumes.length, 2);
  recovery.fail({code: 2, position: 4.2, seekable: true});
  assert.equal(recovery.snapshot().state, 'failed');
  assert.deepEqual(recovery.snapshot().actions, ['Retry', 'Next']);
  assert.equal(terminals.length, 1);
  assert.equal(resumes.length, 2);
});

test('pause during retry cancels resume and keeps the saved position', () => {
  const {time, recovery, resumes} = session();
  recovery.fail({code: 'timeout', position: 6.5, seekable: true});
  recovery.pause();
  time.advance(RETRY_DELAYS_MS[0] + 50);
  assert.equal(resumes.length, 0);
  assert.equal(recovery.snapshot().playIntent, false);
  assert.equal(recovery.snapshot().position, 6.5);
  assert.equal(recovery.snapshot().state, 'paused');
});

test('skip, stop and interruption cancel a pending retry', () => {
  for (const action of ['skip', 'stop', 'interrupt']) {
    const {time, recovery, resumes} = session();
    recovery.fail({code: 2, position: 3, seekable: true});
    recovery[action]();
    time.advance(4000);
    assert.equal(resumes.length, 0, action);
  }
});

test('codec and permission failures never retry', () => {
  for (const input of [{code: 3}, {code: 4}, {code: 'unsupported'}, {name: 'NotAllowedError'}]) {
    const {time, recovery, resumes} = session();
    recovery.fail({...input, position: 2, seekable: true});
    time.advance(5000);
    assert.equal(resumes.length, 0, JSON.stringify(input));
    assert.equal(recovery.snapshot().state, 'failed');
    assert.equal(classifyFailure(input).retry, false);
  }
});

test('advancing playhead and natural recovery do not restart', () => {
  const {time, recovery, resumes} = session();
  recovery.waiting();
  recovery.fail({code: 2, advancing: true, position: 5});
  recovery.progress(5.4);
  time.advance(4000);
  assert.equal(resumes.length, 0);
  assert.equal(recovery.snapshot().state, 'playing');
  recovery.fail({natural: true, position: 5.4});
  time.advance(4000);
  assert.equal(resumes.length, 0);
});

test('A to B to A ignores a late retry from the earlier generation', () => {
  const {time, recovery, resumes} = session();
  const first = recovery.generation;
  recovery.fail({code: 2, position: 1.5, seekable: true});
  recovery.skip();
  recovery.progress(0);
  recovery.skip();
  recovery.progress(1.5);
  time.advance(4000);
  assert.equal(resumes.length, 0);
  assert.notEqual(recovery.generation, first);
});

test('explicit retry after the limit resumes the saved position once', () => {
  const {time, recovery, resumes} = session();
  recovery.fail({code: 2, position: 8, seekable: true});
  time.advance(RETRY_DELAYS_MS[0]);
  recovery.fail({code: 2, position: 8, seekable: true});
  time.advance(RETRY_DELAYS_MS[1]);
  recovery.fail({code: 2, position: 8, seekable: true});
  assert.equal(recovery.snapshot().state, 'failed');
  recovery.explicitRetry();
  assert.equal(resumes.at(-1).position, 8);
  assert.equal(resumes.at(-1).explicit, true);
});

test('deadline ends recovery without another resume', () => {
  const {time, recovery, resumes} = session();
  recovery.fail({code: 2, position: 2, seekable: true});
  time.advance(DEADLINE_MS);
  assert.equal(recovery.snapshot().state, 'failed');
  assert.equal(resumes.length, 0);
  recovery.fail({code: 2, position: 2, seekable: true});
  assert.equal(recovery.snapshot().state, 'failed');
});

test('unseekable recovery resumes at the start of the same part', () => {
  const {time, recovery, resumes} = session();
  recovery.fail({code: 2, position: 9, seekable: false});
  time.advance(RETRY_DELAYS_MS[0]);
  assert.equal(resumes[0].position, 0);
  assert.equal(resumes[0].seekable, false);
});
