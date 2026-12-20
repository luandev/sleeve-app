export const RETRY_DELAYS_MS: number[];
export const RETRY_LIMIT: number;
export const DEADLINE_MS: number;
export const JITTER_MS: number;
export const RECOVERY_STATES: string[];
export function classifyFailure(input?: Record<string, unknown>): {
  class: string;
  retry: boolean;
  reason: string;
};
export type PlaybackRecoverySnapshot = {
  generation: number;
  state: string;
  playIntent: boolean;
  position: number;
  retries: number;
  retryLimit: number;
  seekable: boolean;
  failure: { class: string; retry: boolean; reason: string } | null;
  actions: string[];
};
export type PlaybackRecovery = {
  snapshot: () => PlaybackRecoverySnapshot;
  subscribe: (listener: (snapshot: PlaybackRecoverySnapshot) => void) => () => void;
  generation: number;
  select: () => number;
  play: () => PlaybackRecoverySnapshot;
  pause: () => PlaybackRecoverySnapshot;
  skip: () => PlaybackRecoverySnapshot;
  stop: () => PlaybackRecoverySnapshot;
  interrupt: () => PlaybackRecoverySnapshot;
  waiting: () => PlaybackRecoverySnapshot;
  progress: (playhead: number) => PlaybackRecoverySnapshot;
  fail: (input?: Record<string, unknown>) => PlaybackRecoverySnapshot;
  explicitRetry: () => PlaybackRecoverySnapshot;
};
export function createPlaybackRecovery(options?: {
  now?: () => number;
  schedule?: (fn: () => void, ms: number) => unknown;
  cancel?: (id: unknown) => void;
  jitter?: (attempt: number) => number;
  onResume?: (detail: {
    generation: number;
    position: number;
    seekable: boolean;
    retries: number;
    explicit?: boolean;
  }) => void;
  onTerminal?: (snapshot: PlaybackRecoverySnapshot) => void;
}): PlaybackRecovery;
