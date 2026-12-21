import { audioProbeEnabled } from "./audioProbeEnabled";
import { appLog } from "./appLog";
import React, { createContext, useContext, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import reference from "./reference.json";
export type Route = {
  source: string;
  target: string;
  min: number;
  max: number;
  enabled: boolean;
};
export type Preset = {
  version: number;
  intensity: number;
  smoothing: number;
  gain: number;
  accent: boolean;
  routes: Route[];
};
export type Options = {
  motion: boolean;
  coverColors: boolean;
  genreOverride: string;
  rhythmEnabled: boolean;
  beatEnabled: boolean;
  rhythmAmount: number;
  crossfade: number;
  autoTrail: boolean;
  volume: number;
  transitionMs: number;
};
export type Identity = { colors: string[]; balance: number };
type Data = {
  slot: "A" | "B";
  slots: { A: Preset; B: Preset };
  options: Options;
  identities: Record<string, Identity>;
  history: string[];
};
const initial = (): Data => ({
  slot: "A",
  slots: {
    A: JSON.parse(JSON.stringify(reference.approvedA)),
    B: {
      ...JSON.parse(JSON.stringify(reference.approvedA)),
      intensity: 0.35,
      smoothing: 0.65,
    },
  },
  options: {
    motion: true,
    coverColors: true,
    genreOverride: "auto",
    rhythmEnabled: true,
    beatEnabled: true,
    rhythmAmount: 1,
    crossfade: 2,
    autoTrail: true,
    volume: 0.65,
    transitionMs: 1800,
  },
  identities: {},
  history: [],
});
export function validatePreset(raw: unknown): Preset {
  const data = raw as Preset;
  if (
    !data ||
    data.version !== 1 ||
    !Array.isArray(data.routes) ||
    data.routes.length > 8
  )
    throw Error("Expected a Sleeve version 1 preset.");
  const used = new Set<string>();
  for (const route of data.routes) {
    const bounds = (
      reference.targets as unknown as Record<string, [number, number, string]>
    )[route.target];
    if (
      !bounds ||
      !reference.sources.includes(route.source) ||
      used.has(route.target) ||
      ![route.min, route.max].every(
        (n) => Number.isFinite(n) && n >= bounds[0] && n <= bounds[1],
      )
    )
      throw Error("Invalid route, range or duplicate target.");
    used.add(route.target);
  }
  if (
    !Number.isFinite(data.intensity) ||
    data.intensity < 0 ||
    data.intensity > 1 ||
    !Number.isFinite(data.smoothing) ||
    data.smoothing < 0.01 ||
    data.smoothing > 2 ||
    !Number.isFinite(data.gain) ||
    data.gain < 0.1 ||
    data.gain > 5
  )
    throw Error("Preset values are outside the supported ranges.");
  return {
    version: 1,
    intensity: data.intensity,
    smoothing: data.smoothing,
    gain: data.gain,
    accent: !!data.accent,
    routes: data.routes.map((r) => ({ ...r, enabled: !!r.enabled })),
  };
}
function usePreferencesState() {
  const [data, setData] = useState<Data>(initial),
    [ready, setReady] = useState(false),
    [report, setReport] = useState<{
      palette: string[];
      colors: string[];
      description: string;
      identities?: {
        id: string;
        title?: string;
        colors: string[];
        balance: number;
      }[];
    }>({ palette: [], colors: [], description: "" });
  useEffect(() => {
    if (audioProbeEnabled) return;
    AsyncStorage.getItem("sleeve-room-v2")
      .then((value) => {
        if (value) {
          const saved = JSON.parse(value);
          const seed = initial();
          setData({
            ...seed,
            slot: saved.slot === "B" ? "B" : "A",
            slots: {
              A: validatePreset(saved.slots.A),
              B: validatePreset(saved.slots.B),
            },
            options: { ...seed.options, ...saved.options },
            identities: saved.identities || {},
            history: Array.isArray(saved.history)
              ? saved.history.slice(-300)
              : [],
          });
        }
      })
      .catch(error => appLog.record("read", {error}))
      .finally(() => setReady(true));
  }, []);
  useEffect(() => {
    if (audioProbeEnabled || !ready) return;
    const timer = setTimeout(() => {
      void AsyncStorage.setItem("sleeve-room-v2", JSON.stringify(data))
        .catch(error => appLog.record("save", {error}));
    }, 350);
    return () => clearTimeout(timer);
  }, [data, ready]);
  const updateOptions = (patch: Partial<Options>) =>
    setData((d) => ({ ...d, options: { ...d.options, ...patch } }));
  const updatePreset = (patch: Partial<Preset>) =>
    setData((d) => ({
      ...d,
      slots: { ...d.slots, [d.slot]: { ...d.slots[d.slot], ...patch } },
    }));
  return {
    data,
    ready,
    report,
    setReport,
    setData,
    updateOptions,
    updatePreset,
    preset: data.slots[data.slot],
    reset: () => setData(initial()),
  };
}
type Preferences = ReturnType<typeof usePreferencesState>;
const Context = createContext<Preferences | null>(null);
export function PreferencesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const value = usePreferencesState();
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function usePreferences() {
  const value = useContext(Context);
  if (!value) throw Error("PreferencesProvider missing");
  return value;
}
export { reference };
