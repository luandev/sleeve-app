// Bounded playback recovery. Pause, skip and stop win over retry.
export const RETRY_DELAYS_MS = [1000, 3000];
export const RETRY_LIMIT = 2;
export const DEADLINE_MS = 12000;
export const JITTER_MS = 200;
export const RECOVERY_STATES = [
  'idle',
  'loading',
  'playing',
  'buffering',
  'interrupted',
  'failed',
  'paused'
];

const CODEC_CODES = new Set([3, 4, 'decode', 'unsupported', 'codec', 'missing']);
const PERMISSION_NAMES = new Set(['NotAllowedError', 'permission']);
const TRANSIENT_CODES = new Set([2, 'network', 'timeout', 'dropped-body', 'transient']);

function finiteMs(value) {
  return Number.isFinite(value) && value >= 0 ? value : 0;
}

export function classifyFailure(input = {}) {
  if (input.cancelled || input.intent === 'pause' || input.intent === 'stop' || input.intent === 'skip') {
    return {class: 'cancelled', retry: false, reason: 'Listener intent cancelled recovery.'};
  }
  if (input.advancing === true) {
    return {class: 'advancing', retry: false, reason: 'Playhead is still advancing.'};
  }
  if (input.natural === true) {
    return {class: 'natural', retry: false, reason: 'Slow data recovered without a restart.'};
  }
  const name = input.name || input.errorName || '';
  const code = input.code ?? input.mediaError ?? input.reason;
  if (PERMISSION_NAMES.has(name) || code === 'permission') {
    return {class: 'permission', retry: false, reason: 'Playback needs a listener gesture.'};
  }
  if (CODEC_CODES.has(code) || input.codec === true) {
    return {class: 'codec', retry: false, reason: 'This format cannot be played.'};
  }
  if (TRANSIENT_CODES.has(code) || input.transient === true || code === 1) {
    return {class: 'transient', retry: true, reason: 'The stream was interrupted.'};
  }
  if (input.missing === true || code === 404) {
    return {class: 'codec', retry: false, reason: 'This stream is missing.'};
  }
  return {class: 'transient', retry: true, reason: 'The stream was interrupted.'};
}

export function createPlaybackRecovery(options = {}) {
  const now = typeof options.now === 'function' ? options.now : () => Date.now();
  const schedule = typeof options.schedule === 'function' ? options.schedule : (fn, ms) => setTimeout(fn, ms);
  const cancelTimer = typeof options.cancel === 'function' ? options.cancel : (id) => clearTimeout(id);
  const jitter = typeof options.jitter === 'function' ? options.jitter : () => Math.floor(Math.random() * (JITTER_MS + 1));
  const onResume = typeof options.onResume === 'function' ? options.onResume : () => {};
  const onTerminal = typeof options.onTerminal === 'function' ? options.onTerminal : () => {};
  const listeners = new Set();

  let generation = 0;
  let state = 'idle';
  let playIntent = false;
  let position = 0;
  let retries = 0;
  let startedAt = 0;
  let timer = null;
  let failure = null;
  let seekable = true;

  const snapshot = () => ({
    generation,
    state,
    playIntent,
    position,
    retries,
    retryLimit: RETRY_LIMIT,
    seekable,
    failure,
    actions: state === 'failed' ? ['Retry', 'Next'] : []
  });

  const emit = () => {
    const snap = snapshot();
    for (const listener of listeners) listener(snap);
    return snap;
  };

  const clearTimer = () => {
    if (timer !== null) cancelTimer(timer);
    timer = null;
  };

  const bump = () => {
    generation += 1;
    clearTimer();
    return generation;
  };

  const failClosed = (classified) => {
    clearTimer();
    playIntent = false;
    state = 'failed';
    failure = classified;
    onTerminal(snapshot());
    return emit();
  };

  return {
    snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    get generation() { return generation; },
    select() {
      const token = bump();
      state = 'loading';
      playIntent = true;
      retries = 0;
      startedAt = 0;
      failure = null;
      position = 0;
      emit();
      return token;
    },
    play() {
      playIntent = true;
      if (state === 'failed' || state === 'paused' || state === 'interrupted' || state === 'buffering') state = 'playing';
      else if (state === 'idle') state = 'loading';
      return emit();
    },
    pause() {
      bump();
      playIntent = false;
      if (state !== 'idle') state = 'paused';
      return emit();
    },
    skip() {
      bump();
      playIntent = true;
      state = 'loading';
      retries = 0;
      startedAt = 0;
      failure = null;
      return emit();
    },
    stop() {
      bump();
      playIntent = false;
      state = 'idle';
      retries = 0;
      startedAt = 0;
      failure = null;
      position = 0;
      return emit();
    },
    interrupt() {
      bump();
      playIntent = false;
      if (state !== 'idle') state = 'paused';
      failure = {class: 'cancelled', retry: false, reason: 'Playback was interrupted.'};
      return emit();
    },
    waiting() {
      if (state === 'playing' || state === 'loading') state = 'buffering';
      return emit();
    },
    progress(playhead) {
      position = finiteMs(playhead);
      if (timer !== null && playIntent) {
        clearTimer();
        retries = 0;
        startedAt = 0;
        failure = null;
        state = 'playing';
      } else if (state === 'buffering' || state === 'interrupted' || state === 'loading') {
        state = playIntent ? 'playing' : 'paused';
      }
      return emit();
    },
    fail(input = {}) {
      position = finiteMs(input.position ?? position);
      seekable = input.seekable !== false;
      const classified = classifyFailure({...input, intent: playIntent ? input.intent : 'pause'});
      if (state === 'failed' && !playIntent) return snapshot();
      if (!playIntent || classified.class === 'cancelled') {
        clearTimer();
        if (state !== 'idle') state = 'paused';
        failure = classified.class === 'cancelled' ? classified : failure;
        return emit();
      }
      if (classified.class === 'advancing' || classified.class === 'natural') {
        state = 'playing';
        failure = classified;
        return emit();
      }
      if (!classified.retry) return failClosed(classified);
      if (!startedAt) startedAt = now();
      if (retries >= RETRY_LIMIT || now() - startedAt >= DEADLINE_MS) {
        return failClosed({...classified, retry: false, reason: 'Retry limit reached. Choose Retry or Next.'});
      }
      const token = generation;
      const delay = RETRY_DELAYS_MS[retries] + Math.max(0, jitter(retries) || 0);
      retries += 1;
      state = 'interrupted';
      failure = classified;
      clearTimer();
      timer = schedule(() => {
        timer = null;
        if (token !== generation || !playIntent) return;
        if (now() - startedAt >= DEADLINE_MS) {
          failClosed({class: 'transient', retry: false, reason: 'Retry deadline reached. Choose Retry or Next.'});
          return;
        }
        state = 'loading';
        emit();
        onResume({
          generation: token,
          position: seekable ? position : 0,
          seekable,
          retries
        });
      }, delay);
      return emit();
    },
    explicitRetry() {
      if (state !== 'failed' && state !== 'paused') return snapshot();
      playIntent = true;
      retries = 0;
      startedAt = 0;
      failure = null;
      state = 'loading';
      const token = generation;
      emit();
      onResume({
        generation: token,
        position: seekable ? position : 0,
        seekable,
        retries: 0,
        explicit: true
      });
      return snapshot();
    }
  };
}
