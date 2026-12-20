import React from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { PlayerProvider } from "../Player";
import { PreferencesProvider } from "../Preferences";
import { MotionPolicyProvider } from "../MotionPolicy";
export default function Layout() {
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
