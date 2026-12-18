import React, { useEffect, useState } from "react";
import { Platform, Text, View } from "react-native";
import { ui } from "./controls";
import { tokens } from "./design";
export function AudioMeters() {
  const [values, setValues] = useState<Record<string, number>>({}),
    [rhythm, setRhythm] = useState({ bpm: 0, confidence: 0, chaos: 0 }),
    [status, setStatus] = useState(
      Platform.OS === "web"
        ? "Play a track to start stereo analysis."
        : "Live sample analysis is not yet available from the native playlist.",
    );
  useEffect(() => {
    if (Platform.OS !== "web") return;
    let last = 0;
    const frame = (event: Event) => {
      if (Date.now() - last < 250) return;
      last = Date.now();
      const detail = (event as CustomEvent).detail;
      if (detail.signals) {
        setValues(detail.signals);
        setStatus("Live stereo analysis · independent audio output");
      }
    };
    const state = (event: Event) =>
      setStatus(String((event as CustomEvent).detail));
    const tempo = (event: Event) => setRhythm((event as CustomEvent).detail);
    window.addEventListener("sleeve:features", frame);
    window.addEventListener("sleeve:analysis-status", state);
    window.addEventListener("sleeve:rhythm", tempo);
    return () => {
      window.removeEventListener("sleeve:features", frame);
      window.removeEventListener("sleeve:analysis-status", state);
      window.removeEventListener("sleeve:rhythm", tempo);
    };
  }, []);
  return (
    <View style={{ gap: 12 }}>
      <Text style={ui.heading}>Live audio</Text>
      <Text style={ui.note}>{status}</Text>
      <Text style={ui.note}>
        {rhythm.bpm && rhythm.confidence >= 0.35
          ? `${Math.round(rhythm.bpm)} BPM · live estimate (${Math.round(rhythm.confidence * 100)}% confidence)`
          : "Tempo · listening for reliable onsets"}{" "}
        · Motion {Math.round(rhythm.chaos * 100)}%
      </Text>
      {["bass", "mids", "treble", "rms", "onset", "brightness", "width"].map(
        (signal) => (
          <View key={signal} style={{ gap: 4 }}>
            <View style={ui.spread}>
              <Text style={ui.note}>{signal}</Text>
              <Text style={ui.note}>
                {Math.round((values[signal] || 0) * 100)}%
              </Text>
            </View>
            <View
              accessibilityRole="progressbar"
              accessibilityLabel={signal + " signal"}
              accessibilityValue={{
                min: 0,
                max: 100,
                now: Math.round((values[signal] || 0) * 100),
              }}
              style={{ height: 6, borderRadius: 3, backgroundColor: "#344c40" }}
            >
              <View
                style={{
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: tokens.color.accent,
                  width: `${Math.max(0, Math.min(100, (values[signal] || 0) * 100))}%`,
                }}
              />
            </View>
          </View>
        ),
      )}
    </View>
  );
}
