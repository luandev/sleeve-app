import { Platform } from "react-native";
import { appLog, installHandlers, type NativeErrors } from "../appLog";
import React from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { PlayerProvider } from "../Player";
import { PreferencesProvider } from "../Preferences";
import { MotionPolicyProvider } from "../MotionPolicy";
export { ErrorRecovery as ErrorBoundary } from "../ErrorRecovery";
export default function Layout() {
  React.useEffect(() => {
    appLog.record("start");
    const runtime = globalThis as typeof globalThis & { ErrorUtils?: NativeErrors };
    return Platform.OS === "web"
      ? installHandlers(window)
      : installHandlers(typeof globalThis.addEventListener === "function" ? globalThis : undefined, runtime.ErrorUtils);
  }, []);
  return (
    <SafeAreaProvider>
      <PreferencesProvider>
        <MotionPolicyProvider>
          <PlayerProvider>
            <StatusBar style="light" />
            <Stack screenOptions={{ headerShown: false }} />
          </PlayerProvider>
        </MotionPolicyProvider>
      </PreferencesProvider>
    </SafeAreaProvider>
  );
}
