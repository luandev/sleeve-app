import React from "react";
import Slider from "@react-native-community/slider";
import { tokens } from "./design";
export type SliderProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  disabled: boolean;
  onChange?: (value: number) => void;
  onComplete?: (value: number) => void;
};
export function SliderControl({
  label,
  value,
  min,
  max,
  step,
  disabled,
  onChange,
  onComplete,
}: SliderProps) {
  return (
    <Slider
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value }}
      disabled={disabled}
      minimumValue={min}
      maximumValue={max}
      step={step}
      value={value}
      onValueChange={onChange}
      onSlidingComplete={onComplete}
      minimumTrackTintColor={tokens.color.accent}
      maximumTrackTintColor="#62776d"
      thumbTintColor={tokens.color.accent}
      style={{ height: 48, width: "100%" }}
    />
  );
}
