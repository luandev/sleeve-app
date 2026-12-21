import React, { useEffect } from "react";
import { Pressable, Text, View } from "react-native";
import type { ErrorBoundaryProps } from "expo-router";
import { appLog } from "./appLog";

// This fallback must work even if the providers themselves failed.
export function ErrorRecovery({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => { appLog.record("render", {error}); }, [error]);
  return (
    <View style={{flex: 1, justifyContent: "center", padding: 32, gap: 18, backgroundColor: "#101c18"}}>
      <Text accessibilityRole="alert" style={{fontSize: 22, color: "#fff"}}>
        Sleeve couldn’t display this screen.
      </Text>
      <Text style={{fontSize: 16, color: "#dde5db"}}>
        After retrying, open Settings → App logs to inspect this error.
      </Text>
      <Pressable accessibilityRole="button" onPress={() => {
        appLog.record("retry");
        void retry();
      }} style={{minHeight: 48, alignSelf: "flex-start", padding: 14, borderRadius: 12, backgroundColor: "#dbe6bc"}}>
        <Text style={{fontSize: 16, color: "#101c18"}}>Try again</Text>
      </Pressable>
    </View>
  );
}
