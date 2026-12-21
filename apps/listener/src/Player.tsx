import { appLog } from "./appLog";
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
import { boundEntries, createQueueSession } from "./queue-session.mjs";
import { useTransport } from "./useTransport";
import { usePreferences } from "./Preferences";
type Entry = { album: Album; track: Track };
function useSession() {
  const preferences = usePreferences();
  const { setData } = preferences;
  const { playlist, status, crossfadeSupported, replacePlaying, setVolume, recovery } = useTransport(
    preferences.data.options.crossfade,
  );
  const [recoveryState, setRecoveryState] = useState(() => recovery.snapshot());
  useEffect(() => recovery.subscribe(setRecoveryState), [recovery]);
  useEffect(() => {
    setVolume(preferences.data.options.volume);
  }, [setVolume, preferences.data.options.volume]);
  useEffect(() => {
    const state = recoveryState.state;
    if (state === "playing" || state === "paused" || state === "failed" ||
        state === "buffering" || state === "interrupted") appLog.record(state);
  }, [recoveryState.state]);
  const [entries, setEntriesState] = useState<Entry[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const queue = useRef(createQueueSession());
  const entriesRef = useRef<Entry[]>([]);
  const setEntries = (next: Entry[]) => {
    entriesRef.current = next;
    setEntriesState(next);
  };
  const mode = useRef<Promise<void> | null>(null);
  useEffect(() => {
    mode.current = setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: "doNotMix",
    });
    mode.current.catch((e) => {
      appLog.record("mode", {error: e});
      setError(String(e));
    });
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
    const error = (event: Event) => {
      appLog.record("audio");
      setError((event as CustomEvent<string>).detail);
    };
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
    const session = queue.current;
    const request = append ? session.append(album.id) : session.select(album.id);
    appLog.record(append ? "queue" : "load");
    setBusy(true);
    setError("");
    try {
      const tracks = await api<Track[]>(`/api/albums/${album.id}/tracks`);
      if (!session.accept(request)) return;
      if (!tracks.length) throw new Error("This album has no playable tracks.");
      artworkBudget.retainQueue(album.id, tracks);
      artworkBudget.retainMedia(tracks[0].id);
      await mode.current;
      if (!session.accept(request)) return;
      const next = tracks.map((track) => ({ track, album }));
      let retained = entriesRef.current;
      if (append && replaceSuccessor) {
        const boundary = successorBoundary(retained, playlist.currentIndex);
        if (boundary >= 0) {
          for (let i = playlist.trackCount - 1; i >= boundary; i--)
            playlist.remove(i);
          retained = retained.slice(0, boundary);
        }
      }
      const uris = tracks.map(track => endpoint("/api/stream/" + track.id));
      const blendNow = !append && replacePlaying && playlist.playing &&
        preferences.data.options.crossfade > 0 && session.snapshot().playIntent;
      const bounded = append
        ? boundEntries([...retained, ...next], playlist.currentIndex)
        : next;
      if (!append) recovery.select();
      if (blendNow && replacePlaying) {
        replacePlaying(uris);
      } else {
        if (!append) {
          playlist.pause();
          playlist.clear();
        } else {
          // Keep playlist indices aligned when the previous album ages out.
          const expired = retained.indexOf(bounded[0]);
          for (let i = 0; i < expired; i++) playlist.remove(0);
        }
        for (const uri of uris) playlist.add({uri});
        while (playlist.trackCount > bounded.length)
          playlist.remove(playlist.trackCount - 1);
      }
      if (!session.commit(request, bounded)) {
        playlist.pause();
        playlist.clear();
        setEntries([]);
        return;
      }
      setEntries(bounded);
      if (!append) {
        playlist.setActiveForLockScreen(true, {
          title: tracks[0].title,
          artist: album.artist,
          albumTitle: album.title,
          artworkUrl: artwork(album),
        });
        if (!blendNow && session.snapshot().playIntent) playlist.play();
      }
    } catch (e) {
      if (session.accept(request)) {
        appLog.record("loadFailed", {error: e});
        setError(e instanceof Error ? e.message : String(e));
      }
    } finally {
      if (request === session.generation) setBusy(false);
    }
  }
  async function loadLocal(uri: string, title: string) {
    const session = queue.current;
    const album: Album = {
      id: "local:" + title,
      title,
      artist: "Local audio",
      genres: [],
    };
    const track: Track = { id: album.id, title, duration: 0, index: 1, uri };
    const request = session.select(album.id);
    playlist.pause();
    playlist.clear();
    playlist.add({ uri });
    session.commit(request, [{ album, track }]);
    setEntries([{ album, track }]);
    playlist.setActiveForLockScreen(true, { title });
    if (session.snapshot().playIntent) playlist.play();
  }
  const select = (index: number) => {
    if (index < 0 || index >= entriesRef.current.length) return;
    if (queue.current.snapshot().state === "stopped") return;
    appLog.record("select");
    queue.current.play();
    recovery.skip();
    playlist.skipTo(index);
    if (!playlist.playing) playlist.play();
  };
  const cancelSuccessor = () => {
    const session = queue.current;
    session.cancelSuccessor();
    const boundary = successorBoundary(
      entriesRef.current,
      playlist.currentIndex,
    );
    if (boundary >= 0) {
      for (let i = playlist.trackCount - 1; i >= boundary; i--)
        playlist.remove(i);
    }
    setEntries(session.snapshot().entries);
  };
  const pause = () => {
    queue.current.pause();
    recovery.pause();
    playlist.pause();
  };
  const play = () => {
    const snap = queue.current.play();
    if (snap.state === "stopped" || !entriesRef.current.length) return;
    if (recovery.snapshot().state === "failed") recovery.explicitRetry();
    else recovery.play();
    playlist.play();
  };
  const retry = () => {
    if (!entriesRef.current.length) return;
    queue.current.play();
    recovery.explicitRetry();
    playlist.play();
  };
  const next = () => {
    appLog.record("next");
    recovery.skip();
    playlist.next();
  };
  const previous = () => {
    appLog.record("previous");
    recovery.skip();
    playlist.previous();
  };
  const stop = () => {
    appLog.record("stop");
    queue.current.stop();
    recovery.stop();
    playlist.pause();
    playlist.clear();
    playlist.setActiveForLockScreen(false);
    setEntries([]);
    setBusy(false);
    setError("");
  };
  const seek = async (value: number) => {
    queue.current.seek();
    await playlist.seekTo(value);
    if (queue.current.snapshot().playIntent) queue.current.play();
    else queue.current.pause();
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
    pause,
    play,
    retry,
    next,
    previous,
    recovery: recoveryState,
    stop,
    seek,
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
