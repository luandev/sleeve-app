export const SCHEMA_VERSION: number;
export const STORAGE_KEY: string;
export const OPENER: string;
export const UNCERTAIN: string;

export function libraryFromAlbum(
  album: { id: string; title?: string; artist?: string; year?: number; thumb?: string; artworkId?: string },
  tracks?: { id: string; title: string; duration?: number; durationMs?: number; index?: number; disc?: number; position?: number }[],
): {
  albumId: string;
  title: string | null;
  artist: string | null;
  year: number | null;
  artworkId: string | null;
  tracks: { id: string; title: string; disc: number; position: number; durationMs: number }[];
};

export function createEditionCorrection(options?: {
  saved?: unknown;
  save?: (snapshot: unknown) => void;
}): {
  bind: (input: {
    library: { albumId: string; title?: string | null; artist?: string | null; year?: number | null; artworkId?: string | null; tracks?: unknown[] };
    candidates?: unknown[];
    queue?: unknown[];
  }) => EditionView;
  inspect: (albumId: string) => EditionView;
  close: (albumId: string) => EditionView;
  choose: (albumId: string, releaseId: string) => EditionView;
  reset: (albumId: string) => EditionView;
  applyLate: (albumId: string, response: { revision?: number; version?: number }) => EditionView & { ignored: boolean; reason?: string };
  recoverOffline: (albumId: string) => EditionView;
  hydrate: (snapshot: unknown) => unknown;
  current: (albumId: string) => EditionView;
  snapshot: () => unknown;
  visible: (albumId: string) => EditionView;
};

export type EditionView = {
  albumId: string;
  library: { albumId: string; title: string | null; artist: string | null; year: number | null };
  queue: unknown[];
  version: number;
  inspecting: boolean;
  pressings: { releaseId: string; label: string; year: number | null }[];
  selectedReleaseId: string | null;
  attribution: string;
  uncertain: boolean;
  correctionActive: boolean;
  returnFocus: string;
  plex: { albumId: string; title: string | null; artist: string | null; year: number | null };
};
