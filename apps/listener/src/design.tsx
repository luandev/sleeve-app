import React, { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  ViewStyle,
} from "react-native";
export const tokens = {
  color: {
    ink: "#f4f1e8",
    muted: "#bec8c0",
    ground: "#101c1a",
    panel: "#20312e",
    accent: "#deebbd",
  },
  space: { small: 8, medium: 16, large: 24, room: 40 },
  radius: 16,
  motion: { feedback: 120, orientation: 220, atmosphere: 1400 },
  target: 48,
};
export function Action({
  label,
  onPress,
  primary = false,
  disabled = false,
  selected = false,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
  selected?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        primary && styles.primary,
        {
          opacity: disabled ? 0.4 : pressed ? 0.72 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ]}
    >
      <Text
        style={{
          color: primary ? tokens.color.ground : tokens.color.ink,
          fontSize: 16,
          fontWeight: "600",
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
export function Reveal({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  const opacity = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (active)
        Animated.timing(opacity, {
          toValue: 1,
          duration: reduced ? 0 : tokens.motion.orientation,
          useNativeDriver: true,
        }).start();
    });
    return () => {
      active = false;
    };
  }, [opacity]);
  return <Animated.View style={[style, { opacity }]}>{children}</Animated.View>;
}
const styles = StyleSheet.create({
  button: {
    minHeight: tokens.target,
    minWidth: tokens.target,
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: tokens.radius,
    borderColor: "#52645b",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  primary: {
    backgroundColor: tokens.color.accent,
    borderColor: tokens.color.accent,
  },
});
