import React from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { PlayerProvider } from "../Player";
import { PreferencesProvider } from "../Preferences";
export default function Layout() {
  return (
    <SafeAreaProvider>
      <PreferencesProvider>
        <PlayerProvider>
          <StatusBar style="light" />
          <Stack screenOptions={{ headerShown: false }} />
        </PlayerProvider>
      </PreferencesProvider>
    </SafeAreaProvider>
  );
}
