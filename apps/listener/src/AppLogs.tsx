import React, { useState, useSyncExternalStore } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { appLog, LOG_LIMIT } from "./appLog";
import { ui } from "./controls";
import { Action, tokens } from "./design";

const colors = { Error: "#ffc2ad", Warning: "#f2cf83", Info: tokens.color.accent };

export function AppLogs() {
  const rows = useSyncExternalStore(appLog.subscribe, appLog.snapshot, appLog.snapshot);
  const [filter, setFilter] = useState("All");
  const visible = rows.filter(row => filter === "All" || filter === row.level);
  return (
    <View style={ui.panel}>
      <Text accessibilityRole="header" style={ui.heading}>App logs</Text>
      <Text style={ui.note}>
        {Platform.OS} · Latest {LOG_LIMIT} entries, newest first. Logs stay on this device
        until you clear them or restart the app. Times are local.
      </Text>
      <View style={ui.row}>
        {["All", "Error", "Warning", "Info"].map(level =>
          <Action key={level} label={level} selected={filter === level}
            primary={filter === level} onPress={() => setFilter(level)} />
        )}
      </View>
      <View style={[ui.row, {justifyContent: "space-between"}]}>
        <Text style={ui.note}>{visible.length} of {rows.length} entries</Text>
        <Action label="Clear app logs" disabled={!rows.length} onPress={appLog.clear} />
      </View>
      {!visible.length && <Text style={ui.label}>
        {rows.length ? "No matching entries." : "No app logs yet."}
      </Text>}
      {visible.map(row => (
        <View key={row.id} style={styles.entry}>
          <Text selectable style={[ui.note, {color: colors[row.level]}]}>
            {new Date(row.time).toLocaleTimeString()} · {row.level} · {row.source}
            {row.count > 1 ? " ×" + row.count : ""}
          </Text>
          <Text selectable style={ui.label}>{row.title}</Text>
          <Text selectable style={ui.note}>
            #{row.id} · {row.code}{row.detail ? " · " + row.detail : ""}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  entry: { borderTopWidth: 1, borderColor: tokens.color.border, paddingTop: 12, gap: 3 },
});
