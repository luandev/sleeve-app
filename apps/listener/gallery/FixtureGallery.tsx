import React, { useMemo, useState } from "react";
import { ScrollView, Text, View, StyleSheet } from "react-native";
import { Action, tokens } from "../src/design";
import { resolveTheme } from "../src/design-tokens.mjs";
import { RecordStage } from "../src/RecordStage";
import { TrackRow } from "../src/TrackRow";
import { StatusSurface } from "../src/StatusSurface";
import { PreferencesProvider, usePreferences } from "../src/Preferences";
import { MotionPolicyProvider } from "../src/MotionPolicy";
import {
  createFixtureGallery,
  type GalleryExample,
  type GallerySnapshot,
} from "../src/fixture-gallery.mjs";

const GALLERY_MARK = "SLEEVE_FIXTURE_GALLERY";

const s = StyleSheet.create({
  page: { gap: 16, padding: 16, alignSelf: "center", width: "100%" },
  title: { fontSize: 28, fontWeight: "600" },
  note: { fontSize: 13, color: tokens.color.muted },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  card: { gap: 8, padding: 12, borderWidth: 1, borderRadius: 12 },
});

function albumFor(example: GalleryExample) {
  return {
    id: example.albumId || "local:amber-ledger",
    title: example.title || "Amber Ledger",
    artist: example.artist || "North Desk",
    year: 1998,
  };
}

function GalleryBody() {
  const gallery = useMemo(() => createFixtureGallery(), []);
  const prefs = usePreferences();
  const [snap, setSnap] = useState<GallerySnapshot>(() => gallery.snapshot());
  const chrome = resolveTheme({
    theme: snap.theme,
    contrastEvidence: true,
  });
  const width = snap.viewport === "wide" ? 1000 : 390;

  function apply(next: GallerySnapshot) {
    setSnap(next);
    if (prefs.ready) prefs.updateOptions({ motion: !next.reducedMotion });
  }

  return (
    <ScrollView
      accessibilityLabel={GALLERY_MARK}
      style={{ flex: 1, backgroundColor: chrome.color.ground }}
      contentContainerStyle={[
        s.page,
        { maxWidth: width, backgroundColor: chrome.color.ground },
      ]}
    >
      <Text style={[s.title, { color: chrome.color.ink }]}>Fixture gallery</Text>
      <Text style={[s.note, { color: chrome.color.muted }]}>
        Synthetic examples only. No live library.
      </Text>
      <View style={s.row}>
        <Action
          label="Reset gallery"
          onPress={() => apply(gallery.reset())}
        />
        <Action
          label={snap.theme === "dark" ? "Use light surface" : "Use dark surface"}
          onPress={() =>
            apply(gallery.setTheme(snap.theme === "dark" ? "light" : "dark"))
          }
        />
        <Action
          label={snap.viewport === "compact" ? "Use wide viewport" : "Use compact viewport"}
          onPress={() =>
            apply(
              gallery.setViewport(snap.viewport === "compact" ? "wide" : "compact"),
            )
          }
        />
        <Action
          label={snap.reducedMotion ? "Allow motion" : "Reduce motion"}
          selected={snap.reducedMotion}
          onPress={() => apply(gallery.setReducedMotion(!snap.reducedMotion))}
        />
      </View>
      {snap.examples.map((example) => (
        <View
          key={example.id}
          style={[
            s.card,
            {
              borderColor: chrome.color.border,
              backgroundColor: chrome.color.panel,
              direction: example.direction === "rtl" ? "rtl" : "ltr",
            },
          ]}
        >
          <Text style={[s.note, { color: chrome.color.muted }]}>
            {example.id}
          </Text>
          {example.component === "Action" ? (
            <Action
              label={example.accessibleName}
              selected={example.selected}
              disabled={example.disabled}
              onPress={() => {}}
            />
          ) : null}
          {example.component === "TrackRow" ? (
            <TrackRow
              title={example.title || "Shared Light"}
              index={example.index || 1}
              disc={example.disc || 1}
              duration={example.duration || 180000}
              selected={example.selected}
              inspected={example.focused}
              playing={false}
              disabled={example.disabled}
              onInspect={() => {}}
              onPlay={() => {}}
            />
          ) : null}
          {example.component === "RecordStage" ? (
            <RecordStage
              album={albumFor(example)}
              track={{
                id: "t-amber-1",
                title: "Shared Light",
                duration: 180000,
                index: 1,
                disc: 1,
              }}
              tracks={[
                {
                  id: "t-amber-1",
                  title: "Shared Light",
                  duration: 180000,
                  index: 1,
                  disc: 1,
                },
              ]}
              onBrowse={() => {}}
            />
          ) : null}
          {example.component === "StatusSurface" ? (
            <StatusSurface
              label={example.accessibleName}
              detail={example.visualState}
              actionLabel={example.permittedAction === "retry" ? "Retry" : ""}
              onAction={
                example.permittedAction === "retry" ? () => {} : undefined
              }
            />
          ) : null}
        </View>
      ))}
    </ScrollView>
  );
}

export function FixtureGallery() {
  return (
    <PreferencesProvider>
      <MotionPolicyProvider>
        <GalleryBody />
      </MotionPolicyProvider>
    </PreferencesProvider>
  );
}

export default FixtureGallery;

