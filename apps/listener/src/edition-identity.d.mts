export const DURATION_TOLERANCE_MS: number;
export const IDENTIFIER_HIERARCHY: string[];
export const WITHHELD_LINKS: string[];
export function normalizeText(value: unknown): string;
export type EditionTrack = {
  id: string;
  title: string;
  disc: number;
  position: number;
  durationMs: number;
};
export type EditionLibrary = {
  albumId: string;
  title?: string;
  artist?: string;
  year?: number | null;
  releaseId?: string;
  artworkId?: string;
  tracks: EditionTrack[];
};
export type EditionCandidate = {
  releaseId: string;
  title?: string;
  year?: number | null;
  artworkId?: string;
  tracks: EditionTrack[];
};
export type EditionInput = {
  library: EditionLibrary;
  candidates: EditionCandidate[];
};
export type RecordingConfidence = {
  libraryTrackId: string;
  recordingId: string | null;
  confidence: string;
  reason: string;
};
export type EditionResult = {
  libraryAlbumId: string;
  decision: string;
  confirmedReleaseId: string | null;
  releaseConfidence: string;
  recordingConfidence: RecordingConfidence[];
  reasons: string[];
  withheld: string[];
  conflictField: string | null;
  revision: number;
  library: {
    albumId: string;
    title: string | null;
    artist: string | null;
    year: number | null;
    artworkId: string | null;
  };
};
export function genreFallback(input?: {albumGenre?: string | null; artistGenre?: string | null}): {
  genre: string | null;
  source: string;
  labelled: boolean;
};
export function resolveEdition(input: EditionInput, revision?: number): EditionResult;
export function createEditionStore(): {
  resolve: (input: EditionInput) => EditionResult;
  correct: (albumId: string, releaseId: string, input?: EditionInput) => EditionResult;
  undo: (albumId: string) => EditionResult;
  reset: (albumId: string) => EditionResult;
  current: (albumId: string) => {input: EditionInput; result: EditionResult} | null;
};
