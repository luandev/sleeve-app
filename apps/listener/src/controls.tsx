import React from "react";
import { StyleSheet, Text, View, Switch } from "react-native";
import { SliderControl } from "./SliderControl";
import { Picker } from "@react-native-picker/picker";
import { tokens } from "./design";
export function Range({
  label,
  value,
  min = 0,
  max = 1,
  step = 0.01,
  onChange,
  onComplete,
  disabled = false,
  compact = false,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange?: (n: number) => void;
  onComplete?: (n: number) => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  return (
    <View style={ui.field}>
      {!compact && (
        <View style={ui.spread}>
          <Text style={ui.label}>{label}</Text>
          <Text style={ui.note}>
            {Number.isFinite(value) ? Number(value.toFixed(2)) : 0}
          </Text>
        </View>
      )}
      <SliderControl
        label={label}
        value={value}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onChange={onChange}
        onComplete={onComplete}
      />
    </View>
  );
}
export function Select({
  label,
  value,
  items,
  onChange,
}: {
  label: string;
  value: string;
  items: { label: string; value: string }[];
  onChange: (s: string) => void;
}) {
  return (
    <View style={ui.field}>
      <Text style={ui.label}>{label}</Text>
      <View style={ui.select}>
        <Picker
          accessibilityLabel={label}
          selectedValue={value}
          onValueChange={(v) => onChange(String(v))}
          dropdownIconColor={tokens.color.ink}
          style={{
            color: tokens.color.ink,
            backgroundColor: tokens.color.panel,
            minHeight: 48,
          }}
        >
          {items.map((item) => (
            <Picker.Item
              key={item.value}
              label={item.label}
              value={item.value}
              color={tokens.color.ink}
            />
          ))}
        </Picker>
      </View>
    </View>
  );
}
export function Toggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (b: boolean) => void;
}) {
  return (
    <View style={ui.spread}>
      <Text style={[ui.label, { flex: 1 }]}>{label}</Text>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ false: "#53665d", true: "#819a65" }}
        thumbColor={tokens.color.accent}
      />
    </View>
  );
}
export const ui = StyleSheet.create({
  field: { gap: 8, minWidth: 140 },
  spread: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 16,
    minHeight: 48,
  },
  label: { color: tokens.color.ink, fontSize: 15, lineHeight: 22 },
  note: { color: tokens.color.muted, fontSize: 13, lineHeight: 20 },
  select: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#52665b",
    overflow: "hidden",
  },
  panel: {
    backgroundColor: "rgba(21,36,31,.93)",
    borderWidth: 1,
    borderColor: "#3b5045",
    borderRadius: 20,
    padding: 20,
    gap: 16,
  },
  heading: { color: tokens.color.ink, fontSize: 23, fontWeight: "600" },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 10,
  },
});
