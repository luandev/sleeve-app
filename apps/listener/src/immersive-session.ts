// One entry owns one exit and one focus restoration, independent of rendering.
export function createImmersiveSession<T>() {
  let active = false;
  let captured: T | null = null;
  let pending: T | null = null;
  return {
    enter(snapshot: T) {
      if (active) return false;
      active = true;
      captured = snapshot;
      pending = null;
      return true;
    },
    exit() {
      if (!active) return false;
      active = false;
      pending = captured;
      captured = null;
      return true;
    },
    takeRestoration() {
      const snapshot = pending;
      pending = null;
      return snapshot;
    },
  };
}
