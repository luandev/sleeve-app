import React, { lazy, Suspense } from "react";
import { ListeningRoom } from "../ListeningRoom";
import { audioProbeEnabled } from "../audioProbeEnabled";

const Probe = __DEV__ && audioProbeEnabled
  ? lazy(() => import("../AudioProbe").then(({ AudioProbe }) => ({ default: AudioProbe })))
  : null;

export default function Entry() {
  return Probe ? <Suspense fallback={null}><Probe /></Suspense> : <ListeningRoom />;
}
export { ErrorRecovery as ErrorBoundary } from "../ErrorRecovery";
