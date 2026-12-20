export const SEED_REVISION = 'gallery-1';
export const CLOCK_MS = 0;
export const START_THEME = 'dark';
export const START_VIEWPORT = 'compact';
export const START_FOCUS = 'gallery-reset';

const REQUIRED_CASES = [
  'busy',
  'empty',
  'disabled',
  'selected',
  'error',
  'focus',
  'partial',
  'refreshing',
  'offline',
  'restricted',
  'long-translation',
  'rtl',
  'no-art',
  'extreme-artwork',
  'reset',
  'reduced-motion',
  'dark',
  'light',
  'compact',
  'wide'
];

const LIVE_MARKERS = [
  /https?:\/\//i,
  /\/api\//i,
  /plex/i,
  /token/i,
  /library\//i,
  /192\.168\./,
  /10\.\d+\.\d+\.\d+/
];

function freeze(value) {
  return Object.freeze(value);
}

const EXAMPLES = freeze([
  freeze({
    id: 'action-play-selected-compact',
    component: 'Action',
    caseName: 'selected',
    layout: 'compact',
    theme: 'dark',
    role: 'button',
    accessibleName: 'Play Amber',
    visualState: 'selected',
    selected: true,
    focused: false,
    disabled: false,
    permittedAction: 'press',
    wrap: true,
    minTarget: 48,
    clip: false
  }),
  freeze({
    id: 'action-play-focused-compact',
    component: 'Action',
    caseName: 'focus',
    layout: 'compact',
    theme: 'dark',
    role: 'button',
    accessibleName: 'Play Amber',
    visualState: 'focused',
    selected: false,
    focused: true,
    disabled: false,
    permittedAction: 'press',
    wrap: true,
    minTarget: 48,
    clip: false
  }),
  freeze({
    id: 'action-browse-busy-compact',
    component: 'Action',
    caseName: 'busy',
    layout: 'compact',
    theme: 'dark',
    role: 'button',
    accessibleName: 'Browse records',
    visualState: 'busy',
    selected: false,
    focused: false,
    disabled: true,
    permittedAction: 'none',
    wrap: true,
    minTarget: 48,
    clip: false
  }),
  freeze({
    id: 'action-retry-failed-wide',
    component: 'Action',
    caseName: 'error',
    layout: 'wide',
    theme: 'dark',
    role: 'button',
    accessibleName: 'Retry Amber',
    visualState: 'failed',
    selected: false,
    focused: false,
    disabled: false,
    permittedAction: 'press',
    wrap: true,
    minTarget: 48,
    clip: false
  }),
  freeze({
    id: 'action-play-disabled-compact',
    component: 'Action',
    caseName: 'disabled',
    layout: 'compact',
    theme: 'light',
    role: 'button',
    accessibleName: 'Play Amber',
    visualState: 'disabled',
    selected: false,
    focused: false,
    disabled: true,
    permittedAction: 'none',
    wrap: true,
    minTarget: 48,
    clip: false
  }),
  freeze({
    id: 'action-long-translation-wide',
    component: 'Action',
    caseName: 'long-translation',
    layout: 'wide',
    theme: 'light',
    role: 'button',
    accessibleName: 'Browse the invented amber ledger collection now',
    visualState: 'idle',
    selected: false,
    focused: false,
    disabled: false,
    permittedAction: 'press',
    wrap: true,
    minTarget: 48,
    clip: false
  }),
  freeze({
    id: 'track-inspect-selected-compact',
    component: 'TrackRow',
    caseName: 'selected',
    layout: 'compact',
    theme: 'dark',
    role: 'button',
    accessibleName: 'Inspect Shared Light, disc 1',
    visualState: 'selected',
    selected: true,
    focused: false,
    disabled: false,
    permittedAction: 'inspect',
    wrap: true,
    minTarget: 48,
    clip: false,
    title: 'Shared Light',
    disc: 1,
    index: 1,
    duration: 180000
  }),
  freeze({
    id: 'track-play-focused-wide',
    component: 'TrackRow',
    caseName: 'focus',
    layout: 'wide',
    theme: 'dark',
    role: 'button',
    accessibleName: 'Play Shared Light, disc 2',
    visualState: 'focused',
    selected: false,
    focused: true,
    disabled: false,
    permittedAction: 'press',
    wrap: true,
    minTarget: 48,
    clip: false,
    title: 'Shared Light',
    disc: 2,
    index: 1,
    duration: 181000
  }),
  freeze({
    id: 'status-empty-compact',
    component: 'StatusSurface',
    caseName: 'empty',
    layout: 'compact',
    theme: 'dark',
    role: 'text',
    accessibleName: 'No records in this gallery',
    visualState: 'empty',
    selected: false,
    focused: false,
    disabled: false,
    permittedAction: 'none',
    wrap: true,
    minTarget: 48,
    clip: false
  }),
  freeze({
    id: 'status-partial-wide',
    component: 'StatusSurface',
    caseName: 'partial',
    layout: 'wide',
    theme: 'dark',
    role: 'text',
    accessibleName: 'Partial gallery load',
    visualState: 'partial',
    selected: false,
    focused: false,
    disabled: false,
    permittedAction: 'none',
    wrap: true,
    minTarget: 48,
    clip: false
  }),
  freeze({
    id: 'status-refreshing-compact',
    component: 'StatusSurface',
    caseName: 'refreshing',
    layout: 'compact',
    theme: 'light',
    role: 'text',
    accessibleName: 'Refreshing gallery',
    visualState: 'refreshing',
    selected: false,
    focused: false,
    disabled: false,
    permittedAction: 'none',
    wrap: true,
    minTarget: 48,
    clip: false
  }),
  freeze({
    id: 'status-offline-compact',
    component: 'StatusSurface',
    caseName: 'offline',
    layout: 'compact',
    theme: 'dark',
    role: 'text',
    accessibleName: 'Gallery offline',
    visualState: 'offline',
    selected: false,
    focused: true,
    disabled: false,
    permittedAction: 'retry',
    wrap: true,
    minTarget: 48,
    clip: false
  }),
  freeze({
    id: 'status-restricted-wide',
    component: 'StatusSurface',
    caseName: 'restricted',
    layout: 'wide',
    theme: 'light',
    role: 'text',
    accessibleName: 'Restricted gallery item',
    visualState: 'restricted',
    selected: false,
    focused: false,
    disabled: false,
    permittedAction: 'none',
    wrap: true,
    minTarget: 48,
    clip: false
  }),
  freeze({
    id: 'stage-no-art-compact',
    component: 'RecordStage',
    caseName: 'no-art',
    layout: 'compact',
    theme: 'dark',
    role: 'region',
    accessibleName: 'Amber Ledger cover unavailable',
    visualState: 'empty',
    selected: false,
    focused: false,
    disabled: false,
    permittedAction: 'browse',
    wrap: true,
    minTarget: 48,
    clip: false,
    albumId: 'local:amber-ledger',
    title: 'Amber Ledger',
    artist: 'North Desk'
  }),
  freeze({
    id: 'stage-rtl-wide',
    component: 'RecordStage',
    caseName: 'rtl',
    layout: 'wide',
    theme: 'light',
    role: 'region',
    accessibleName: 'سجل العنبر',
    visualState: 'idle',
    selected: false,
    focused: false,
    disabled: false,
    permittedAction: 'browse',
    wrap: true,
    minTarget: 48,
    clip: false,
    albumId: 'local:amber-rtl',
    title: 'سجل العنبر',
    artist: 'مكتب الشمال',
    direction: 'rtl'
  }),
  freeze({
    id: 'stage-extreme-artwork-wide',
    component: 'RecordStage',
    caseName: 'extreme-artwork',
    layout: 'wide',
    theme: 'dark',
    role: 'region',
    accessibleName: 'Extreme artwork fallback',
    visualState: 'empty',
    selected: false,
    focused: false,
    disabled: false,
    permittedAction: 'browse',
    wrap: true,
    minTarget: 48,
    clip: false,
    albumId: 'local:amber-extreme',
    title: 'Amber Ledger Extreme',
    artist: 'North Desk',
    artwork: freeze({width: 4096, height: 64, live: false})
  }),
  freeze({
    id: 'gallery-reset-compact',
    component: 'Action',
    caseName: 'reset',
    layout: 'compact',
    theme: 'dark',
    role: 'button',
    accessibleName: 'Reset gallery',
    visualState: 'idle',
    selected: false,
    focused: true,
    disabled: false,
    permittedAction: 'reset',
    wrap: true,
    minTarget: 48,
    clip: false
  }),
  freeze({
    id: 'gallery-reduced-motion-wide',
    component: 'Action',
    caseName: 'reduced-motion',
    layout: 'wide',
    theme: 'dark',
    role: 'button',
    accessibleName: 'Play Amber',
    visualState: 'idle',
    selected: false,
    focused: false,
    disabled: false,
    permittedAction: 'press',
    wrap: true,
    minTarget: 48,
    clip: false,
    reducedMotion: true
  })
]);

