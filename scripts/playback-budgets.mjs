// Playback budget decisions for matched startup, seek, stall and gap samples.
export const MIN_STARTS = 30;
export const MIN_QUEUE_MS = 30 * 60 * 1000;
export const PROPOSED_STARTUP_DELTA_MS = 100;
export const QUANTILE_METHOD = 'nearest-rank';

export function nearestRank(samples, percentile) {
  if (!Array.isArray(samples) || samples.length === 0) return null;
  if (!Number.isFinite(percentile) || percentile <= 0 || percentile > 100) {
    throw new Error('percentile must be in (0, 100]');
  }
  const sorted = samples.map(value => {
    if (!Number.isFinite(value) || value < 0) throw new Error('samples must be finite and non-negative');
    return value;
  }).sort((a, b) => a - b);
  const rank = Math.ceil((percentile / 100) * sorted.length);
  return sorted[Math.min(sorted.length, Math.max(1, rank)) - 1];
}

export function summarize(samples) {
  if (!Array.isArray(samples) || samples.length === 0) {
    return {count: 0, medianMs: null, p95Ms: null};
  }
  return {
    count: samples.length,
    medianMs: nearestRank(samples, 50),
    p95Ms: nearestRank(samples, 95)
  };
}

function pending(reason) {
  return {status: 'pending', reason};
}

function hold(reason) {
  return {status: 'hold', reason};
}

function accept(reason) {
  return {status: 'accept', reason};
}

export function decideProfile(profile = {}) {
  const surface = profile.surface;
  if (surface === 'android' || surface === 'ios') {
    return pending('missing device measurement');
  }
  if (profile.audibleGap === 'clock-only' || profile.capturedOutput !== true) {
    if (profile.requireAudible === true) {
      return pending('clock progress cannot prove audible gaplessness');
    }
  }
  const cold = profile.coldStarts || [];
  const warm = profile.warmStarts || [];
  if (cold.length < MIN_STARTS || warm.length < MIN_STARTS) {
    return pending('insufficient sample');
  }
  if (profile.queueMs != null && profile.queueMs < MIN_QUEUE_MS) {
    return pending('insufficient sample');
  }
  const limits = profile.limits || {};
  const coldSummary = summarize(cold);
  const warmSummary = summarize(warm);
  if (Number.isFinite(limits.startupP95Ms) && coldSummary.p95Ms > limits.startupP95Ms) {
    return hold('startup p95 exceeds limit');
  }
  if (Number.isFinite(limits.startupP95Ms) && warmSummary.p95Ms > limits.startupP95Ms) {
    return hold('startup p95 exceeds limit');
  }
  if (Number.isFinite(limits.seekP95Ms) && Number.isFinite(profile.seekP95Ms) && profile.seekP95Ms > limits.seekP95Ms) {
    return hold('seek p95 exceeds limit');
  }
  if (Number.isFinite(limits.stallCount) && Number.isFinite(profile.stallCount) && profile.stallCount > limits.stallCount) {
    return hold('unexpected stall');
  }
  if (profile.lostQueuePosition === true || profile.duplicatePlayback === true) {
    return hold('lost queue position or duplicate playback');
  }
  return accept('matched samples within approved limits');
}

export function decideStartupDelta({enrichmentOff = [], enrichmentOn = [], proposedMs = PROPOSED_STARTUP_DELTA_MS} = {}) {
  if (enrichmentOff.length < MIN_STARTS || enrichmentOn.length < MIN_STARTS) {
    return {...pending('insufficient sample'), deltaMs: null, proposedMs};
  }
  const off = summarize(enrichmentOff);
  const on = summarize(enrichmentOn);
  const deltaMs = on.p95Ms - off.p95Ms;
  if (deltaMs > proposedMs) {
    return {...hold('enrichment added more than the proposed startup delta'), deltaMs, proposedMs, off, on};
  }
  return {...accept('proposed 100 ms p95 startup delta holds'), deltaMs, proposedMs, off, on};
}

export function decideBudgets(run = {}) {
  const profiles = Array.isArray(run.profiles) ? run.profiles : [];
  const decisions = profiles.map(profile => ({
    name: profile.name,
    ...decideProfile(profile)
  }));
  const delta = decideStartupDelta(run.startupDelta || {});
  const failing = run.failingTrace ? decideProfile(run.failingTrace) : hold('failing trace missing');
  const device = (run.devices || []).map(deviceProfile => ({
    name: deviceProfile.name,
    ...decideProfile(deviceProfile)
  }));
  const incomplete = decisions.some(item => item.status === 'pending')
    || delta.status === 'pending'
    || device.some(item => item.status === 'pending');
  const failed = decisions.some(item => item.status === 'hold')
    || delta.status === 'hold'
    || failing.status !== 'hold';
  return {
    quantileMethod: QUANTILE_METHOD,
    proposedStartupDeltaMs: PROPOSED_STARTUP_DELTA_MS,
    decisions,
    startupDelta: delta,
    failingTrace: failing,
    devices: device,
    outcome: failed ? 'hold' : incomplete ? 'pending' : 'accept'
  };
}
