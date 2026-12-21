import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Modal,
  StyleSheet,
  useWindowDimensions,
  Pressable,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Action, tokens } from "./design";
import { ui } from "./controls";
import { RecordStage } from "./RecordStage";
import { TrackRow } from "./TrackRow";
import { queueIdentity } from "./record-stage.mjs";
import { Library, defaultLibraryFilters, type LibraryFilters } from "./Library";
import { Settings } from "./Settings";
import { Transport } from "./Transport";
import { useCatalog } from "./useCatalog";
import { usePlayer } from "./Player";
import { usePreferences } from "./Preferences";
import { artwork } from "./api";
import { BudgetedImage } from "./BudgetedImage";
import { artworkBudget } from "./artwork-budget.mjs";
import { albumPicks } from "./trail.mjs";
import { Atmosphere } from "./visual/Atmosphere";
import { useMotionPolicy } from "./MotionPolicy";
import {ImmersiveScope, ImmersiveChrome, ImmersiveExit, useImmersiveMode} from "./ImmersiveMode";
function tracksSafe(entries: { track: { id: string } }[]) {
  return entries.map((entry) => ({ id: entry.track.id }));
}
export function ListeningRoom() {
  const p = usePlayer();
  const prefs = usePreferences();
  const { reduced } = useMotionPolicy();
  const { width } = useWindowDimensions();
  const wide = width >= 1000;
  const [sheet, setSheet] = useState("");
  const {active: immersive, enter, exit, openerRef, headingRef} = useImmersiveMode();
  const [libraryFilters, setLibraryFilters] = useState<LibraryFilters>(defaultLibraryFilters);
  const libraryScroll = useRef(0);
  const [inspected, setInspected] = useState({ stamp: "", identity: "" });
  const catalog = useCatalog(libraryFilters.query);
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
  const picks = albumPicks(catalog.trailAlbums, p.entries, p.current?.album);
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
  const queueStamp = tracks.map((entry) => queueIdentity(entry)).join("|");
  const queueStampRef = useRef(queueStamp);
  useLayoutEffect(() => {
    queueStampRef.current = queueStamp;
  }, [queueStamp]);
  const inspectedIdentity = inspected.stamp === queueStamp ? inspected.identity : "";
  const currentIdentity = tracks.find((entry) => entry.queueIndex === p.status.currentIndex);
  const inspectedTitle =
    inspectedIdentity && (!currentIdentity || inspectedIdentity !== queueIdentity(currentIdentity))
      ? tracks.find((entry) => queueIdentity(entry) === inspectedIdentity)?.track.title
      : undefined;
  return (
    <ImmersiveScope active={immersive}>
    <SafeAreaView style={s.root}>
      <Atmosphere
        active={prefs.data.options.motion}
        album={p.current?.album}
        trackId={p.current?.track.id}
      />
      <ImmersiveChrome style={s.header}>
        <View ref={headingRef} testID="room-heading" accessibilityRole="header" accessible tabIndex={-1}>
        <Text style={s.brand}>
          sleeve <Text style={s.brandSmall}>/ listening room</Text>
        </Text>
        </View>
        <View style={[ui.row, s.headerActions]}>
          <Action label={width<600?"Library":"Browse records"} onPress={() => setSheet("library")} />
          <Pressable ref={openerRef} accessibilityRole="button" accessibilityLabel="Immersive"
            style={s.immersiveButton} onPress={enter}><Text style={s.immersiveLabel}>Immersive</Text></Pressable>
          <Action label="Settings" onPress={() => setSheet("settings")} />
        </View>
      </ImmersiveChrome>
      <ScrollView testID="room-scroll" contentContainerStyle={s.content}>
        <View style={[s.body, wide && s.bodyWide]}>
          <View style={[s.record, wide && { flex: 0.85 }]}>
            <RecordStage
              album={p.current?.album}
              track={p.current?.track}
              tracks={tracks.map((entry) => entry.track)}
              inspectedTitle={inspectedTitle}
              loading={p.busy}
              error={p.error}
              buffering={p.status.isBuffering}
              queuedNext={next?.title || ""}
              onBrowse={() => setSheet("library")}
            />
          </View>
            <ImmersiveChrome style={[s.detail, wide && { flex: 1.3 }]}>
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
                      const identity = queueIdentity(entry);
                      const selected =
                        entry.queueIndex === p.status.currentIndex;
                      return (
                        <TrackRow
                          key={identity}
                          title={entry.track.title}
                          index={entry.track.index}
                          disc={entry.track.disc}
                          duration={entry.track.duration}
                          selected={selected}
                          inspected={identity === inspectedIdentity}
                          playing={p.status.playing}
                          disabled={p.busy}
                          onInspect={() => setInspected({ stamp: queueStamp, identity })}
                          onPlay={() => {
                            if (queueStampRef.current !== queueStamp) return;
                            p.select(entry.queueIndex);
                          }}
                        />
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
            </ImmersiveChrome>
        </View>
        <ImmersiveChrome>
        {!!(p.error || catalog.error) && (
          <Text accessibilityRole="alert" style={s.error}>
            {p.error || catalog.error}
          </Text>
        )}
        </ImmersiveChrome>
      </ScrollView>
      <ImmersiveChrome><Transport /></ImmersiveChrome>
      <ImmersiveExit active={immersive} onExit={exit} />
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
              readOffset={() => libraryScroll.current}
              onOffset={(value) => {libraryScroll.current = value;}}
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
    </ImmersiveScope>
  );
}
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: tokens.color.ground },
  immersiveButton: {minWidth: 44, minHeight: 44, paddingHorizontal: 18, paddingVertical: 13, borderWidth: 1, borderColor: tokens.color.border, borderRadius: tokens.radius, alignItems: "center", justifyContent: "center"},
  immersiveLabel: {color: tokens.color.ink, fontSize: 16, fontWeight: "600"},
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
  headerActions: { flexShrink: 1, minWidth: 0 },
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
