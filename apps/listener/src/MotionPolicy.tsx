import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { AccessibilityInfo } from "react-native";
import { resolveMotionPolicy } from "./motion-policy.mjs";
import { usePreferences } from "./Preferences";

type SystemPreference = "unresolved" | "reduced" | "permitted" | "failed";
type MotionPolicy = ReturnType<typeof resolveMotionPolicy>;

const Context = createContext<MotionPolicy | null>(null);

export function MotionPolicyProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const prefs = usePreferences();
  const [system, setSystem] = useState<SystemPreference>("unresolved");
  useEffect(() => {
    let generation = 0;
    const read = ++generation;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduced) => {
        if (read !== generation) return;
        setSystem(reduced ? "reduced" : "permitted");
      })
      .catch(() => {
        if (read !== generation) return;
        setSystem("failed");
      });
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (reduced) => {
        generation += 1;
        setSystem(reduced ? "reduced" : "permitted");
      },
    );
    return () => {
      generation += 1;
      sub.remove();
    };
  }, []);
  const value = useMemo(
    () =>
      resolveMotionPolicy({
        system,
        listenerMotion: prefs.ready ? prefs.data.options.motion : "unresolved",
        preferencesReady: prefs.ready,
      }),
    [prefs.ready, prefs.data.options.motion, system],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useMotionPolicy() {
  const value = useContext(Context);
  if (!value) throw Error("MotionPolicyProvider missing");
  return value;
}
