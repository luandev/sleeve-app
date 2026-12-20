import { useCallback, useEffect, useRef } from "react";
import { useAudioPlaylist, useAudioPlaylistStatus } from "expo-audio";
import { playbackMeasure } from "./playback-measure.mjs";
export function useTransport(_crossfade: number) {
  const playlist = useAudioPlaylist({ updateInterval: 500, loop: "none" });
  const status = useAudioPlaylistStatus(playlist);
  const previous = useRef({ playing: false, buffering: false, time: 0, index: 0 });
  useEffect(() => {
    playbackMeasure.markUnknown("nativeFirstByte");
    const playheadMs = Math.max(0, Math.round((status.currentTime || 0) * 1000));
    const index = Number.isInteger(status.currentIndex) ? status.currentIndex : 0;
    if (index !== previous.current.index) {
      playbackMeasure.record({ type: "handoff", playheadMs });
      playbackMeasure.record({ type: "request" });
    }
    if (status.playing && !previous.current.playing) {
      playbackMeasure.record({ type: "intent", intent: "play", playheadMs });
      playbackMeasure.record({ type: "playing", playheadMs });
    }
    if (!status.playing && previous.current.playing) {
      if (status.isBuffering) playbackMeasure.record({ type: "waiting", playheadMs });
      else playbackMeasure.record({ type: "pause", intent: "pause", playheadMs });
    }
    if (status.isBuffering && !previous.current.buffering) {
      playbackMeasure.record({ type: "waiting", playheadMs });
    }
    if (playheadMs > previous.current.time) {
      playbackMeasure.record({ type: "progress", playheadMs });
    }
    previous.current = {
      playing: !!status.playing,
      buffering: !!status.isBuffering,
      time: playheadMs,
      index,
    };
  }, [status.playing, status.isBuffering, status.currentTime, status.currentIndex]);
  const setVolume = useCallback(
    (value: number) => {
      // Expo SharedObject exposes volume as a mutable native property, not React state.
      // eslint-disable-next-line react-hooks/immutability
      playlist.volume = value;
    },
    [playlist],
  );
  return { playlist, status, crossfadeSupported: false, setVolume };
}
