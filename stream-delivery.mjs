// Audio stream admission, timeouts and artwork deferral.
export const MAX_AUDIO_READERS = 2;
export const HEADER_TIMEOUT_MS = 15000;
export const BODY_IDLE_MS = 15000;
export const ARTWORK_WAIT_MS = 250;

export function createStreamDelivery({
  maxReaders = MAX_AUDIO_READERS,
  headerTimeoutMs = HEADER_TIMEOUT_MS,
  bodyIdleMs = BODY_IDLE_MS,
  artworkWaitMs = ARTWORK_WAIT_MS,
  now = () => Date.now()
} = {}) {
  const readers = new Map();
  let nextId = 1;

  function snapshot() {
    return {
      readers: readers.size,
      pressure: readers.size > 0,
      ids: [...readers.keys()]
    };
  }

  function acquire(kind = 'audio') {
    if (kind === 'audio' && readers.size >= maxReaders) {
      const oldest = [...readers.values()].sort((a, b) => a.started - b.started)[0];
      oldest?.abort('superseded');
    }
    const id = nextId++;
    const controller = new AbortController();
    const reader = {
      id,
      kind,
      started: now(),
      controller,
      abort(reason = 'cancelled') {
        if (!controller.signal.aborted) controller.abort(reason);
        readers.delete(id);
      }
    };
    readers.set(id, reader);
    return reader;
  }

  function release(reader) {
    if (!reader) return;
    readers.delete(reader.id);
  }

  async function waitForArtworkSlot() {
    if (readers.size === 0) return {deferred: false, waitedMs: 0, pressure: false};
    const started = now();
    while (readers.size > 0 && now() - started < artworkWaitMs) {
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    return {deferred: true, waitedMs: now() - started, pressure: readers.size > 0};
  }

  return {
    headerTimeoutMs,
    bodyIdleMs,
    artworkWaitMs,
    acquire,
    release,
    snapshot,
    waitForArtworkSlot
  };
}

export function attachIdleTimeout(stream, idleMs, onIdle) {
  let timer = null;
  const arm = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!stream.readableFlowing || stream.isPaused()) {
        arm();
        return;
      }
      onIdle();
    }, idleMs);
    timer.unref?.();
  };
  const clear = () => clearTimeout(timer);
  stream.on('data', arm);
  stream.on('end', clear);
  stream.on('close', clear);
  stream.on('error', clear);
  arm();
  return clear;
}
