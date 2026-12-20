import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Action } from "./design";
import { ui } from "./controls";
import { Album, Track } from "./api";
import {
  STORAGE_KEY,
  createEditionCorrection,
  libraryFromAlbum,
  type EditionView,
} from "./edition-correction.mjs";

type Candidate = {
  releaseId: string;
  title?: string;
  year?: number;
  tracks: { id: string; title: string; disc: number; position: number; durationMs: number }[];
};

const NO_CANDIDATES: Candidate[] = [];
const NO_QUEUE: string[] = [];

export function EditionCorrection({
  album,
  tracks,
  candidates = NO_CANDIDATES,
  queue = NO_QUEUE,
}: {
  album: Album;
  tracks: Track[];
  candidates?: Candidate[];
  queue?: string[];
}) {
  const [view, setView] = useState<EditionView | null>(null);
  const [ready, setReady] = useState(false);
  const trackKey = tracks.map((track) => track.id).join("|");
  const tracksRef = useRef(tracks);
  useLayoutEffect(() => {
    tracksRef.current = tracks;
  }, [tracks]);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((value) => {
        if (!active) return;
        const saved = value ? JSON.parse(value) : null;
        const overlay = createEditionCorrection({
          saved,
          save: (snapshot) => {
            void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
          },
        });
        const existing = saved?.albums?.[album.id];
        const next = existing
          ? overlay.current(album.id)
          : overlay.bind({
              library: libraryFromAlbum(album, tracksRef.current),
              candidates,
              queue,
            });
        setView(next);
        setReady(true);
      })
      .catch(() => {
        if (!active) return;
        const overlay = createEditionCorrection();
        setView(
          overlay.bind({
            library: libraryFromAlbum(album, tracksRef.current),
            candidates,
            queue,
          }),
        );
        setReady(true);
      });
    return () => {
      active = false;
    };
  }, [album, album.id, candidates, queue, trackKey]);

  function withOverlay(run: (overlay: ReturnType<typeof createEditionCorrection>) => EditionView) {
    void AsyncStorage.getItem(STORAGE_KEY)
      .then((value) => {
        const saved = value ? JSON.parse(value) : null;
        const overlay = createEditionCorrection({
          saved,
          save: (snapshot) => {
            void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
          },
        });
        if (!saved?.albums?.[album.id]) {
          overlay.bind({
            library: libraryFromAlbum(album, tracksRef.current),
            candidates,
            queue,
          });
        }
        setView(run(overlay));
      })
      .catch(() => {});
  }

  if (!ready || !view) {
    return <Text style={ui.note}>Checking edition…</Text>;
  }

  return (
    <View style={{ gap: 8 }}>
      <Text accessibilityLiveRegion="polite" style={ui.note}>
        {view.attribution}
      </Text>
      <Text style={ui.note}>
        Library copy · {view.plex.title} · {view.plex.artist}
        {view.plex.year ? " · " + view.plex.year : ""}
      </Text>
      <Action
        label={view.inspecting ? "Close edition inspect" : "Inspect editions"}
        selected={view.inspecting}
        onPress={() =>
          withOverlay((overlay) =>
            view.inspecting ? overlay.close(album.id) : overlay.inspect(album.id),
          )
        }
      />
      {view.inspecting && view.pressings.length === 0 ? (
        <Text style={ui.note}>Two pressings are not available. Edition remains unconfirmed.</Text>
      ) : null}
      {view.inspecting
        ? view.pressings.map((pressing) => (
            <Action
              key={pressing.releaseId}
              label={"Choose " + pressing.label}
              selected={view.selectedReleaseId === pressing.releaseId}
              onPress={() => withOverlay((overlay) => overlay.choose(album.id, pressing.releaseId))}
            />
          ))
        : null}
      {view.correctionActive ? (
        <Action label="Reset edition" onPress={() => withOverlay((overlay) => overlay.reset(album.id))} />
      ) : null}
      <Text style={ui.note}>Keyboard return · Inspect editions</Text>
    </View>
  );
}