function textOf(value) {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.map(textOf).join(' ');
  if (typeof value === 'object') return Object.values(value).map(textOf).join(' ');
  return '';
}

export function liveDependency(value) {
  const text = textOf(value);
  return LIVE_MARKERS.some(marker => marker.test(text));
}

export function validateSeed(seed) {
  if (!seed || typeof seed !== 'object') throw new Error('seed required');
  if (seed.revision !== SEED_REVISION) throw new Error('seed revision required');
  if (seed.clockMs !== CLOCK_MS) throw new Error('deterministic time required');
  if (seed.network !== false) throw new Error('live dependency');
  if (!Array.isArray(seed.examples) || seed.examples.length === 0) throw new Error('examples required');
  if (liveDependency(seed)) throw new Error('live dependency');
  const ids = new Set();
  const cases = new Set();
  const layouts = new Set();
  const themes = new Set();
  for (const example of seed.examples) {
    if (!example?.id || ids.has(example.id)) throw new Error('duplicate or missing id');
    ids.add(example.id);
    if (typeof example.accessibleName !== 'string' || !example.accessibleName.trim()) {
      throw new Error('accessible name required');
    }
    if (typeof example.role !== 'string' || !example.role.trim()) throw new Error('role required');
    if (!['Action', 'TrackRow', 'RecordStage', 'StatusSurface'].includes(example.component)) {
      throw new Error(`${example.id}: component required`);
    }
    if (!['compact', 'wide'].includes(example.layout)) throw new Error(`${example.id}: layout required`);
    if (!['dark', 'light'].includes(example.theme)) throw new Error(`${example.id}: theme required`);
    if (example.wrap !== true || example.clip !== false || example.minTarget < 48) {
      throw new Error(`${example.id}: clipping rejected`);
    }
    if (example.albumId && !String(example.albumId).startsWith('local:')) {
      throw new Error('live dependency');
    }
    if (example.thumb) throw new Error('live dependency');
    cases.add(example.caseName);
    layouts.add(example.layout);
    themes.add(example.theme);
  }
  for (const name of REQUIRED_CASES) {
    if (name === 'dark' || name === 'light') {
      if (!themes.has(name)) throw new Error(`missing case ${name}`);
      continue;
    }
    if (name === 'compact' || name === 'wide') {
      if (!layouts.has(name)) throw new Error(`missing case ${name}`);
      continue;
    }
    if (!cases.has(name)) throw new Error(`missing case ${name}`);
  }
  if (!Array.isArray(seed.focusOrder) || seed.focusOrder.length === 0) {
    throw new Error('focus order required');
  }
  for (const name of seed.focusOrder) {
    if (typeof name !== 'string' || !name.trim()) throw new Error('focus order required');
  }
  return seed;
}

