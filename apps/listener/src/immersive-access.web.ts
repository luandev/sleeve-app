import type {View} from "react-native";
export type FocusTarget = import("react").ComponentRef<typeof View>;
const element = (node: FocusTarget | null) => node as unknown as HTMLElement | null;
export function captureFocus(opener: FocusTarget | null) { return {opener}; }
export function focusNode(node: FocusTarget | null) {
  element(node)?.focus({preventScroll: true});
}
export function restoreFocus(snapshot: ReturnType<typeof captureFocus>, fallback: FocusTarget | null) {
  const opener = element(snapshot.opener);
  const available = opener?.isConnected && !opener.closest('[inert], [hidden]') && !opener.matches(':disabled, [aria-disabled="true"]');
  focusNode(available ? snapshot.opener : fallback);
}
export function setChromeHidden(node: FocusTarget | null, hidden: boolean) {
  const target = element(node);
  if (target) target.inert = hidden;
}
export function listenForExit(exit: () => boolean) {
  const handler = (event: KeyboardEvent) => {
    if (event.key !== "Escape" && event.key !== "BrowserBack" && !(event.altKey && event.key === "ArrowLeft")) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    exit();
  };
  document.addEventListener("keydown", handler, true);
  return () => document.removeEventListener("keydown", handler, true);
}
