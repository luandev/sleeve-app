// Local playback measurement. Diagnostics stay redacted and bounded.
export const RING_LIMIT = 200;
export const EVENT_TYPES = [
  'request',
  'headers',
  'first-byte',
  'first-advance',
  'seek',
  'stall',
  'handoff',
  'intent',
  'playing',
  'waiting',
  'progress',
  'pause',
  'skip',
  'visibility',
  'error',
  'clear'
];
const ALLOWED_TYPES = new Set(EVENT_TYPES);
const ALLOWED_INTENTS = new Set(['play', 'pause', 'seek', 'skip']);
const PRIVATE = /https?:|file:|\/library\/|\/api\/|token|password|[A-Za-z]:\\|\\\\/i;

function monoNow() {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return Math.round(performance.now());
  }
  return Date.now();
}

function integerMs(value) {
  return Number.isInteger(value) && value >= 0 ? value : null;
}

export function redactText(value) {
  if (value == null) return null;
  const text = String(value);
  if (!text || PRIVATE.test(text)) return null;
  return text.slice(0, 80);
}

export function redactEvent(event = {}) {
  const type = ALLOWED_TYPES.has(event.type) ? event.type : null;
  if (!type) return null;
  const recorded = {
    t: integerMs(event.t) ?? monoNow(),
    type
  };
  if (ALLOWED_INTENTS.has(event.intent)) recorded.intent = event.intent;
  const playheadMs = integerMs(event.playheadMs);
  if (playheadMs != null) recorded.playheadMs = playheadMs;
  const generation = integerMs(event.generation);
  if (generation != null) recorded.generation = generation;
  const monoMs = integerMs(event.monoMs);
  if (monoMs != null) recorded.monoMs = monoMs;
  if (event.outcome === 'resumed' || event.outcome === 'cancelled') recorded.outcome = event.outcome;
  if (event.signal === 'unknown') recorded.signal = 'unknown';
  const durationMs = integerMs(event.durationMs);
  if (durationMs != null) recorded.durationMs = durationMs;
  const bufferedMs = integerMs(event.bufferedMs);
  if (bufferedMs != null) recorded.bufferedMs = bufferedMs;
  return recorded;
}

export function startupGaps(events) {
  let request = null;
  let headers = null;
  let firstByte = null;
  let firstAdvance = null;
  for (const event of events) {
    if (event.type === 'request' && request == null) request = event.t;
    if (event.type === 'headers' && headers == null) headers = event.t;
    if (event.type === 'first-byte' && firstByte == null) firstByte = event.t;
    if (event.type === 'first-advance' && firstAdvance == null) firstAdvance = event.t;
  }
  const gap = (start, end) => (start == null || end == null ? 'unknown' : end - start);
  return {
    requestToHeadersMs: gap(request, headers),
    firstByteMs: gap(request, firstByte),
    firstAdvanceMs: gap(request, firstAdvance)
  };
}

export function syntheticBaseline(cases) {
  const replay = () => cases.map(entry => {
    const result = replayTimeline(entry);
    return {name: entry.name, incidents: result.incidents.length, stalledMs: result.stalledMs};
  });
  return {cold: replay(), warm: replay()};
}

