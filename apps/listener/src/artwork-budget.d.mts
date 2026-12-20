export const DEFAULT_ARTWORK_BUDGET_BYTES: number;
export const METADATA_LIMIT: number;
export const QUEUE_ALBUM_LIMIT: number;
export function decodedBytes(width: number, height: number): number;
export type ArtworkSnapshot = {
  usedBytes: number;
  limitBytes: number;
  currentKey: string;
  evicted: string[];
  playbackProtected: boolean;
  media: { active: string };
  metadataCount: number;
  queueAlbums: string[];
  entries: {
    key: string;
    width: number;
    height: number;
    bytes: number;
    consumers: string[];
    essential: boolean;
    lastUsed: number;
  }[];
};
export type ArtworkBudget = {
  retain(
    key: string,
    options: {
      width: number;
      height: number;
      consumer: string;
      essential?: boolean;
    },
  ): ArtworkSnapshot;
  release(key: string, consumer?: string): ArtworkSnapshot;
  has(key: string): boolean;
  setCurrent(key: string): ArtworkSnapshot;
  pressure(): ArtworkSnapshot;
  retainMetadata(id: string, value: unknown): ArtworkSnapshot;
  retainQueue(albumId: string, tracks: unknown[]): ArtworkSnapshot;
  retainMedia(id: string): ArtworkSnapshot;
  subscribe(listener: (snap: ArtworkSnapshot) => void): () => void;
  snapshot(): ArtworkSnapshot;
};
export function createArtworkBudget(options?: {
  limitBytes?: number;
}): ArtworkBudget;
export const artworkBudget: ArtworkBudget;
