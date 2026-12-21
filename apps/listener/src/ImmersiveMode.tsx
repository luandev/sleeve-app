import React, {createContext, useCallback, useContext, useLayoutEffect, useRef, useState} from "react";
import {Animated, Platform, Pressable, StyleSheet, type StyleProp, type ViewStyle} from "react-native";
import {useMotionPolicy} from "./MotionPolicy";
import {createImmersiveSession} from "./immersive-session";
import {captureFocus, focusNode, restoreFocus, setChromeHidden, listenForExit, type FocusTarget} from "./immersive-access";

const Context = createContext(false);
export function ImmersiveScope({active, children}: {active: boolean; children: React.ReactNode}) {
  return <Context.Provider value={active}>{children}</Context.Provider>;
}
export function useImmersiveMode() {
  const [active, setActive] = useState(false);
  const openerRef = useRef<FocusTarget>(null);
  const headingRef = useRef<FocusTarget>(null);
  const [session] = useState(() => createImmersiveSession<ReturnType<typeof captureFocus>>());
  const enter = useCallback(() => {
    if (session.enter(captureFocus(openerRef.current))) setActive(true);
  }, [session]);
  const exit = useCallback(() => {
    if (!session.exit()) return false;
    setActive(false);
    return true;
  }, [session]);
  useLayoutEffect(() => {
    const snapshot = session.takeRestoration();
    if (snapshot) restoreFocus(snapshot.opener === openerRef.current ? snapshot : {opener: null}, headingRef.current);
  }, [active, session]);
  return {active, enter, exit, openerRef, headingRef};
}
export function ImmersiveChrome({children, style}: {children: React.ReactNode; style?: StyleProp<ViewStyle>}) {
  const active = useContext(Context);
  const {reduced} = useMotionPolicy();
  const ref = useRef<FocusTarget>(null);
  const [opacity] = useState(() => new Animated.Value(active ? 0 : 1));
  useLayoutEffect(() => {
    setChromeHidden(ref.current, active);
    const target = active ? 0 : 1;
    if (reduced) { opacity.stopAnimation(); opacity.setValue(target); return; }
    const animation = Animated.timing(opacity, {toValue: target, duration: 220, useNativeDriver: Platform.OS !== "web"});
    animation.start();
    return () => animation.stop();
  }, [active, reduced, opacity]);
  return <Animated.View ref={ref} testID="room-chrome" style={[style, {opacity}]}
    pointerEvents={active ? "none" : "auto"} aria-hidden={active}
    accessibilityElementsHidden={active} importantForAccessibility={active ? "no-hide-descendants" : "auto"}>
    {children}
  </Animated.View>;
}
export function ImmersiveExit({active, onExit}: {active: boolean; onExit: () => boolean}) {
  const ref = useRef<FocusTarget>(null);
  useLayoutEffect(() => {
    if (!active) return;
    focusNode(ref.current);
    return listenForExit(onExit);
  }, [active, onExit]);
  if (!active) return null;
  return <Pressable ref={ref} testID="immersive-exit" style={s.exit}
    accessibilityRole="button" accessibilityLabel="Exit immersive mode"
    accessibilityHint="Return to the listening room controls without changing playback"
    accessibilityViewIsModal onAccessibilityEscape={onExit}
    onPress={event => { event.stopPropagation(); onExit(); }} />;
}
const s = StyleSheet.create({exit: {...StyleSheet.absoluteFill, zIndex: 1000, minWidth: 44, minHeight: 44}});
