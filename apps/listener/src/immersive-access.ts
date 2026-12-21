import {AccessibilityInfo, BackHandler, type View} from "react-native";
export type FocusTarget = import("react").ComponentRef<typeof View>;
export function captureFocus(opener: FocusTarget | null) { return {opener}; }
export function focusNode(node: FocusTarget | null) {
  if (!node) return;
  node.focus();
  AccessibilityInfo.sendAccessibilityEvent(node, "focus");
}
export function restoreFocus(snapshot: ReturnType<typeof captureFocus>, fallback: FocusTarget | null) {
  focusNode(snapshot.opener || fallback);
}
export function setChromeHidden(_node: FocusTarget | null, _hidden: boolean) {}
export function listenForExit(exit: () => boolean) {
  const subscription = BackHandler.addEventListener("hardwareBackPress", exit);
  return () => subscription.remove();
}
