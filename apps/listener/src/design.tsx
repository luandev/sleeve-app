import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  ViewStyle,
} from "react-native";
import { useMotionPolicy } from "./MotionPolicy";
import { resolveTheme } from "./design-tokens.mjs";
const resolved = resolveTheme({ theme: "dark", contrastEvidence: true });
export const tokens = {
  color: {
    ink: resolved.color.ink,
    muted: resolved.color.muted,
    ground: resolved.color.ground,
    panel: resolved.color.panel,
    accent: resolved.color.accent,
    border: resolved.color.border,
    focus: resolved.color.focus,
  },
  space: resolved.space,
  radius: resolved.radius,
  motion: resolved.motion,
  target: resolved.target,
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
  const { reduced } = useMotionPolicy();
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.button,
        primary && styles.primary,
        focused && styles.focused,
        {
          opacity: disabled ? 0.4 : pressed ? 0.72 : 1,
          transform: [{ scale: pressed && !reduced ? 0.98 : 1 }],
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
  const { reduced } = useMotionPolicy();
  const opacity = useState(() => new Animated.Value(1))[0];
  const animation = useRef<Animated.CompositeAnimation | null>(null);
  useEffect(() => {
    opacity.setValue(1);
    if (reduced) {
      animation.current?.stop();
      animation.current = null;
      return;
    }
    return () => {
      animation.current?.stop();
      animation.current = null;
    };
  }, [opacity, reduced]);
  return <Animated.View style={[style, { opacity }]}>{children}</Animated.View>;
}
const styles = StyleSheet.create({
  button: {
    minHeight: tokens.target,
    minWidth: tokens.target,
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: tokens.radius,
    borderColor: tokens.color.border,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  primary: {
    backgroundColor: tokens.color.accent,
    borderColor: tokens.color.accent,
  },
  focused: {
    borderColor: tokens.color.focus,
    borderWidth: 2,
    // Keep the hit area stationary when focus moves between wrapped controls.
    paddingHorizontal: 17,
    paddingVertical: 12,
  },
});
