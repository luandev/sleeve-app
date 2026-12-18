import type { Album } from "./api";
export function successorBoundary(
  entries: { album: Album }[],
  currentIndex: number,
): number;
export function albumPicks(
  albums: Album[],
  entries: { album: Album }[],
  current?: Album,
): { album: Album; score: number;reasons:string[] }[];
