export type Disc = Readonly<{ albumId: string; artwork: string | null }>;
type Playback = Readonly<{ revision: number; disc: Disc | null; playing: boolean }>;
type Phase = 'hidden' | 'extending' | 'spinning' | 'coasting' | 'still' | 'retracting';
type Timer = Readonly<{ token: number; due: number }>;
export type VinylState = Readonly<{
  phase: Phase;
  displayed: Disc | null;
  latest: Playback;
  reducedMotion: boolean;
  sequence: number;
  timer: Timer | null;
}>;
export type VinylEvent =
  | { type: 'playback'; snapshot: Playback }
  | { type: 'motion'; reduced: boolean }
  | { type: 'complete'; token: number };

export const initialVinylState: VinylState = {
  phase: 'hidden', displayed: null, latest: { revision: -1, disc: null, playing: false },
  reducedMotion: false, sequence: 0, timer: null,
};

const duration = { extending: 360, coasting: 450, retracting: 280 };

function enter(state: VinylState, phase: Phase, displayed: Disc | null, now: number): VinylState {
  const sequence = state.sequence + 1;
  const ms = phase in duration ? duration[phase as keyof typeof duration] : 0;
  return { ...state, phase, displayed, sequence, timer: ms ? { token: sequence, due: now + ms } : null };
}

function reveal(state: VinylState, now: number) {
  return state.latest.disc
    ? enter(state, state.reducedMotion || !state.latest.playing ? 'still' : 'extending', state.latest.disc, now)
    : enter(state, 'hidden', null, now);
}

function reconcile(state: VinylState, now: number): VinylState {
  const { displayed, latest, phase } = state;
  if (state.reducedMotion || !displayed) return reveal(state, now);
  if (phase === 'retracting') return state;
  if (displayed.albumId !== latest.disc?.albumId) return enter(state, 'retracting', displayed, now);

  const updated = { ...state, displayed: latest.disc };
  if (phase === 'extending') return updated;
  if (latest.playing && phase !== 'spinning') return enter(updated, 'spinning', latest.disc, now);
  if (!latest.playing && phase === 'spinning') return enter(updated, 'coasting', latest.disc, now);
  return updated;
}

/** Pure reducer. Callers supply monotonic milliseconds and schedule the returned timer. */
export function transitionVinyl(state: VinylState, event: VinylEvent, now: number): VinylState {
  switch (event.type) {
    case 'playback':
      if (event.snapshot.revision <= state.latest.revision) return state;
      return reconcile({ ...state, latest: event.snapshot }, now);
    case 'motion':
      if (event.reduced === state.reducedMotion) return state;
      return reconcile({ ...state, reducedMotion: event.reduced }, now);
    case 'complete':
      if (!state.timer || state.timer.token !== event.token || now < state.timer.due) return state;
      switch (state.phase) {
        case 'extending': return enter(state, state.latest.playing ? 'spinning' : 'still', state.displayed, now);
        case 'coasting': return enter(state, 'still', state.displayed, now);
        case 'retracting': return reveal(state, now);
        default: return state;
      }
  }
}
