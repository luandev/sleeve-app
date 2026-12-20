import type { Album } from "./api";

export function nextGeneration(current: number): number;
export function acceptGeneration(
  currentGeneration: number,
  pageGeneration?: number | string | null,
): boolean;
export function uniqueAlbums(albums: Album[]): Album[];
export function nearestFallback(
  selected: Album | null | undefined,
  remaining: Album[],
): string | null;
export function reconcileRefresh(input: {
  query?: string;
  selectedId?: string | null;
  playingId?: string | null;
  playbackIntent?: string | null;
  previousAlbums?: Album[];
  incomingAlbums?: Album[];
  rowState?: Record<string, string>;
  currentGeneration?: number;
  pageGeneration?: number | string | null;
  availableIds?: Set<string> | null;
}): {
  accepted: boolean;
  late: boolean;
  query: string;
  albums: Album[];
  selectedId: string | null;
  missing: boolean;
  removedId: string | null;
  playbackIntent: string | null;
  playingId: string | null;
  focusFallback: string | null;
  substituteId: null;
  restoredState: string | null;
  available: boolean;
};
export function markQueueAvailability<T extends { id?: string; album?: { id: string } }>(
  entries: T[],
  availableIds?: Set<string> | null,
): Array<T & { available: boolean; substituteId: null }>;