export function createSeed() {
  return validateSeed({
    revision: SEED_REVISION,
    clockMs: CLOCK_MS,
    network: false,
    theme: START_THEME,
    viewport: START_VIEWPORT,
    reducedMotion: false,
    focus: START_FOCUS,
    focusOrder: freeze([
      'Reset gallery',
      'Play Amber',
      'Browse records',
      'Inspect Shared Light, disc 1',
      'Play Shared Light, disc 2',
      'Retry Amber'
    ]),
    examples: EXAMPLES
  });
}

export function createFixtureGallery() {
  let seed = createSeed();

  function snapshot() {
    return {
      revision: seed.revision,
      clockMs: seed.clockMs,
      network: seed.network,
      theme: seed.theme,
      viewport: seed.viewport,
      reducedMotion: seed.reducedMotion,
      focus: seed.focus,
      focusOrder: [...seed.focusOrder],
      examples: seed.examples.map(example => ({...example}))
    };
  }

  return {
    snapshot,
    reset() {
      seed = createSeed();
      return snapshot();
    },
    setTheme(theme) {
      if (!['dark', 'light'].includes(theme)) throw new Error('theme required');
      seed = validateSeed({...snapshot(), theme, examples: seed.examples, focusOrder: seed.focusOrder});
      return snapshot();
    },
    setViewport(viewport) {
      if (!['compact', 'wide'].includes(viewport)) throw new Error('viewport required');
      seed = validateSeed({...snapshot(), viewport, examples: seed.examples, focusOrder: seed.focusOrder});
      return snapshot();
    },
    setReducedMotion(reducedMotion) {
      seed = validateSeed({
        ...snapshot(),
        reducedMotion: reducedMotion === true,
        examples: seed.examples,
        focusOrder: seed.focusOrder
      });
      return snapshot();
    },
    namedExamples() {
      return seed.examples.map(example => ({
        id: example.id,
        name: `${example.id}-${example.theme}-${example.layout}-${seed.reducedMotion ? 'reduced' : 'motion'}`,
        role: example.role,
        accessibleName: example.accessibleName,
        focusOrder: [...seed.focusOrder],
        clip: example.clip
      }));
    }
  };
}

export {REQUIRED_CASES};
