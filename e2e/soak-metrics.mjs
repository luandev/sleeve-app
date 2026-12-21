import { DEFAULT_ARTWORK_BUDGET_BYTES } from '../public/artwork-budget.js';

// Serialized into the isolated Chromium page. Never retain track IDs, media URLs or sample bytes.
export async function observeSession() {
  const { artworkBudget } = await import(location.origin + '/artwork-budget.js');
  const { accountStalls, observeMedia } = await import(location.origin + '/playback-measure.js');
  const media = document.querySelector('#audio');
  const started = performance.now();
  const elapsed = () => Math.round(performance.now() - started);
  let frames = 0, missed = 0, previous = null;
  const intervals = new Uint32Array(10001);
  function frame(time) {
    if (previous !== null) {
      const ms = time - previous;
      intervals[Math.min(intervals.length - 1, Math.round(ms * 10))]++;
      frames++;
      missed += Math.max(0, Math.round(ms * 60 / 1000) - 1);
    }
    previous = time;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  let handoffs = 0, mediaErrors = 0, plays = 0;
  media.addEventListener('ended', () => handoffs++);
  media.addEventListener('error', () => mediaErrors++);
  media.addEventListener('play', () => plays++);
  // Each explicit load starts a new timeline. Never charge a new track's startup wait
  // to the previous track and never lose a long session to the diagnostic ring limit.
  const events = [{ type: 'playing', t: elapsed(), playheadMs: Math.round(media.currentTime * 1000) }];
  let stalls = 0, stalledMs = 0, zeroMsWaits = 0;
  function settle() {
    const incidents = accountStalls(events);
    for (const incident of incidents) {
      if (!incident.durationMs) {
        zeroMsWaits++;
        continue;
      }
      stalls++;
      stalledMs += incident.durationMs;
    }
    events.length = 0;
  }
  media.addEventListener('loadstart', settle);
  observeMedia(media, { record: event => events.push(event) }, { now: elapsed });
  window.readSoak = () => {
    const budget = artworkBudget.snapshot();
    return {
      elapsedMs: elapsed(), mediaMs: Math.round(media.currentTime * 1000),
      plays, paused: media.paused, handoffs, stalls: stalls + accountStalls(events).filter(i => i.durationMs > 0).length,
      queueTracks: document.querySelector('#queue').childElementCount,
      cacheBytes: budget.usedBytes, covers: budget.entries.length,
    };
  };
  window.finishSoak = () => {
    settle();
    let remaining = Math.ceil(frames * 0.95);
    const bucket = intervals.findIndex(count => (remaining -= count) <= 0);
    return {
      elapsedMs: elapsed(), frames, missed, p95FrameMs: frames ? bucket / 10 : null,
      handoffs, mediaErrors, stalls, stalledMs, zeroMsWaits,
      fluid: document.querySelector('#engineStatus').textContent.includes('WebGL2') &&
        document.querySelector('#motion').getAttribute('aria-pressed') === 'false',
    };
  };
}

export function summarize(run) {
  const { trace, profile } = run;
  const disruptions = [], warnings = [];
  const peak = field => Math.max(...trace.map(point => point[field]));
  const missedPct = run.frames ? run.missed / (run.missed + run.frames) * 100 : null;
  if (!run.frames || run.p95FrameMs > 16.7 || missedPct >= 1) warnings.push('frame-budget');
  if (run.errors || run.mediaErrors) disruptions.push('runtime-error');
  if (run.stalls) disruptions.push('media-wait');
  if (trace.some((point, i) => {
    const prev = trace[i - 1];
    return prev && prev.plays === point.plays && point.mediaMs <= prev.mediaMs &&
      point.elapsedMs - prev.elapsedMs >= 500;
  })) disruptions.push('clock-not-advancing');
  if (trace.some(point => point.queueTracks !== 3)) disruptions.push('fixture-queue-size');
  if (peak('cacheBytes') > DEFAULT_ARTWORK_BUDGET_BYTES) disruptions.push('cache-budget');
  if (profile.duration !== 'smoke' && !run.handoffs) disruptions.push('missing-handoff');
  if (profile.duration !== 'smoke' && !run.switches.length) disruptions.push('missing-switch');
  if (run.fluid !== ['visuals', 'both'].includes(profile.effects)) disruptions.push('visual-profile');
  if (!!run.contextRequests !== ['enrichment', 'both'].includes(profile.effects)) disruptions.push('context-profile');
  return {
    disruptions, warnings, elapsedMs: run.elapsedMs, p95FrameMs: run.p95FrameMs,
    missedPct: missedPct === null ? null : Number(missedPct.toFixed(3)),
    peakCacheBytes: peak('cacheBytes'), peakQueueTracks: peak('queueTracks'),
    peakHeapBytes: peak('jsHeapBytes'), heapDeltaBytes: trace.at(-1).jsHeapBytes - trace[0].jsHeapBytes,
    handoffs: run.handoffs, switches: run.switches.length, stalls: run.stalls,
    stable: disruptions.length ? 'blocked' : 'pending-physical-and-audible',
  };
}
