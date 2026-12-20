export const TRANSITION_MS = 220;
export const PLAYER_ID = 'player-amber';

const still = (reason) => Object.freeze({
  reduced: true,
  permitted: false,
  reason,
  readable: true
});

/**
 * @param {{
 *   system?: string,
 *   listenerMotion?: boolean | string,
 *   preferencesReady?: boolean
 * }} [input]
 */
export function resolveMotionPolicy({
  system = 'unresolved',
  listenerMotion = 'unresolved',
  preferencesReady = false
} = {}) {
  if (!preferencesReady || listenerMotion === 'unresolved' || system === 'unresolved') {
    return still('unresolved');
  }
  if (system === 'failed' || system === 'unavailable') return still(system);
  if (system === 'reduced') return still('reduced');
  if (listenerMotion !== true) return still('listener');
  if (system !== 'permitted') return still('unavailable');
  return Object.freeze({
    reduced: false,
    permitted: true,
    reason: 'permitted',
    readable: true
  });
}

export function createMotionController({
  playerId = PLAYER_ID,
  transitionMs = TRANSITION_MS,
  schedule = (fn, ms) => setTimeout(fn, ms),
  cancel = (id) => clearTimeout(id)
} = {}) {
  let readGeneration = 0;
  let transitionGeneration = 0;
  let system = 'unresolved';
  let listenerMotion = 'unresolved';
  let preferencesReady = false;
  let sheet = 'closed';
  let pending = null;
  let pendingCount = 0;
  let pausedByUser = false;
  const queue = ['amber-1'];
  let subscriptions = 0;
  let mounted = false;
  let ignoredStaleReads = 0;

  const policy = () => resolveMotionPolicy({system, listenerMotion, preferencesReady});

  const snapshot = () => ({
    ...policy(),
    sheet,
    pendingCallbacks: pendingCount,
    playerId,
    pausedByUser,
    queue: [...queue],
    subscriptions,
    mounted,
    ignoredStaleReads
  });

  const clearTimer = () => {
    if (pending != null) {
      cancel(pending);
      pending = null;
    }
    pendingCount = 0;
  };

  const commitStill = () => {
    transitionGeneration += 1;
    clearTimer();
    if (sheet === 'opening') sheet = 'open';
  };

  const applyPolicy = () => {
    if (policy().reduced) commitStill();
    return snapshot();
  };

  return {
    snapshot,
    mount() {
      mounted = true;
      subscriptions = 1;
      return snapshot();
    },
    unmount() {
      readGeneration += 1;
      commitStill();
      subscriptions = 0;
      mounted = false;
      return snapshot();
    },
    beginPreferenceRead() {
      readGeneration += 1;
      return readGeneration;
    },
    resolvePreference(token, reduced) {
      if (!mounted || token !== readGeneration) {
        ignoredStaleReads += 1;
        return snapshot();
      }
      system = reduced ? 'reduced' : 'permitted';
      return applyPolicy();
    },
    failPreference(token) {
      if (!mounted || token !== readGeneration) {
        ignoredStaleReads += 1;
        return snapshot();
      }
      system = 'failed';
      return applyPolicy();
    },
    setListenerMotion(value, ready = true) {
      listenerMotion = value;
      preferencesReady = ready;
      return applyPolicy();
    },
    notifySystem(reduced) {
      readGeneration += 1;
      system = reduced ? 'reduced' : 'permitted';
      return applyPolicy();
    },
    openSheet() {
      clearTimer();
      if (policy().reduced) {
        sheet = 'open';
        return snapshot();
      }
      sheet = 'opening';
      pendingCount = 1;
      const token = ++transitionGeneration;
      pending = schedule(() => {
        if (!mounted || token !== transitionGeneration) return;
        pending = null;
        pendingCount = 0;
        sheet = 'open';
      }, transitionMs);
      return snapshot();
    },
    pauseByUser() {
      pausedByUser = true;
      return snapshot();
    }
  };
}
