import React from "react";
import { Pressable, Text, View, StyleSheet } from "react-native";
import { tokens } from "./design";
import { ui } from "./controls";
import { clock } from "./Transport";

export function TrackRow({
  title,
  index,
  disc,
  duration,
  selected,
  inspected,
  playing,
  disabled = false,
  onInspect,
  onPlay,
}: {
  title: string;
  index: number;
  disc?: number;
  duration: number;
  selected: boolean;
  inspected: boolean;
  playing: boolean;
  disabled?: boolean;
  onInspect: () => void;
  onPlay: () => void;
}) {
  const discLabel = ", disc " + (disc || 1);
  return (
    <View
      style={[
        s.track,
        selected && s.activeTrack,
        inspected && s.inspectedTrack,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={"Inspect " + title + discLabel}
        accessibilityState={{ selected: inspected, disabled }}
        disabled={disabled}
        onPress={onInspect}
        style={({ pressed }) => [s.inspect, { opacity: pressed ? 0.7 : 1 }]}
      >
        <Text
          style={[s.trackNumber, selected && { color: tokens.color.accent }]}
        >
          {selected && playing ? "▶" : String(index).padStart(2, "0")}
        </Text>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            numberOfLines={2}
            style={[s.trackName, selected && { color: tokens.color.accent }]}
          >
            {title}
          </Text>
          {(disc || 1) > 1 && <Text style={ui.note}>Disc {disc}</Text>}
        </View>
        <Text style={ui.note}>{clock(duration / 1000)}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={"Play " + title + discLabel}
        accessibilityState={{disabled, selected}}
        disabled={disabled}
        onPress={onPlay}
        style={({pressed}) => [s.play, {opacity: disabled ? 0.4 : pressed ? 0.7 : 1}]}
      >
        <Text style={{color: tokens.color.accent, fontSize: 16}}>▶</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  track: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 6,
    gap: 8,
    minHeight: tokens.target,
    borderBottomWidth: 1,
    borderColor: "#344c3e",
    borderRadius: 10,
  },
  play: {
    width: tokens.target, height: tokens.target, alignItems: "center",
    justifyContent: "center", borderRadius: tokens.target / 2,
    borderWidth: 1, borderColor: tokens.color.border,
  },
  inspect: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: tokens.target,
  },
  activeTrack: { backgroundColor: "#2a4232", borderColor: "#869b68" },
  inspectedTrack: { borderColor: tokens.color.focus },
  trackNumber: { width: 25, color: tokens.color.muted, fontSize: 13 },
  trackName: { color: tokens.color.ink, fontSize: 15, lineHeight: 22 },
});
