import { appLog } from "./appLog";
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
export async function api<T>(path: string, options?: { signal?: AbortSignal }): Promise<T> {
  const started = Date.now();
  const route = path.split("?")[0].endsWith("/tracks") ? "tracks" : path.split(/[/?]/)[2];
  let status: number | undefined;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  const onAbort = () => controller.abort();
  if (options?.signal) {
    if (options.signal.aborted) controller.abort();
    else options.signal.addEventListener("abort", onAbort, { once: true });
  }
  try {
    const response = await fetch(endpoint(path), { signal: controller.signal });
    status = response.status;
    if (!response.ok)
      throw new Error(
        `Library request failed (${response.status}). Check the Sleeve server connection.`,
      );
    return await response.json();
  } catch (error) {
    if (!options?.signal?.aborted) {
      appLog.record(controller.signal.aborted ? "timeout" : error instanceof SyntaxError ? "decode" : "request",
        {error, route, status, elapsed: Date.now() - started});
    }
    throw error;
  } finally {
    clearTimeout(timeout);
    options?.signal?.removeEventListener("abort", onAbort);
  }
}
export const artwork = (album: Album) =>
  album.thumb
    ? endpoint("/api/art?path=" + encodeURIComponent(album.thumb))
    : undefined;
