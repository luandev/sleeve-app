import { appLog } from "../appLog";
import React, { useEffect, useState, useRef } from "react";
import { AppState, StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";
import { Album } from "../api";
import { fluidHTML } from "./generated";
import { usePreferences } from "../Preferences";
import { useMotionPolicy } from "../MotionPolicy";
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
  const { reduced } = useMotionPolicy();
  useEffect(() => {
    ref.current?.postMessage(payload);
  }, [payload]);
  const [visible, setVisible] = useState(AppState.currentState === "active");
  useEffect(() => {
    const state = AppState.addEventListener("change", (s) =>
      setVisible(s === "active"),
    );
    return () => {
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
            } catch (error) { appLog.record("visual", {error}); }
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