export function accountStalls(events) {
  const incidents = [];
  let intent = null;
  let seeking = false;
  let lastPlayhead = null;
  let advanced = false;
  let open = null;
  let now = 0;

  const close = (outcome) => {
    if (!open) return;
    incidents.push({
      startMs: open.startMs,
      endMs: now,
      durationMs: now - open.startMs,
      outcome
    });
    open = null;
  };

  const notePlayhead = (event, {discontinuity = false} = {}) => {
    if (event.playheadMs == null) {
      if (discontinuity) advanced = false;
      return false;
    }
    if (discontinuity || lastPlayhead == null) {
      lastPlayhead = event.playheadMs;
      advanced = false;
      return false;
    }
    if (event.playheadMs > lastPlayhead) {
      lastPlayhead = event.playheadMs;
      advanced = true;
      return true;
    }
    lastPlayhead = event.playheadMs;
    return false;
  };

  for (const event of events) {
    now = event.t;
    if (event.type === 'intent') {
      if (event.intent === 'pause' || event.intent === 'skip') {
        intent = event.intent;
        seeking = false;
        advanced = false;
        close('cancelled');
      } else if (event.intent === 'seek') {
        seeking = true;
        close('cancelled');
        notePlayhead(event, {discontinuity: true});
      } else if (event.intent === 'play') {
        intent = 'play';
      }
      continue;
    }
    if (event.type === 'pause') {
      intent = 'pause';
      seeking = false;
      advanced = false;
      notePlayhead(event);
      close('cancelled');
      continue;
    }
    if (event.type === 'seek') {
      seeking = true;
      close('cancelled');
      notePlayhead(event, {discontinuity: true});
      continue;
    }
    if (event.type === 'skip') {
      intent = 'skip';
      seeking = false;
      advanced = false;
      notePlayhead(event, {discontinuity: true});
      close('cancelled');
      continue;
    }
    if (event.type === 'playing' || event.type === 'progress' || event.type === 'first-advance') {
      if (intent == null) intent = 'play';
      const moved = notePlayhead(event);
      if (seeking && moved) seeking = false;
      if (moved) close('resumed');
      continue;
    }
    if (event.type === 'waiting') {
      notePlayhead(event);
      const eligible = advanced && intent === 'play' && !seeking;
      if (eligible && !open) open = {startMs: now};
    }
  }
  if (open) close('cancelled');
  return incidents;
}

export function stallRatio(stalledMs, playingMs) {
  const denominatorMs = playingMs + stalledMs;
  if (denominatorMs === 0) return {status: 'unknown', ratio: 'unknown', percent: 'unknown', denominatorMs};
  const ratio = stalledMs / denominatorMs;
  return {status: 'known', ratio, percent: ratio * 100, denominatorMs};
}

export function replayTimeline(entry) {
  const incidents = accountStalls(entry.events || []);
  const stalledMs = incidents.reduce((sum, incident) => sum + incident.durationMs, 0);
  return {name: entry.name, incidents, stalledMs};
}

export function createPlaybackMeasure({now = monoNow, limit = RING_LIMIT} = {}) {
  const listeners = new Set();
  let events = [];
  let cached = null;
  let intent = 'pause';
  let seeking = false;
  let advanced = false;
  let lastPlayhead = null;
  let openStall = null;
  let firstAdvance = false;
  const unknown = {
    firstByte: 'unknown',
    bufferedSeconds: 'unknown',
    nativeFirstByte: 'unknown'
  };

  const emit = () => {
    cached = null;
    for (const listener of listeners) listener();
  };

  const snapshot = () => {
    if (!cached) {
      const incidents = accountStalls(events.filter(event => (
        event.type === 'intent' || event.type === 'playing' || event.type === 'waiting' ||
        event.type === 'progress' || event.type === 'pause' || event.type === 'seek' ||
        event.type === 'skip' || event.type === 'first-advance'
      )));
      cached = {
        events: events.slice(),
        incidents,
        stalledMs: incidents.reduce((sum, incident) => sum + incident.durationMs, 0),
        startup: startupGaps(events),
        unknown: {...unknown},
        limit
      };
    }
    return cached;
  };

  const record = (event) => {
    const recorded = redactEvent({...event, t: event?.t ?? now()});
    if (!recorded) return null;
    events.push(recorded);
    if (events.length > limit) events = events.slice(events.length - limit);
    if (recorded.type === 'intent' && recorded.intent) intent = recorded.intent;
    if (recorded.type === 'pause') intent = 'pause';
    if (recorded.type === 'seek' || recorded.intent === 'seek') seeking = true;
    if (recorded.type === 'first-byte') unknown.firstByte = 'known';
    if (recorded.bufferedMs != null) unknown.bufferedSeconds = 'known';
    if (recorded.playheadMs != null) {
      if (lastPlayhead != null && recorded.playheadMs > lastPlayhead) {
        advanced = true;
        seeking = false;
        if (!firstAdvance) {
          firstAdvance = true;
          if (recorded.type !== 'first-advance') {
            events.push(redactEvent({t: recorded.t, type: 'first-advance', playheadMs: recorded.playheadMs}));
            if (events.length > limit) events = events.slice(events.length - limit);
          }
        }
        if (openStall) {
          events.push(redactEvent({
            t: recorded.t,
            type: 'stall',
            durationMs: recorded.t - openStall,
            outcome: 'resumed'
          }));
          openStall = null;
        }
      }
      lastPlayhead = recorded.playheadMs;
    }
    if (recorded.type === 'waiting' && advanced && intent === 'play' && !seeking && openStall == null) {
      openStall = recorded.t;
    }
    if (recorded.type === 'pause' || recorded.type === 'skip' || recorded.intent === 'pause') {
      if (openStall) {
        events.push(redactEvent({
          t: recorded.t,
          type: 'stall',
          durationMs: recorded.t - openStall,
          outcome: 'cancelled'
        }));
        openStall = null;
      }
      advanced = false;
    }
    emit();
    return recorded;
  };

  return {
    record,
    snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    clear() {
      events = [];
      intent = 'pause';
      seeking = false;
      advanced = false;
      lastPlayhead = null;
      openStall = null;
      firstAdvance = false;
      unknown.firstByte = 'unknown';
      unknown.bufferedSeconds = 'unknown';
      unknown.nativeFirstByte = 'unknown';
      emit();
    },
    markUnknown(signal) {
      if (signal in unknown) unknown[signal] = 'unknown';
      emit();
    },
    replay(entry) {
      return replayTimeline(entry);
    }
  };
}

