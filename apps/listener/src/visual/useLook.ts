import { useEffect, useMemo, useState } from "react";
import { Album, api, artwork } from "../api";
import { artworkBudget } from "../artwork-budget.mjs";
import { usePreferences } from "../Preferences";
import { usePlayer } from "../Player";
const covers = new Map<string, string>();
export function useLook(album?: Album, trackId?: string) {
  const [art, setArt] = useState({
    albumId: "",
    image: "",
    genres: [] as string[],
  });
  const { data, preset } = usePreferences();
  const p = usePlayer();
  useEffect(() => {
    let active = true;
    if (!album) return;
    const image = artwork(album);
    Promise.all([
      album.id.startsWith("local:")
        ? Promise.resolve({ genres: [] })
        : api<{ genres: string[] }>(`/api/albums/${album.id}/look`).catch(
            () => ({ genres: album.genres || [] }),
          ),
      covers.has(album.id)
        ? Promise.resolve(covers.get(album.id)!)
        : image
          ? fetch(image)
              .then((r) => r.blob())
              .then(
                (blob) =>
                  new Promise<string>((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(String(reader.result));
                    reader.onerror = reject;
                    reader.readAsDataURL(blob);
                  }),
              )
              .catch(() => "")
          : Promise.resolve(""),
    ]).then(([look, image]) => {
      if (image) {
        covers.clear();
        covers.set(album.id, image);
        artworkBudget.retain(image, {
          width: 64,
          height: 64,
          consumer: "extraction",
        });
        artworkBudget.retainMetadata(album.id, look);
      }
      if (active) setArt({ albumId: album.id, image, genres: look.genres });
    });
    return () => {
      active = false;
    };
  }, [album]);
  return useMemo(
    () =>
      JSON.stringify({
        type: "sleeve:look",
        albumId: album?.id || "idle",
        trackId: trackId || "idle",
        tracks: p.entries
          .filter((e) => e.album.id === album?.id)
          .map((e) => ({ id: e.track.id, title: e.track.title })),
        genres: art.albumId === album?.id ? art.genres : album?.genres || [],
        image: art.albumId === album?.id ? art.image : "",
        options: {
          coverColors: data.options.coverColors,
          genreOverride: data.options.genreOverride,
          rhythmEnabled: data.options.rhythmEnabled,
          beatEnabled: data.options.beatEnabled,
          rhythmAmount: data.options.rhythmAmount,
          transitionMs: data.options.transitionMs,
        },
        preset,
        identities: data.identities,
      }),
    [album, trackId, art, data.options, data.identities, preset, p.entries],
  );
}
