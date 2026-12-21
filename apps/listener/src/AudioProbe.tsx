import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ScrollView, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { File, Paths } from "expo-file-system";
import { Action, tokens } from "./design";
import { ui } from "./controls";
import { usePlayer } from "./Player";
import { Transport } from "./Transport";
import { endpoint } from "./api";
import { playbackMeasure } from "./playback-measure.mjs";
import { levelAt, prepareAlbum, sourceBytes, type Levels } from "./probe-audio";

const album = { id: "amber-ledger", title: "Amber Ledger", artist: "Copper Ensemble", genres: [] };
const original = ["trk-amber-open", "trk-amber-close"];
const names = { bypass: "Overlap · bypass", eq: "Overlap · low shelf" };

async function prepare(signal: AbortSignal) {
  const sources = await Promise.all(original.map(async (id) => {
    const res = await fetch(endpoint("/api/stream/" + id), { signal });
    if (!res.ok || res.headers.get("x-sleeve-probe") !== "amber-v1" ||
        Number(res.headers.get("content-length")) !== sourceBytes) {
      throw new Error("Expected a fixture stream");
    }
    return res.arrayBuffer();
  }));
  if (signal.aborted) throw new Error("Cancelled");
  const start = performance.now();
  const result = prepareAlbum(sources[0], sources[1]);
  const renderMs = Math.round(performance.now() - start);
  const levels = new Map<string, Levels[]>(original.map((id, i) => [id, result.streams[i]]));
  const paths = { bypass: "", eq: "" };
  for (const variant of ["bypass", "eq"] as const) {
    const file = new File(Paths.cache, "amber-ledger-" + variant + ".wav");
    file.create({ overwrite: true });
    await file.write(result[variant].wav);
    paths[variant] = file.uri;
    levels.set(file.uri, result[variant].levels);
  }
  return { levels, paths, renderMs };
}

// This screen can only be reached from the opt-in native development entry.
// The existing PlayerProvider owns every stream, file, seek and OS command.
export function AudioProbe() {
  const p = usePlayer();
  const [prepared, setPrepared] = useState<Awaited<ReturnType<typeof prepare>>>();
  const [working, setWorking] = useState(false);
  const [failure, setFailure] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const measures = useSyncExternalStore(playbackMeasure.subscribe, playbackMeasure.snapshot);
  const track = p.current?.track;
  const windows = track && prepared?.levels.get(track.uri ?? track.id);
  const level = p.status.isLoaded && !p.busy && levelAt(windows, p.status.currentTime);
  const db = (value: number) => value ? (20 * Math.log10(value)).toFixed(1) : "−∞";

  async function prepareStopped() {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setWorking(true);
    setFailure(false);
    const limit = setTimeout(() => controller.abort(), 15000);
    try {
      setPrepared(await prepare(controller.signal));
    } catch {
      setFailure(true);
    } finally {
      clearTimeout(limit);
      pending.current = null;
      setWorking(false);
    }
  }
  async function playMix(key: keyof typeof names) {
    if (!prepared || p.busy) return;
    try {
      await p.loadLocal(prepared.paths[key], names[key]);
    } catch {
      p.stop();
      setPrepared(undefined);
      setFailure(true);
    }
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.color.ground }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
        <Text accessibilityRole="header" style={ui.heading}>Amber Ledger · audio probe</Text>
        <Text style={ui.note}>Synthetic stereo tones repeat until Stop. Start with low device volume.</Text>
        <Action label="Stream original album" primary disabled={working || p.busy}
          onPress={() => void p.load(album)} />
        <Transport />
        <Text style={ui.label}>
          {Math.round(p.status.currentTime * 1000)} ms · {p.status.playing ? "Playing" : p.status.isBuffering ? "Buffering" : "Idle or paused"}
        </Text>
        <Text style={ui.note}>Observed wait time · {measures.stalledMs} ms</Text>
        <Text style={ui.heading}>Source analysis</Text>
        <Text style={ui.note}>Press Stop before preparing. Both comparisons restart the same offline mix. Bypass leaves EQ and its attenuation off.</Text>
        {!prepared && <Action label={working ? "Preparing…" : "Prepare stereo timeline and mixes"}
          disabled={working || !!p.current || p.busy} onPress={prepareStopped} />}
        {prepared && <>
          <Text style={ui.note}>Render and analysis · {prepared.renderMs} ms</Text>
          {(["bypass", "eq"] as const).map((key) => (
            <Action key={key} label={"Play " + names[key]} disabled={p.busy}
              onPress={() => void playMix(key)} />
          ))}
        </>}
        <Text style={ui.label}>{level
          ? "Source RMS L " + db(level.left) + " / R " + db(level.right) + " dBFS · peak " + db(level.peak) + " dBFS"
          : "Source levels unavailable"}</Text>
        <Text style={ui.note}>Native output tap unavailable. Readings follow source time, regardless of listening volume.</Text>
        {failure && <Text accessibilityRole="alert" style={ui.note}>Analysis unavailable. Check the fixture and retry. Streaming stays independent.</Text>}
        {!!p.error && <Text accessibilityRole="alert" style={ui.note}>Playback unavailable. Check the fixture server.</Text>}
      </ScrollView>
    </SafeAreaView>
  );
}
