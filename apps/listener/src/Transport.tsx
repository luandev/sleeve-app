import React from "react";
import { View, Text, StyleSheet, useWindowDimensions } from "react-native";
import { usePlayer } from "./Player";
import { usePreferences } from "./Preferences";
import { Action, tokens } from "./design";
import { Range, ui } from "./controls";
export const clock = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds || 0));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
};
export function Transport() {
  const p = usePlayer();
  const preferences = usePreferences();
  const { width } = useWindowDimensions();
  const duration = p.status.duration || (p.current?.track.duration || 0) / 1000;
  return (
    <View style={s.root}>
      <View
        style={{
          flexDirection: width >= 850 ? "row" : "column",
          gap: width >= 850 ? 32 : 4,
          alignItems: width >= 850 ? "center" : undefined,
        }}
      >
        <View style={{ flex: width >= 850 ? 1 : undefined, minWidth: 150 }}>
          <Text numberOfLines={1} style={s.track}>
            {p.current?.track.title || "Choose a record"}
          </Text>
          <Text numberOfLines={1} style={ui.note}>
            {p.current?.album.artist || "Your music, in order"}
            {p.status.isBuffering ? " · Buffering…" : ""}
          </Text>
        </View>
        <View style={s.buttons}>
          <Action
            label="‹ Previous"
            disabled={!p.current}
            onPress={() => p.previous()}
          />
          <Action
            primary
            label={p.status.playing ? "Ⅱ Pause" : "▶ Play"}
            disabled={!p.current}
            onPress={() => (p.status.playing ? p.pause() : p.play())}
          />
          <Action
            label="Stop"
            disabled={!p.current && !p.busy}
            onPress={() => p.stop()}
          />
          <Action
            label="Next ›"
            disabled={!p.current}
            onPress={() => p.next()}
          />
          {p.recovery.state === "failed" && (
            <Action
              label="Retry"
              disabled={!p.current}
              onPress={() => p.retry()}
            />
          )}
        </View>
        {width >= 850 && (
          <View style={{ width: 180 }}>
            <Range
              label="Volume"
              value={preferences.data.options.volume}
              onChange={(volume) => preferences.updateOptions({ volume })}
            />
          </View>
        )}
      </View>
      <View style={s.timeline}>
        <Text style={ui.note}>{clock(p.status.currentTime)}</Text>
        <View style={{ flex: 1 }}>
          <Range
            compact
            label="Playback position"
            value={Math.min(p.status.currentTime, duration || 0)}
            max={duration || 1}
            step={0.1}
            disabled={!p.current}
            onComplete={(value) => void p.seek(value)}
          />
        </View>
        <Text style={ui.note}>{clock(duration)}</Text>
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  root: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 4,
    borderTopWidth: 1,
    borderColor: "#465f50",
    backgroundColor: "rgba(13,27,22,.98)",
    gap: 4,
  },
  buttons: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  track: { fontSize: 17, fontWeight: "600", color: tokens.color.ink },
  timeline: { flexDirection: "row", gap: 12, alignItems: "center" },
});
