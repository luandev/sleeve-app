import React, { useEffect, useRef } from "react";
import type { SliderProps } from "./SliderControl";
import { tokens } from "./design";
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
  const ref = useRef<HTMLInputElement>(null),
    dragging = useRef(false),dirty=useRef(false);
  useEffect(() => {
    if (ref.current && !dragging.current) ref.current.value = String(value);
  }, [value]);
  return (
    <input
      ref={ref}
      aria-label={label}
      type="range"
      min={min}
      max={max}
      step={step}
      defaultValue={value}
      disabled={disabled}
      onPointerDown={() => {
        dragging.current = true;
      }}
      onChange={(event) => {dirty.current=true;onChange?.(Number(event.currentTarget.value));}}
      onPointerUp={(event) => {
        dragging.current = false;
        if(dirty.current)onComplete?.(Number(event.currentTarget.value));
        dirty.current=false;
      }}
      onKeyUp={(event) => {if(dirty.current)onComplete?.(Number(event.currentTarget.value));dirty.current=false;}}
      onBlur={(event) => {
        dragging.current = false;
        if(dirty.current)onComplete?.(Number(event.currentTarget.value));
        dirty.current=false;
      }}
      style={{
        width: "100%",
        height: 48,
        margin: 0,
        accentColor: tokens.color.accent,
        cursor: disabled ? "default" : "pointer",
      }}
    />
  );
}
