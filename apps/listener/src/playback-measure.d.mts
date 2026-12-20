export const RING_LIMIT: number;
export const EVENT_TYPES: string[];
export function redactText(value: unknown): string | null;
export function redactEvent(event?: Record<string, unknown>): Record<string, unknown> | null;
export function accountStalls(events: Array<Record<string, unknown>>): Array<{
  startMs: number;
  endMs: number;
  durationMs: number;
  outcome: string;
}>;
export function stallRatio(stalledMs: number, playingMs: number): {
  status: string;
  ratio: number | string;
  percent: number | string;
  denominatorMs: number;
};
export function replayTimeline(entry: { name?: string; events?: Array<Record<string, unknown>> }): {
  name?: string;
  incidents: Array<{ startMs: number; endMs: number; durationMs: number; outcome: string }>;
  stalledMs: number;
};
export function startupGaps(events: Array<Record<string, unknown>>): {
  requestToHeadersMs: number | string;
  firstByteMs: number | string;
  firstAdvanceMs: number | string;
};
export function syntheticBaseline(cases: Array<{ name?: string; events?: Array<Record<string, unknown>> }>): {
  cold: Array<{ name?: string; incidents: number; stalledMs: number }>;
  warm: Array<{ name?: string; incidents: number; stalledMs: number }>;
};
export type PlaybackMeasureSnapshot = {
  events: Array<Record<string, unknown>>;
  incidents: Array<{ startMs: number; endMs: number; durationMs: number; outcome: string }>;
  stalledMs: number;
  startup: { requestToHeadersMs: number | string; firstByteMs: number | string; firstAdvanceMs: number | string };
  unknown: { firstByte: string; bufferedSeconds: string; nativeFirstByte: string };
  limit: number;
};
export type PlaybackMeasure = {
  record: (event: Record<string, unknown>) => Record<string, unknown> | null;
  snapshot: () => PlaybackMeasureSnapshot;
  subscribe: (listener: () => void) => () => void;
  clear: () => void;
  markUnknown: (signal: string) => void;
  replay: (entry: { name?: string; events?: Array<Record<string, unknown>> }) => ReturnType<typeof replayTimeline>;
};
export function createPlaybackMeasure(options?: { now?: () => number; limit?: number }): PlaybackMeasure;
export const playbackMeasure: PlaybackMeasure;
export function observeMedia(
  audio: {
    addEventListener?: Function;
    removeEventListener?: Function;
    currentTime?: number;
    buffered?: { length: number; end: (index: number) => number };
  } | null,
  measure?: PlaybackMeasure,
  options?: { now?: () => number },
): () => void;
export function observeVisibility(
  page: { addEventListener?: Function; removeEventListener?: Function } | null,
  measure?: PlaybackMeasure,
  options?: { now?: () => number },
): () => void;
