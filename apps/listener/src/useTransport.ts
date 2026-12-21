import { audioProbeEnabled } from "./audioProbeEnabled";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAudioPlaylist, useAudioPlaylistStatus } from "expo-audio";
import { playbackMeasure } from "./playback-measure.mjs";
import { createPlaybackRecovery } from "./playback-recovery.mjs";
export function useTransport(_crossfade: number) {
  const playlist = useAudioPlaylist({ updateInterval: 500, loop: audioProbeEnabled ? "all" : "none" });
  const status = useAudioPlaylistStatus(playlist);
  const previous = useRef({ playing: false, buffering: false, time: 0, index: 0 });
  const [recovery] = useState(() => createPlaybackRecovery());
  useEffect(() => {
    playbackMeasure.markUnknown("nativeFirstByte");
    const playheadMs = Math.max(0, Math.round((status.currentTime || 0) * 1000));
    const index = Number.isInteger(status.currentIndex) ? status.currentIndex : 0;
    if (index !== previous.current.index) {
      playbackMeasure.record({ type: "handoff", playheadMs });
      playbackMeasure.record({ type: "request" });
      recovery.skip();
    }
    if (status.playing && !previous.current.playing) {
      playbackMeasure.record({ type: "intent", intent: "play", playheadMs });
      playbackMeasure.record({ type: "playing", playheadMs });
      recovery.play();
    }
    if (!status.playing && previous.current.playing) {
      if (status.isBuffering) {
        playbackMeasure.record({ type: "waiting", playheadMs });
        recovery.waiting();
      } else {
        playbackMeasure.record({ type: "pause", intent: "pause", playheadMs });
        recovery.pause();
      }
    }
    if (status.isBuffering && !previous.current.buffering) {
      playbackMeasure.record({ type: "waiting", playheadMs });
      recovery.waiting();
    }
    if (playheadMs > previous.current.time) {
      playbackMeasure.record({ type: "progress", playheadMs });
      recovery.progress(playheadMs / 1000);
    }
    previous.current = {
      playing: !!status.playing,
      buffering: !!status.isBuffering,
      time: playheadMs,
      index,
    };
  }, [recovery, status.playing, status.isBuffering, status.currentTime, status.currentIndex]);
  const setVolume = useCallback(
    (value: number) => {
      // Expo SharedObject exposes volume as a mutable native property, not React state.
      // eslint-disable-next-line react-hooks/immutability
      playlist.volume = value;
    },
    [playlist],
  );
  return { playlist, status, crossfadeSupported: false,
    replacePlaying: null as null | ((uris: string[]) => void), setVolume, recovery };
}
