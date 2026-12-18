import React, { useEffect, useState, useRef } from "react";
import { AccessibilityInfo, AppState, StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";
import { Album } from "../api";
import { fluidHTML } from "./generated";
import { usePreferences } from "../Preferences";
import { useLook } from "./useLook";
export type AtmosphereProps = {
  active: boolean;
  album?: Album;
  trackId?: string;
};
export function Atmosphere({ active, album, trackId }: AtmosphereProps) {
  const ref = useRef<WebView<object>>(null);
  const payload = useLook(album, trackId);
  const { setReport } = usePreferences();
  useEffect(() => {
    ref.current?.postMessage(payload);
  }, [payload]);
  const [visible, setVisible] = useState(AppState.currentState === "active"),
    [reduced, setReduced] = useState(true);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const motion = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduced,
    );
    const state = AppState.addEventListener("change", (s) =>
      setVisible(s === "active"),
    );
    return () => {
      motion.remove();
      state.remove();
    };
  }, []);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {active && visible && !reduced && (
        <WebView<object>
          ref={ref}
          onMessage={(event) => {
            try {
              const data = JSON.parse(event.nativeEvent.data);
              if (data.type === "sleeve:visual-report" && data.palette)
                setReport(data);
            } catch {}
          }}
          onLoadEnd={() => ref.current?.postMessage(payload)}
          source={{ html: fluidHTML }}
          originWhitelist={["about:blank"]}
          javaScriptEnabled
          scrollEnabled={false}
          onShouldStartLoadWithRequest={(r) => r.url === "about:blank"}
          style={{ backgroundColor: "transparent", opacity: 0.4 }}
        />
      )}
    </View>
  );
}
