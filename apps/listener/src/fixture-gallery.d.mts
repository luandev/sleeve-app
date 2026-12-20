export const SEED_REVISION: string;
export const CLOCK_MS: number;
export const START_THEME: string;
export const START_VIEWPORT: string;
export const START_FOCUS: string;
export const REQUIRED_CASES: string[];

export type GalleryExample = {
  id: string;
  component: "Action" | "TrackRow" | "RecordStage" | "StatusSurface";
  caseName: string;
  layout: "compact" | "wide";
  theme: "dark" | "light";
  role: string;
  accessibleName: string;
  visualState: string;
  selected: boolean;
  focused: boolean;
  disabled: boolean;
  permittedAction: string;
  wrap: boolean;
  minTarget: number;
  clip: boolean;
  title?: string;
  disc?: number;
  index?: number;
  duration?: number;
  albumId?: string;
  artist?: string;
  direction?: string;
  reducedMotion?: boolean;
  artwork?: { width: number; height: number; live: boolean };
};

export type GallerySnapshot = {
  revision: string;
  clockMs: number;
  network: boolean;
  theme: "dark" | "light";
  viewport: "compact" | "wide";
  reducedMotion: boolean;
  focus: string;
  focusOrder: string[];
  examples: GalleryExample[];
};

export function liveDependency(value: unknown): boolean;
export function validateSeed(seed: unknown): GallerySnapshot;
export function createSeed(): GallerySnapshot;
export function createFixtureGallery(): {
  snapshot: () => GallerySnapshot;
  reset: () => GallerySnapshot;
  setTheme: (theme: string) => GallerySnapshot;
  setViewport: (viewport: string) => GallerySnapshot;
  setReducedMotion: (reducedMotion: boolean) => GallerySnapshot;
  namedExamples: () => {
    id: string;
    name: string;
    role: string;
    accessibleName: string;
    focusOrder: string[];
    clip: boolean;
  }[];
};
