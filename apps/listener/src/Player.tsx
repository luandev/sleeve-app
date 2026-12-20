import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { setAudioModeAsync } from "expo-audio";
import { Album, Track, api, artwork, endpoint } from "./api";
import { successorBoundary } from "./trail.mjs";
import { artworkBudget } from "./artwork-budget.mjs";
import { useTransport } from "./useTransport";
import { usePreferences } from "./Preferences";
type Entry = { album: Album; track: Track };
function useSession() {
  const preferences = usePreferences();
  const { setData } = preferences;
  const { playlist, status, crossfadeSupported, setVolume } = useTransport(
    preferences.data.options.crossfade,
  );
  useEffect(() => {
    setVolume(preferences.data.options.volume);
  }, [setVolume, preferences.data.options.volume]);
  const [entries, setEntries] = useState<Entry[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const generation = useRef(0);
  const mode = useRef<Promise<void> | null>(null);
  useEffect(() => {
    mode.current = setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: "doNotMix",
    });
    mode.current.catch((e) => setError(String(e)));
  }, []);
  const current = entries[status.currentIndex];
  useEffect(() => {
    if (!current) return;
    setData((d) =>
      d.history.includes(current.album.id)
        ? d
        : { ...d, history: [...d.history, current.album.id].slice(-300) },
    );
  }, [current, setData]);
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.addEventListener !== "function"
    )
      return;
    const error = (event: Event) =>
      setError((event as CustomEvent<string>).detail);
    window.addEventListener("sleeve:audio-error", error);
    return () => window.removeEventListener("sleeve:audio-error", error);
  }, []);
  useEffect(() => {
    if (current)
      playlist.updateLockScreenMetadata({
        title: current.track.title,
        artist: current.album.artist,
        albumTitle: current.album.title,
        artworkUrl: artwork(current.album),
      });
  }, [current, playlist]);
  async function load(album: Album, append = false, replaceSuccessor = false) {
    const request = ++generation.current;
    setBusy(true);
    setError("");
    try {
      const tracks = await api<Track[]>(`/api/albums/${album.id}/tracks`);
      if (request !== generation.current) return;
      if (!tracks.length) throw new Error("This album has no playable tracks.");
      artworkBudget.retainQueue(album.id, tracks);
      artworkBudget.retainMedia(tracks[0].id);
      await mode.current;
      if (request !== generation.current) return;
      const next = tracks.map((track) => ({ track, album }));
      let retained = entries;
      if (append && replaceSuccessor) {
        const boundary = successorBoundary(entries, playlist.currentIndex);
        if (boundary >= 0) {
          for (let i = playlist.trackCount - 1; i >= boundary; i--)
            playlist.remove(i);
          retained = entries.slice(0, boundary);
        }
      }
      const blendNow =
        !append &&
        crossfadeSupported &&
        playlist.playing &&
        preferences.data.options.crossfade > 0;
      if (!append && !blendNow) {
        playlist.pause();
        playlist.clear();
      }
      const start = playlist.trackCount;
      for (const track of tracks)
        playlist.add({ uri: endpoint("/api/stream/" + track.id) });
      setEntries(append || blendNow ? [...retained, ...next] : next);
      if (!append) {
        if (blendNow) playlist.skipTo(start);
        playlist.setActiveForLockScreen(true, {
          title: tracks[0].title,
          artist: album.artist,
          albumTitle: album.title,
          artworkUrl: artwork(album),
        });
        playlist.play();
      }
    } catch (e) {
      if (request === generation.current)
        setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (request === generation.current) setBusy(false);
    }
  }
  async function loadLocal(uri: string, title: string) {
    generation.current++;
    playlist.pause();
    playlist.clear();
    const album: Album = {
      id: "local:" + title,
      title,
      artist: "Local audio",
      genres: [],
    };
    const track: Track = { id: album.id, title, duration: 0, index: 1, uri };
    playlist.add({ uri });
    setEntries([{ album, track }]);
    playlist.setActiveForLockScreen(true, { title });
    playlist.play();
  }
  const select = (index: number) => {
    if (index < 0 || index >= entries.length) return;
    playlist.skipTo(index);
    playlist.play();
  };
  const cancelSuccessor = () => {
    const boundary = successorBoundary(entries, playlist.currentIndex);
    if (boundary < 0) return;
    for (let i = playlist.trackCount - 1; i >= boundary; i--)
      playlist.remove(i);
    setEntries((previous) => previous.slice(0, boundary));
  };
  return {
    playlist,
    status,
    entries,
    current,
    error,
    busy,
    load,
    loadLocal,
    select,
    crossfadeSupported,
    cancelSuccessor,
  };
}
type Session = ReturnType<typeof useSession>;
const Context = createContext<Session | null>(null);
export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const session = useSession();
  return <Context.Provider value={session}>{children}</Context.Provider>;
}
export function usePlayer() {
  const session = useContext(Context);
  if (!session) throw new Error("PlayerProvider missing");
  return session;
}
