import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  Modal,
  StyleSheet,
  useWindowDimensions,
  AccessibilityInfo,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Action, tokens } from "./design";
import { ui } from "./controls";
import { RecordNotes } from "./RecordNotes";
import { Library, defaultLibraryFilters, type LibraryFilters } from "./Library";
import { Settings } from "./Settings";
import { Transport, clock } from "./Transport";
import { useCatalog } from "./useCatalog";
import { usePlayer } from "./Player";
import { usePreferences } from "./Preferences";
import { artwork } from "./api";
import { BudgetedImage } from "./BudgetedImage";
import { artworkBudget } from "./artwork-budget.mjs";
import { albumPicks } from "./trail.mjs";
import { Atmosphere } from "./visual/Atmosphere";
function tracksSafe(entries: { track: { id: string } }[]) {
  return entries.map((entry) => ({ id: entry.track.id }));
}
export function ListeningRoom() {
  const p = usePlayer();
  const prefs = usePreferences();
  const catalog = useCatalog();
  const { width } = useWindowDimensions();
  const wide = width >= 1000;
  const [sheet, setSheet] = useState(""),
    [immersive, setImmersive] = useState(false),
    [reduced, setReduced] = useState(true);
  const [libraryFilters, setLibraryFilters] = useState<LibraryFilters>(defaultLibraryFilters);
  const attempted = useRef("");
  const current = p.current;
  const entries = p.entries;
  useEffect(() => {
    const uri = current ? artwork(current.album) : "";
    artworkBudget.setCurrent(uri || "");
    if (current) {
      artworkBudget.retainMedia(current.track.id);
      artworkBudget.retainQueue(current.album.id, tracksSafe(entries));
    }
  }, [current, entries]);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduced,
    );
    return () => sub.remove();
  }, []);
  const picks = albumPicks(catalog.albums, p.entries, p.current?.album);
  const next = p.entries
    .slice(p.status.currentIndex + 1)
    .find((e) => e.album.id !== p.current?.album.id)?.album;
  useEffect(() => {
    if (
      prefs.data.options.autoTrail &&
      p.current &&
      !p.current.album.id.startsWith("local:") &&
      p.status.playing &&
      !p.busy &&
      !next &&
      picks[0] &&
      attempted.current !== p.current.album.id
    ) {
      attempted.current = p.current.album.id;
      void p.load(picks[0].album, true);
    }
  }, [p, picks, next, prefs.data.options.autoTrail]);
  const tracks = p.entries
    .map((entry, index) => ({ ...entry, queueIndex: index }))
    .filter((e) => e.album.id === p.current?.album.id);
  return (
    <SafeAreaView style={s.root}>
      <Atmosphere
        active={prefs.data.options.motion}
        album={p.current?.album}
        trackId={p.current?.track.id}
      />
      <View style={s.header}>
        <Text style={s.brand}>
          sleeve <Text style={s.brandSmall}>/ listening room</Text>
        </Text>
        <View style={ui.row}>
          <Action label={width<600?"Library":"Browse records"} onPress={() => setSheet("library")} />
          <Action
            label={immersive ? "Show playlist" : "Immersive"}
            onPress={() => setImmersive(!immersive)}
          />
          <Action label="Settings" onPress={() => setSheet("settings")} />
        </View>
      </View>
      <ScrollView
        contentContainerStyle={[
          s.content,
          immersive && { flexGrow: 1, justifyContent: "center" },
        ]}
      >
        <View style={[s.body, wide && s.bodyWide]}>
          <View style={[s.record, wide && { flex: 0.85 }]}>
            {p.current ? (
              <>
                <Text style={s.eyebrow}>NOW SPINNING · THE RECORD</Text>
                {artwork(p.current.album) && (
                  <BudgetedImage
                    uri={artwork(p.current.album)}
                    consumer="sleeve"
                    essential
                    accessibilityLabel={p.current.album.title + " cover"}
                    style={s.cover}
                  />
                )}
                <Text style={s.title}>{p.current.album.title}</Text>
                <Text style={s.artist}>{p.current.album.artist}</Text>
                <Text style={ui.note}>
                  {p.current.album.year || "Release year unknown"} ·{" "}
                  {tracks.length} tracks
                  {p.current.album.genres?.length
                    ? " · " + p.current.album.genres.slice(0, 2).join(" / ")
                    : ""}
                </Text>
                <Text style={s.trackTitle}>{p.current.track.title}</Text>
                {!p.current.album.id.startsWith("local:") && (
                  <RecordNotes key={p.current.album.id} album={p.current.album} tracks={Array.from(new Map(tracks.map(e => [e.track.id, e.track])).values())} />
                )}
              </>
            ) : (
              <>
                <Text style={s.eyebrow}>
                  YOUR COLLECTION · A PLACE TO LISTEN
                </Text>
                <Text style={s.title}>
                  {"Find a record.\nStay for the story."}
                </Text>
                <Text style={s.artist}>
                  Whole albums, unexpected connections.
                </Text>
                <Action
                  primary
                  label="Explore your albums"
                  onPress={() => setSheet("library")}
                />
              </>
            )}
          </View>
          {!immersive && (
            <View style={[s.detail, wide && { flex: 1.3 }]}>
              <View
                style={[s.columns, width >= 650 && { flexDirection: "row" }]}
              >
                <View style={[ui.panel, { flex: 1, minWidth: 0 }]}>
                  <View style={ui.spread}>
                    <Text style={ui.heading}>On this record</Text>
                    <Text style={ui.note}>
                      {tracks.length ? tracks.length + " tracks" : ""}
                    </Text>
                  </View>
                  {tracks.length ? (
                    tracks.map((entry) => {
                      const selected =
                        entry.queueIndex === p.status.currentIndex;
                      return (
                        <Pressable
                          key={entry.queueIndex}
                          accessibilityRole="button"
                          accessibilityLabel={"Play " + entry.track.title}
                          accessibilityState={{ selected }}
                          onPress={() => p.select(entry.queueIndex)}
                          style={({ pressed }) => [
                            s.track,
                            selected && s.activeTrack,
                            { opacity: pressed ? 0.7 : 1 },
                          ]}
                        >
                          <Text
                            style={[
                              s.trackNumber,
                              selected && { color: tokens.color.accent },
                            ]}
                          >
                            {selected && p.status.playing
                              ? "▶"
                              : String(entry.track.index).padStart(2, "0")}
                          </Text>
                          <View style={{ flex: 1 }}>
                            <Text
                              style={[
                                s.trackName,
                                selected && { color: tokens.color.accent },
                              ]}
                            >
                              {entry.track.title}
                            </Text>
                            {(entry.track.disc || 1) > 1 && (
                              <Text style={ui.note}>
                                Disc {entry.track.disc}
                              </Text>
                            )}
                          </View>
                          <Text style={ui.note}>
                            {clock(entry.track.duration / 1000)}
                          </Text>
                        </Pressable>
                      );
                    })
                  ) : (
                    <Text style={ui.note}>
                      Choose a record to see and play its tracks.
                    </Text>
                  )}
                </View>
                <View
                  style={[
                    ui.panel,
                    {
                      flex: 1,
                      minWidth: 0,
                      alignSelf: width >= 650 ? "flex-start" : undefined,
                    },
                  ]}
                >
                  <Text style={ui.heading}>Follow the thread</Text>
                  <Text style={ui.note}>
                    {next
                      ? "After this record: " + next.title
                      : "Your next record will appear here."}
                  </Text>
                  {p.current && p.status.currentTime >= 10 ? (
                    picks.map(({ album, reasons }) => (
                      <View key={album.id} style={s.pick}>
                        {artwork(album) && (
                          <BudgetedImage
                            uri={artwork(album)}
                            consumer="next-room"
                            style={s.pickArt}
                          />
                        )}
                        <Text style={s.pickTitle}>{album.title}</Text>
                        <Text style={ui.note}>{album.artist}</Text>
                        <Text style={ui.note}>
                          {reasons.join(' · ')||'A different corner of your collection'}{" "}
                          · different artist
                        </Text>
                        <View style={ui.row}>
                          <Action
                            disabled={p.busy}
                            label="After album"
                            onPress={() => void p.load(album, true, true)}
                          />
                          <Action
                            disabled={p.busy}
                            label="Play now"
                            onPress={() => void p.load(album)}
                          />
                        </View>
                      </View>
                    ))
                  ) : (
                    <Text style={ui.note}>
                      {p.current
                        ? "Three connections open ten seconds into each track. Your album keeps its order."
                        : "Start listening to discover a different artist."}
                    </Text>
                  )}
                  {p.current && p.status.currentTime >= 10 && !picks.length && (
                    <Text style={ui.note}>
                      No unqueued records by other artists are available in this
                      library.
                    </Text>
                  )}
                </View>
              </View>
            </View>
          )}
        </View>
        {!!(p.error || catalog.error) && (
          <Text accessibilityRole="alert" style={s.error}>
            {p.error || catalog.error}
          </Text>
        )}
      </ScrollView>
      <Transport />
      <Modal
        visible={!!sheet}
        animationType={reduced ? "none" : "slide"}
        onRequestClose={() => setSheet("")}
      >
        <SafeAreaView style={s.root}>
          <View style={s.header}>
            <View>
              <Text style={s.brand}>
                {sheet === "library" ? "Your records" : "Your room"}
              </Text>
              <Text style={ui.note}>
                {sheet === "library"
                  ? "Explore by feeling, genre or era."
                  : "Listening first. Fine control when you want it."}
              </Text>
            </View>
            <Action label="Close" onPress={() => setSheet("")} />
          </View>
          {sheet === "library" ? (
            <Library
              catalog={catalog}
              filters={libraryFilters}
              onFilters={setLibraryFilters}
              onChoose={(album) => {
                setSheet("");
                void p.load(album);
              }}
            />
          ) : (
            <Settings />
          )}
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: tokens.color.ground },
  header: {
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    flexWrap: "wrap",
    borderBottomWidth: 1,
    borderColor: "rgba(159,185,154,.2)",
  },
  brand: { color: tokens.color.ink, fontSize: 28, fontFamily: "serif" },
  brandSmall: { fontSize: 16, color: tokens.color.muted },
  content: { padding: 24, paddingBottom: 40, gap: 24 },
  body: { width: "100%", maxWidth: 1800, alignSelf: "center", gap: 32 },
  bodyWide: { flexDirection: "row", alignItems: "flex-start" },
  record: { alignItems: "center", gap: 16, paddingVertical: 20 },
  eyebrow: { fontSize: 11, letterSpacing: 2, color: tokens.color.muted },
  cover: { width: "100%", maxWidth: 420, aspectRatio: 1, borderRadius: 8 },
  title: {
    fontSize: 36,
    lineHeight: 43,
    fontFamily: "serif",
    color: tokens.color.ink,
    textAlign: "center",
    maxWidth: 600,
  },
  artist: { fontSize: 21, color: tokens.color.ink, textAlign: "center" },
  trackTitle: { fontSize: 16, color: tokens.color.accent, textAlign: "center" },
  detail: { width: "100%" },
  columns: { gap: 20 },
  track: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 10,
    gap: 12,
    minHeight: 58,
    borderBottomWidth: 1,
    borderColor: "#344c3e",
    borderRadius: 10,
  },
  activeTrack: { backgroundColor: "#2a4232", borderColor: "#869b68" },
  trackNumber: { width: 25, color: tokens.color.muted, fontSize: 13 },
  trackName: { color: tokens.color.ink, fontSize: 15, lineHeight: 22 },
  pick: {
    gap: 8,
    borderTopWidth: 1,
    borderColor: "#344c3e",
    paddingTop: 18,
    paddingBottom: 8,
  },
  pickArt: { width: 76, height: 76, borderRadius: 8 },
  pickTitle: {
    color: tokens.color.ink,
    fontSize: 18,
    lineHeight: 25,
    fontWeight: "600",
  },
  error: { color: "#f3c7ae", fontSize: 16 },
});
