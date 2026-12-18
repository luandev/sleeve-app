export type Album = {
  id: string;
  title: string;
  artist: string;
  thumb?: string;
  genres?: string[];
  moods?: string[];
  styles?: string[];
  year?: number;
  releaseDate?: string;
  addedAt?: number;
  bpm?: number;
};
export type Track = {
  id: string;
  title: string;
  duration: number;
  index: number;
  disc?: number;
  uri?: string;
};
const configured = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, "");
export const baseURL =
  configured ||
  (typeof window !== "undefined" && window.location?.protocol.startsWith("http")
    ? window.location.origin
    : "");
export function endpoint(path: string) {
  if (!baseURL)
    throw new Error(
      "Set EXPO_PUBLIC_API_URL to the Sleeve server URL before starting the native app.",
    );
  return baseURL + path;
}
export async function api<T>(path: string): Promise<T> {
  const response = await fetch(endpoint(path), {
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok)
    throw new Error(
      `Library request failed (${response.status}). Check the Sleeve server connection.`,
    );
  return response.json();
}
export const artwork = (album: Album) =>
  album.thumb
    ? endpoint("/api/art?path=" + encodeURIComponent(album.thumb))
    : undefined;
