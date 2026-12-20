import type { Album } from "./api";
export type Filters = {
  query: string;
  genre: string;
  mood: string;
  decade: string;
  smart: string;
  sort: string;
};
export function filterAlbums(
  albums: Album[],
  filters: Filters,
  current?: Album,
  history?: string[],
): Album[];
export function facets(albums: Album[], key: "genres" | "moods"): string[];
export function mergeAlbumPages(existing: Album[], incoming: Album[]): Album[];
export type ArtistGroup={key:string;artist:string;albums:Album[];genres:string[]};
export function groupAlbumsByArtist(albums:Album[]):ArtistGroup[];
