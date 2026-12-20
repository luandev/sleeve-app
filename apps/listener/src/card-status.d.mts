export const SCHEMA_VERSION: number;
export const ELIGIBLE_CARDS: string[];
export const POLL_DELAYS_MS: number[];

export function statusCopy(snapshot: unknown): {
  ready: number;
  eligible: number | null;
  visible: string;
  spoken: string;
};

export function createStatusSession(): {
  select: (albumId: string, trackId?: string | null) => { generation: number; albumId: string; trackId: string | null };
  setVisible: (next: boolean) => void;
  dispose: () => void;
  accept: (reply: {
    albumId: string;
    trackId?: string | null;
    generation?: number;
    revision: number;
    visible: string;
    spoken: string;
  }) => {
    accepted: boolean;
    reason?: string;
    announce?: boolean;
    spoken?: string | null;
    mediaRestart: boolean;
    focusSteal: boolean;
    snapshot?: unknown;
  };
  acceptNotModified: () => {
    accepted: boolean;
    reason?: string;
    announce?: boolean;
    spoken?: string | null;
    mediaRestart: boolean;
    focusSteal: boolean;
    snapshot?: unknown;
    notModified?: boolean;
  };
  nextPollMs: () => number | null;
  snapshot: () => unknown;
  generation: () => number;
};
