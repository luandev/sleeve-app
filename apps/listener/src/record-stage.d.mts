export function queueIdentity(entry: {
  queueIndex: number;
  track: { id: string; disc?: number };
}): string;
export function assertSingleOwner(owners: string[]): string;
export function createRecordSession(): {
  inspect: (identity: string) => {
    generation: number;
    inspected: string | null;
    current: string | null;
    playCalls: string[];
    renderCount: number;
  };
  play: (
    identity: string,
    seenGeneration?: number,
  ) => {
    accepted: boolean;
    reason?: string;
    identity?: string;
    generation: number;
    inspected: string | null;
    current: string | null;
    playCalls: string[];
    renderCount: number;
  };
  replaceQueue: (nextCurrent?: string | null) => {
    generation: number;
    inspected: string | null;
    current: string | null;
    playCalls: string[];
    renderCount: number;
  };
  snapshot: () => {
    generation: number;
    inspected: string | null;
    current: string | null;
    playCalls: string[];
    renderCount: number;
  };
  generation: () => number;
};
export function presentRows(
  entries: { queueIndex: number; track: { id: string; title: string; disc?: number } }[],
  options?: { currentIdentity?: string | null; inspectedIdentity?: string | null },
): {
  identity: string;
  title: string;
  disc: number;
  selected: boolean;
  inspected: boolean;
  playLabel: string;
  inspectLabel: string;
}[];
