import React from "react";
import { Text, View, StyleSheet } from "react-native";
import { Action, tokens } from "./design";
import { ui } from "./controls";
import { RecordNotes } from "./RecordNotes";
import {ImmersiveChrome} from "./ImmersiveMode";
import { BudgetedImage } from "./BudgetedImage";
import { artwork, type Album, type Track } from "./api";

export function RecordStage({
  album,
  track,
  tracks,
  inspectedTitle,
  loading = false,
  error = "",
  buffering = false,
  queuedNext = "",
  onBrowse,
}: {
  album?: Album;
  track?: Track;
  tracks: Track[];
  inspectedTitle?: string;
  loading?: boolean;
  error?: string;
  buffering?: boolean;
  queuedNext?: string;
  onBrowse: () => void;
}) {
  if (!album || !track) {
    return (
      <ImmersiveChrome style={s.record}>
        <Text style={s.eyebrow}>YOUR COLLECTION · A PLACE TO LISTEN</Text>
        <Text style={s.title}>{"Find a record.\nStay for the story."}</Text>
        <Text style={s.artist}>Whole albums, unexpected connections.</Text>
        <Action primary label="Explore your albums" onPress={onBrowse} />
      </ImmersiveChrome>
    );
  }
  const cover = artwork(album);
  return (
    <View style={s.record}>
      <ImmersiveChrome><Text style={s.eyebrow}>NOW SPINNING · THE RECORD</Text></ImmersiveChrome>
      {cover ? (
        <BudgetedImage
          key={cover}
          uri={cover}
          consumer="sleeve"
          essential
          accessibilityLabel={album.title + " cover"}
          style={s.cover}
        />
      ) : (
        <View style={[s.cover, s.coverPlaceholder]} accessibilityLabel="Cover unavailable">
          <Text style={ui.note}>Cover unavailable</Text>
        </View>
      )}
      <ImmersiveChrome style={s.chrome}>
      <Text style={s.title}>{album.title}</Text>
      <Text style={s.artist}>{album.artist}</Text>
      <Text style={ui.note}>
        {album.year || "Release year unknown"} · {tracks.length} tracks
        {album.genres?.length ? " · " + album.genres.slice(0, 2).join(" / ") : ""}
      </Text>
      <Text style={s.trackTitle}>{track.title}</Text>
      {inspectedTitle ? (
        <Text style={ui.note}>Inspecting {inspectedTitle}</Text>
      ) : null}
      {loading ? <Text style={ui.note}>Loading record</Text> : null}
      {buffering ? <Text style={ui.note}>Buffering…</Text> : null}
      {error ? (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      ) : null}
      {queuedNext ? <Text style={ui.note}>Queued next: {queuedNext}</Text> : null}
      {!album.id.startsWith("local:") && (
        <RecordNotes
          key={album.id}
          album={album}
          tracks={Array.from(new Map(tracks.map((entry) => [entry.id, entry])).values())}
        />
      )}
      </ImmersiveChrome>
    </View>
  );
}

const s = StyleSheet.create({
  chrome: {alignItems: "center", gap: 16, width: "100%"},
  record: { alignItems: "center", gap: 16, paddingVertical: 20 },
  eyebrow: { fontSize: 11, letterSpacing: 2, color: tokens.color.muted },
  cover: { width: "100%", maxWidth: 420, aspectRatio: 1, borderRadius: 8 },
  coverPlaceholder: { alignItems: "center", justifyContent: "center", backgroundColor: tokens.color.panel, borderWidth: 1, borderColor: tokens.color.border },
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
  error: { color: "#f3c7ae", fontSize: 16 },
});