export const playbackMeasure = createPlaybackMeasure();

export function observeMedia(audio, measure = playbackMeasure, {now = monoNow} = {}) {
  if (!audio || typeof audio.addEventListener !== 'function') return () => {};
  const playhead = () => Math.max(0, Math.round((audio.currentTime || 0) * 1000));
  const bind = (type, handler) => {
    audio.addEventListener(type, handler);
    return () => audio.removeEventListener(type, handler);
  };
  const bufferedMs = () => {
    if (!audio.buffered || !audio.buffered.length) return null;
    try {
      const end = audio.buffered.end(audio.buffered.length - 1);
      return Math.max(0, Math.round((end - (audio.currentTime || 0)) * 1000));
    } catch {
      return null;
    }
  };
  const unbind = [
    bind('play', () => measure.record({t: now(), type: 'intent', intent: 'play', playheadMs: playhead()})),
    bind('playing', () => measure.record({t: now(), type: 'playing', playheadMs: playhead()})),
    bind('waiting', () => measure.record({t: now(), type: 'waiting', playheadMs: playhead()})),
    bind('pause', () => measure.record({t: now(), type: 'pause', intent: 'pause', playheadMs: playhead()})),
    bind('seeking', () => measure.record({t: now(), type: 'seek', intent: 'seek', playheadMs: playhead()})),
    bind('loadeddata', () => measure.record({t: now(), type: 'first-byte', playheadMs: playhead()})),
    bind('timeupdate', () => {
      const event = {t: now(), type: 'progress', playheadMs: playhead()};
      const buffered = bufferedMs();
      if (buffered != null) event.bufferedMs = buffered;
      measure.record(event);
    }),
    bind('ended', () => measure.record({t: now(), type: 'handoff', playheadMs: playhead()})),
    bind('error', () => measure.record({t: now(), type: 'error', signal: 'unknown'}))
  ];
  return () => {
    for (const stop of unbind) stop();
  };
}

export function observeVisibility(page, measure = playbackMeasure, {now = monoNow} = {}) {
  if (!page || typeof page.addEventListener !== 'function') return () => {};
  const handler = () => measure.record({t: now(), type: 'visibility'});
  page.addEventListener('visibilitychange', handler);
  return () => page.removeEventListener('visibilitychange', handler);
}
