import { appLog } from "./appLog";
import { AppLogs } from "./AppLogs";
import React, { useState, useSyncExternalStore } from "react";
import {
  View,
  Text,
  ScrollView,
  Platform,
  TextInput,
  Pressable,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import {
  usePreferences,
  reference,
  validatePreset,
  Route,
} from "./Preferences";
import { usePlayer } from "./Player";
import { playbackMeasure } from "./playback-measure.mjs";
import { AudioMeters } from "./AudioMeters";
import { Action, tokens } from "./design";
import { Range, Select, Toggle, ui } from "./controls";
export function Settings() {
  const prefs = usePreferences();
  const p = usePlayer();
  const diagnostics = useSyncExternalStore(
    playbackMeasure.subscribe,
    playbackMeasure.snapshot,
    playbackMeasure.snapshot,
  );
  const { data, preset, report } = prefs;
  const o = data.options;
  const [tab, setTab] = useState("Listening"),
    [notice, setNotice] = useState(""),
    [json, setJson] = useState(""),
    [role, setRole] = useState(0),
    [editTrack, setEditTrack] = useState("");
  const targets = reference.targets as Record<string, (number | string)[]>;
  const currentTracks = p.entries.filter(
    (e) => e.album.id === p.current?.album.id,
  );
  const track = currentTracks.some((entry) => entry.track.id === editTrack)
    ? editTrack
    : p.current?.track.id || "";
  const custom = data.identities[track];
  const generated = report.identities?.find((i) => i.id === track);
  const colors = custom?.colors || generated?.colors || report.colors;
  const setIdentity = (patch: { colors?: string[]; balance?: number }) =>
    prefs.setData((d) => ({
      ...d,
      identities: {
        ...d.identities,
        [track]: {
          colors: colors.slice(0, 4),
          balance: custom?.balance || generated?.balance || 0.6,
          ...patch,
        },
      },
    }));
  function route(index: number, patch: Partial<Route>) {
    prefs.updatePreset({
      routes: preset.routes.map((r, i) =>
        i === index ? { ...r, ...patch } : r,
      ),
    });
  }
  async function importFile() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/json", "text/plain"],
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if ((asset.size || 0) > 100000) throw Error("Preset exceeds 100 KB.");
      const text = asset.file
        ? await asset.file.text()
        : await new File(asset.uri).text();
      setJson(text);
      applyImport(text);
    } catch (e) {
      appLog.record("importFile", {error: e});
      setNotice(String(e));
    }
  }
  function applyImport(text: string) {
    try {
      const parsed = JSON.parse(text);
      if (parsed.A && parsed.B) {
        const A = validatePreset(parsed.A),
          B = validatePreset(parsed.B);
        prefs.setData((d) => ({ ...d, slots: { A, B } }));
      } else prefs.updatePreset(validatePreset(parsed));
      setNotice("Imported mapping. Settings are saved on this device.");
    } catch (e) {
      appLog.record("preset", {error: e});
      setNotice(String(e));
    }
  }
  async function exportFile() {
    try {
      const text = JSON.stringify(preset, null, 2);
      setJson(text);
      if (Platform.OS === "web") {
        const uri = URL.createObjectURL(
          new Blob([text], { type: "application/json" }),
        );
        const link = document.createElement("a");
        link.href = uri;
        link.download = "sleeve-mapping-" + data.slot + ".json";
        link.click();
        setTimeout(() => URL.revokeObjectURL(uri), 1000);
      } else {
        const file = new File(
          Paths.cache,
          "sleeve-mapping-" + data.slot + ".json",
        );
        file.create({ overwrite: true });
        await file.write(text);
        await Sharing.shareAsync(file.uri, { mimeType: "application/json" });
      }
      setNotice("Exported the active mapping.");
    } catch (e) {
      appLog.record("exportFile", {error: e});
      setNotice(String(e));
    }
  }
  async function localFile() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "audio/*",
        copyToCacheDirectory: true,
        base64: false,
      });
      if (!result.canceled) {
        const asset = result.assets[0];
        await p.loadLocal(asset.uri, asset.name);
        setNotice("Local audio loaded. Close settings to listen.");
      }
    } catch (e) {
      appLog.record("local", {error: e});
      setNotice(String(e));
    }
  }
  return (
    <ScrollView
      contentContainerStyle={{
        padding: 20,
        gap: 20,
        maxWidth: 1000,
        width: "100%",
        alignSelf: "center",
        paddingBottom: 48,
      }}
    >
      <View style={ui.row}>
        {["Listening", "Atmosphere", "Studio", "Palette", "App logs"].map((label) => (
          <Action
            key={label}
            label={label}
            selected={tab === label}
            primary={tab === label}
            onPress={() => setTab(label)}
          />
        ))}
      </View>
      {tab === "App logs" && <AppLogs />}
      {tab === "Listening" && (
        <View style={ui.panel}>
          <Text style={ui.heading}>Your listening room</Text>
          <Range
            label="Volume"
            value={o.volume}
            onChange={(volume) => prefs.updateOptions({ volume })}
          />
          <Range
            label="Music crossfade · seconds"
            value={o.crossfade}
            max={8}
            step={0.5}
            onComplete={(crossfade) => prefs.updateOptions({ crossfade })}
          />
          <Text style={ui.note}>
            {p.crossfadeSupported
              ? "A real overlap between tracks and when changing records. Choose 0 to preserve album silences and transitions."
              : "Crossfade preference is saved. This native Expo playlist currently plays tracks in order without overlap; native mixing remains a release gate."}
          </Text>
          <Toggle
            label="Keep listening into another album"
            value={o.autoTrail}
            onChange={(autoTrail) => {
              prefs.updateOptions({ autoTrail });
              if (!autoTrail) p.cancelSuccessor();
            }}
          />
          <Text style={ui.note}>
            Suggestions and automatic trails exclude the current artist.
          </Text>
          <Action label="Open an audio file" onPress={() => void localFile()} />
          <Action
            label="Forget listening history"
            onPress={() => prefs.setData((d) => ({ ...d, history: [] }))}
          />
          <Text style={ui.heading}>Playback diagnostics</Text>
          <Text style={ui.note}>
            Local ring of {diagnostics.events.length} of {diagnostics.limit} redacted
            events. Stall {diagnostics.stalledMs} ms. First byte{" "}
            {diagnostics.unknown.firstByte}. Native first byte{" "}
            {diagnostics.unknown.nativeFirstByte}. Export stays unavailable here.
          </Text>
          <Action label="Clear diagnostics" onPress={() => playbackMeasure.clear()} />
        </View>
      )}
      {tab === "Atmosphere" && (
        <View style={ui.panel}>
          <Text style={ui.heading}>Record atmosphere</Text>
          <Toggle
            label="Moving fluid background"
            value={o.motion}
            onChange={(motion) => prefs.updateOptions({ motion })}
          />
          <Toggle
            label="Use album artwork colours"
            value={o.coverColors}
            onChange={(coverColors) => prefs.updateOptions({ coverColors })}
          />
          <Select
            label="Material character"
            value={o.genreOverride}
            onChange={(genreOverride) => prefs.updateOptions({ genreOverride })}
            items={[
              { label: "Automatic · album genres", value: "auto" },
              ...Object.entries(reference.profiles).map(([value, profile]) => ({
                label: profile.name,
                value,
              })),
            ]}
          />
          <Text style={ui.note}>
            {report.description ||
              "Artwork, genre and your palette shape the room."}
          </Text>
          <Range
            label="Fluid transition · seconds"
            value={o.transitionMs / 1000}
            min={0.2}
            max={6}
            step={0.1}
            onComplete={(n) => prefs.updateOptions({ transitionMs: n * 1000 })}
          />
          <Toggle
            label="Genre and tempo shape motion"
            value={o.rhythmEnabled}
            onChange={(rhythmEnabled) => prefs.updateOptions({ rhythmEnabled })}
          />
          <Toggle
            label="React to detected beats"
            value={o.beatEnabled}
            onChange={(beatEnabled) => prefs.updateOptions({ beatEnabled })}
          />
          <Range
            label="Rhythmic energy"
            value={o.rhythmAmount}
            onComplete={(rhythmAmount) => prefs.updateOptions({ rhythmAmount })}
          />
          <Text style={ui.note}>
            Reduced motion on your device takes priority. Live analysis
            availability is shown in Studio.
          </Text>
        </View>
      )}
      {tab === "Studio" && (
        <>
          <View style={ui.panel}>
            <Text style={ui.heading}>Shape the response</Text>
            <AudioMeters />
            <View style={ui.row}>
              {(["A", "B"] as const).map((slot) => (
                <Action
                  key={slot}
                  label={slot === "A" ? "A · Current" : "B · Compare"}
                  primary={data.slot === slot}
                  onPress={() => prefs.setData((d) => ({ ...d, slot }))}
                />
              ))}
              <Action
                label="Copy to other slot"
                onPress={() =>
                  prefs.setData((d) => ({
                    ...d,
                    slots: {
                      ...d.slots,
                      [d.slot === "A" ? "B" : "A"]: structuredClone(
                        d.slots[d.slot],
                      ),
                    },
                  }))
                }
              />
            </View>
            <Range
              label="Intensity"
              value={preset.intensity}
              onComplete={(intensity) => prefs.updatePreset({ intensity })}
            />
            <Range
              label="Response smoothing"
              value={preset.smoothing}
              min={0.01}
              max={2}
              onComplete={(smoothing) => prefs.updatePreset({ smoothing })}
            />
            <Range
              label="Input sensitivity"
              value={preset.gain}
              min={0.1}
              max={5}
              step={0.1}
              onComplete={(gain) => prefs.updatePreset({ gain })}
            />
            <Toggle
              label="Inject an impulse on strong onsets"
              value={preset.accent}
              onChange={(accent) => prefs.updatePreset({ accent })}
            />
            <Text style={ui.note}>
              {Platform.OS === "web"
                ? "Music analysis is independent of listening volume. Beat impulses follow detected onsets, not a synthetic clock."
                : "Live sample analysis is not connected to the native playlist yet. Signal settings are saved; native audio-driven parity is required before release."}
            </Text>
          </View>
          <View style={ui.panel}>
            <Text style={ui.heading}>Signal → Fluid</Text>
            {preset.routes.map((r, index) => {
              const bounds = targets[r.target];
              return (
                <View
                  key={r.target}
                  style={[ui.panel, { backgroundColor: "#16271f" }]}
                >
                  <Toggle
                    label={"Enable " + bounds[2]}
                    value={r.enabled}
                    onChange={(enabled) => route(index, { enabled })}
                  />
                  <View style={ui.row}>
                    <View style={{ flex: 1 }}>
                      <Select
                        label="Signal"
                        value={r.source}
                        items={reference.sources.map((value) => ({
                          label: value,
                          value,
                        }))}
                        onChange={(source) => route(index, { source })}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Select
                        label="Fluid target"
                        value={r.target}
                        items={Object.entries(targets)
                          .filter(
                            ([key]) =>
                              key === r.target ||
                              !preset.routes.some(
                                (route) => route.target === key,
                              ),
                          )
                          .map(([value, bounds]) => ({
                            value,
                            label: String(bounds[2]),
                          }))}
                        onChange={(target) =>
                          route(index, {
                            target,
                            min: Number(targets[target][0]),
                            max: Number(targets[target][1]),
                          })
                        }
                      />
                    </View>
                  </View>
                  <Range
                    label={bounds[2] + " · quiet"}
                    value={r.min}
                    min={Number(bounds[0])}
                    max={Number(bounds[1])}
                    step={Number(bounds[1])-Number(bounds[0])>100?1:Number(bounds[1])-Number(bounds[0])>2?.1:.001}
                    onComplete={(min) => route(index, { min })}
                  />
                  <Range
                    label={bounds[2] + " · active"}
                    value={r.max}
                    min={Number(bounds[0])}
                    max={Number(bounds[1])}
                    step={Number(bounds[1])-Number(bounds[0])>100?1:Number(bounds[1])-Number(bounds[0])>2?.1:.001}
                    onComplete={(max) => route(index, { max })}
                  />
                  <Action
                    label="Remove route"
                    onPress={() =>
                      prefs.updatePreset({
                        routes: preset.routes.filter((_, i) => i !== index),
                      })
                    }
                  />
                </View>
              );
            })}
            <Action
              label="Add route"
              disabled={preset.routes.length >= Object.keys(targets).length}
              onPress={() => {
                const target = Object.keys(targets).find(
                  (key) => !preset.routes.some((r) => r.target === key),
                );
                if (target)
                  prefs.updatePreset({
                    routes: [
                      ...preset.routes,
                      {
                        source: "rms",
                        target,
                        min: Number(targets[target][0]),
                        max: Number(targets[target][1]),
                        enabled: true,
                      },
                    ],
                  });
              }}
            />
            <View style={ui.row}>
              <Action
                label="Save settings"
                onPress={() => {
                  void AsyncStorage.setItem(
                    "sleeve-room-v2",
                    JSON.stringify(data),
                  ).then(() => setNotice("Saved on this device."));
                }}
              />
              <Action label="Export JSON" onPress={() => void exportFile()} />
              <Action
                label="Import JSON file"
                onPress={() => void importFile()}
              />
              <Action
                label="Reset active mapping"
                onPress={() =>
                  prefs.updatePreset(
                    JSON.parse(JSON.stringify(reference.approvedA)),
                  )
                }
              />
            </View>
            <TextInput
              accessibilityLabel="Preset JSON"
              value={json}
              onChangeText={setJson}
              multiline
              placeholder="Paste a PoC preset here, or use Import JSON file"
              placeholderTextColor={tokens.color.muted}
              style={{
                minHeight: 120,
                padding: 16,
                color: tokens.color.ink,
                borderWidth: 1,
                borderColor: "#52665b",
                borderRadius: 12,
              }}
            />
            <Action
              disabled={!json}
              label="Apply pasted JSON"
              onPress={() => applyImport(json)}
            />
          </View>
        </>
      )}
      {tab === "Palette" && (
        <View style={ui.panel}>
          <Text style={ui.heading}>Track palette curator</Text>
          <Text style={ui.note}>
            Each track keeps its own cover-derived colour roles. Choose a role,
            then a pigment from the cover.
          </Text>
          {currentTracks.length > 0 && (
            <Select
              label="Track colour identity"
              value={track}
              onChange={setEditTrack}
              items={currentTracks.map((e) => ({
                label: e.track.index + ". " + e.track.title,
                value: e.track.id,
              }))}
            />
          )}
          <View style={ui.row}>
            {["Lead", "Accent", "Support", "Deep"].map((label, index) => (
              <Pressable
                key={label}
                accessibilityRole="button"
                accessibilityLabel={"Edit " + label + " pigment"}
                onPress={() => setRole(index)}
                style={{
                  minWidth: 68,
                  minHeight: 68,
                  borderRadius: 12,
                  padding: 12,
                  borderWidth: role === index ? 3 : 1,
                  borderColor: role === index ? tokens.color.accent : "#52665b",
                  backgroundColor: colors[index] || "#20392d",
                }}
              >
                <Text
                  style={{
                    color: "#fff",
                    textShadowColor: "#000",
                    textShadowRadius: 4,
                  }}
                >
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
          <View style={ui.row}>
            {report.palette.map((color) => (
              <Pressable
                key={color}
                accessibilityRole="button"
                accessibilityLabel={"Use pigment " + color}
                onPress={() => {
                  const next = [...colors];
                  next[role] = color;
                  setIdentity({ colors: next });
                }}
                style={{
                  backgroundColor: color,
                  width: 52,
                  height: 52,
                  borderRadius: 26,
                  borderWidth: 1,
                  borderColor: "#d7ddc7",
                }}
              />
            ))}
          </View>
          {!report.palette.length && (
            <Text style={ui.note}>
              Play a record with artwork to extract its palette.
            </Text>
          )}
          <Range
            label="Lead pigment emphasis"
            value={custom?.balance || generated?.balance || 0.6}
            min={0.35}
            max={0.85}
            onComplete={(balance) => setIdentity({ balance })}
          />
          <Action
            label="Restore this track identity"
            disabled={!track}
            onPress={() =>
              prefs.setData((d) => {
                const identities = { ...d.identities };
                delete identities[track];
                return { ...d, identities };
              })
            }
          />
        </View>
      )}
      {tab !== "App logs" && !!notice && (
        <Text accessibilityRole="status" style={ui.label}>
          {notice}
        </Text>
      )}
    </ScrollView>
  );
}
