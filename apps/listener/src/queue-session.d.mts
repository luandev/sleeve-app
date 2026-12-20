import type { Album, Track } from "./api";
export const QUEUE_STATES: string[];
export const QUEUE_ALBUM_LIMIT: number;
export type QueueEntry = { album: Album; track: Track };
export type QueueSnapshot = {
  generation: number;
  state: string;
  owner: string | null;
  successor: string | null;
  playIntent: boolean;
  entries: QueueEntry[];
  albumCount: number;
};
export function boundEntries(
  entries: QueueEntry[],
  currentIndex?: number,
  albumLimit?: number,
): QueueEntry[];
export function createQueueSession(): {
  snapshot: () => QueueSnapshot;
  readonly generation: number;
  accept: (token: number) => boolean;
  select: (albumId?: string) => number;
  append: (albumId?: string) => number;
  cancelSuccessor: () => number;
  stop: () => number;
  pause: () => QueueSnapshot;
  play: () => QueueSnapshot;
  seek: () => QueueSnapshot;
  overlap: () => QueueSnapshot;
  retry: () => QueueSnapshot;
  commit: (
    token: number,
    nextEntries: QueueEntry[],
    options?: { append?: boolean; currentIndex?: number },
  ) => boolean;
  ended: (token: number, nextIndex: number) => boolean;
};
