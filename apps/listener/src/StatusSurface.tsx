import React from "react";
import { Text, View, StyleSheet } from "react-native";
import { Action, tokens } from "./design";
import { ui } from "./controls";

export function StatusSurface({
  label,
  detail = "",
  actionLabel = "",
  onAction,
}: {
  label: string;
  detail?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={label}
      accessibilityLiveRegion="polite"
      style={s.surface}
    >
      <Text style={ui.heading}>{label}</Text>
      {detail ? <Text style={ui.note}>{detail}</Text> : null}
      {actionLabel && onAction ? (
        <Action label={actionLabel} onPress={onAction} />
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  surface: {
    gap: 8,
    minHeight: tokens.target,
    padding: 12,
    borderRadius: tokens.radius,
    borderWidth: 1,
    borderColor: tokens.color.border,
  },
});
