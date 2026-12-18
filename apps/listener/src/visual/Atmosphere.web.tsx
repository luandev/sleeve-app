import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";
import type { AtmosphereProps } from "./Atmosphere";
import { usePreferences } from "../Preferences";
import { usePlayer } from "../Player";
import { useLook } from "./useLook";
export function Atmosphere({ active, album, trackId }: AtmosphereProps) {
  const [reduced, setReduced] = useState(true);
  const ref = useRef<HTMLIFrameElement>(null);
  const payload = useLook(album, trackId);
  const { setReport } = usePreferences();
  const p = usePlayer();
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (
        event.source !== ref.current?.contentWindow ||
        event.origin !== window.location.origin
      )
        return;
      try {
        const data = JSON.parse(event.data);
        if (data.type === "sleeve:rhythm")
          window.dispatchEvent(
            new CustomEvent("sleeve:rhythm", { detail: data }),
          );
        if (data.type === "sleeve:visual-report" && data.palette)
          setReport(data);
      } catch {}
    };
    const features = (event: Event) =>
      ref.current?.contentWindow?.postMessage(
        { type: "sleeve:features", frame: (event as CustomEvent).detail },
        window.location.origin,
      );
    window.addEventListener("message", receive);
    window.addEventListener("sleeve:features", features);
    return () => {
      window.removeEventListener("message", receive);
      window.removeEventListener("sleeve:features", features);
    };
  }, [setReport]);
  useEffect(() => {
    if (!p.status.playing)
      ref.current?.contentWindow?.postMessage(
        { type: "sleeve:quiet" },
        window.location.origin,
      );
  }, [p.status.playing]);
  const send = () =>
    ref.current?.contentWindow?.postMessage(payload, window.location.origin);
  useEffect(send, [payload]);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduced,
    );
    return () => sub.remove();
  }, []);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {active && !reduced && (
        <iframe
          ref={ref}
          onLoad={send}
          title="Fluid atmosphere"
          aria-hidden="true"
          tabIndex={-1}
          src="/atmosphere.html"
          style={{
            border: 0,
            width: "100%",
            height: "100%",
            opacity: 0.4,
            pointerEvents: "none",
          }}
        />
      )}
    </View>
  );
}
