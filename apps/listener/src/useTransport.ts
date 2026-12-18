import { useCallback } from "react";
import { useAudioPlaylist, useAudioPlaylistStatus } from "expo-audio";
export function useTransport(_crossfade: number) {
  const playlist = useAudioPlaylist({ updateInterval: 500, loop: "none" });
  const status = useAudioPlaylistStatus(playlist);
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
