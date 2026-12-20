export const TOKEN_VERSION = 1;
export const ARTWORK = Object.freeze(['#000000', '#ffffff', '#ff00aa']);
export const THRESHOLDS = Object.freeze({
  'text-normal': 4.5,
  'text-large': 3,
  'control-boundary': 3
});

const dark = Object.freeze({
  name: 'dark',
  color: Object.freeze({
    ink: '#f4f1e8',
    muted: '#bec8c0',
    ground: '#101c1a',
    panel: '#20312e',
    accent: '#deebbd',
    onAccent: '#101c1a',
    focus: '#b9e6ca',
    selected: '#deebbd',
    border: '#6d8278'
  }),
  type: Object.freeze({body: 16, title: 28, note: 13}),
  space: Object.freeze({small: 8, medium: 16, large: 24, room: 40}),
  radius: 16,
  target: 48,
  motion: Object.freeze({feedback: 120, orientation: 220, atmosphere: 1400})
});

const light = Object.freeze({
  name: 'light',
  color: Object.freeze({
    ink: '#17231b',
    muted: '#3d4a44',
    ground: '#f4f1e8',
    panel: '#e7efe6',
    accent: '#1f4d38',
    onAccent: '#f4f1e8',
    focus: '#0f3d2e',
    selected: '#1f4d38',
    border: '#3d4a44'
  }),
  type: Object.freeze({body: 16, title: 28, note: 13}),
  space: Object.freeze({small: 8, medium: 16, large: 24, room: 40}),
  radius: 16,
  target: 48,
  motion: Object.freeze({feedback: 120, orientation: 220, atmosphere: 1400})
});

export const themes = Object.freeze({dark, light});
export const HISTORICAL_NATIVE_BORDER = '#52645b';

function parseColor(value) {
  if (typeof value !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(value)) {
    throw new Error(`invalid color ${value}`);
  }
  return {
    r: Number.parseInt(value.slice(1, 3), 16),
    g: Number.parseInt(value.slice(3, 5), 16),
    b: Number.parseInt(value.slice(5, 7), 16),
    a: 1
  };
}

function channel(value) {
  const scaled = value / 255;
  return scaled <= 0.04045 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
}

function luminance(color) {
  return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
}

export function contrastRatio(foreground, background) {
  const first = luminance(parseColor(foreground));
  const second = luminance(parseColor(background));
  const [hi, lo] = first > second ? [first, second] : [second, first];
  return (hi + 0.05) / (lo + 0.05);
}

function composite(foreground, background, alpha) {
  return {
    r: Math.round(foreground.r * alpha + background.r * (1 - alpha)),
    g: Math.round(foreground.g * alpha + background.g * (1 - alpha)),
    b: Math.round(foreground.b * alpha + background.b * (1 - alpha)),
    a: 1
  };
}

function hex({r, g, b}) {
  return `#${[r, g, b].map(value => value.toString(16).padStart(2, '0')).join('')}`;
}

function assertFinite(name, value) {
  if (!Number.isFinite(value)) throw new Error(`${name} must be finite`);
}

function applyOverrides(theme, overrides) {
  if (!overrides || typeof overrides !== 'object') return theme;
  const next = {
    ...theme,
    color: {...theme.color},
    type: {...theme.type},
    space: {...theme.space},
    motion: {...theme.motion}
  };
  for (const [key, value] of Object.entries(overrides)) {
    if (key === 'color' && value && typeof value === 'object') {
      for (const [role, color] of Object.entries(value)) {
        if (!(role in next.color)) throw new Error(`unknown color override ${role}`);
        parseColor(color);
        next.color[role] = color;
      }
      continue;
    }
    if (key === 'type' && value && typeof value === 'object') {
      for (const [role, size] of Object.entries(value)) {
        if (!(role in next.type)) throw new Error(`unknown type override ${role}`);
        assertFinite(`type.${role}`, size);
        next.type[role] = size;
      }
      continue;
    }
    throw new Error(`unknown override ${key}`);
  }
  return next;
}

export function measureTheme(theme) {
  const pairs = [
    ['text.primary on surface.ground', theme.color.ink, theme.color.ground, 'text-normal'],
    ['text.note on surface.ground', theme.color.muted, theme.color.ground, 'text-normal'],
    ['text.onAccent on action.primary.fill', theme.color.onAccent, theme.color.accent, 'text-normal'],
    ['text.primary on surface.panel', theme.color.ink, theme.color.panel, 'text-normal'],
    ['text.note on surface.panel', theme.color.muted, theme.color.panel, 'text-normal'],
    ['action.primary.fill on surface.ground', theme.color.accent, theme.color.ground, 'control-boundary'],
    ['focus.ring on surface.ground', theme.color.focus, theme.color.ground, 'control-boundary'],
    ['action.border on surface.ground', theme.color.border, theme.color.ground, 'control-boundary'],
    ['action.selected on surface.ground', theme.color.selected, theme.color.ground, 'control-boundary']
  ];
  return pairs.map(([pair, foreground, background, kind]) => ({
    pair,
    kind,
    ratio: contrastRatio(foreground, background),
    minimum: THRESHOLDS[kind]
  }));
}

export function assertReadable(theme) {
  for (const measured of measureTheme(theme)) {
    if (measured.ratio + 1e-9 < measured.minimum) {
      throw new Error(`${measured.pair}: ${measured.ratio.toFixed(2)}:1 is below ${measured.minimum}:1`);
    }
  }
  for (const sample of ARTWORK) {
    const panel = parseColor(theme.color.panel);
    const painted = hex(composite(panel, parseColor(sample), 0.93));
    const ink = contrastRatio(theme.color.ink, painted);
    const note = contrastRatio(theme.color.muted, painted);
    if (ink + 1e-9 < THRESHOLDS['text-normal']) {
      throw new Error(`text.primary on surface.panel over ${sample}: ${ink.toFixed(2)}:1 is below 4.5:1`);
    }
    if (note + 1e-9 < THRESHOLDS['text-normal']) {
      throw new Error(`text.note on surface.panel over ${sample}: ${note.toFixed(2)}:1 is below 4.5:1`);
    }
  }
  return true;
}

/**
 * @param {{
 *   theme?: string,
 *   overrides?: Record<string, unknown>,
 *   contrastEvidence?: boolean,
 *   textScale?: number
 * }} [input]
 */
export function resolveTheme({
  theme = 'dark',
  overrides = {},
  contrastEvidence = false,
  textScale = 1
} = {}) {
  if (!themes[theme]) throw new Error(`unknown theme ${theme}`);
  if (contrastEvidence !== true) throw new Error('missing contrast evidence');
  assertFinite('textScale', textScale);
  if (textScale <= 0) throw new Error('textScale must be positive');
  const resolved = applyOverrides(themes[theme], overrides);
  if (resolved.target < 48) throw new Error('target must stay at least 48');
  assertReadable(resolved);
  const scaledType = Object.fromEntries(
    Object.entries(resolved.type).map(([role, size]) => [role, size * textScale])
  );
  return Object.freeze({
    version: TOKEN_VERSION,
    theme,
    color: Object.freeze({...resolved.color}),
    type: Object.freeze(scaledType),
    space: Object.freeze({...resolved.space}),
    radius: resolved.radius,
    target: resolved.target,
    motion: Object.freeze({...resolved.motion}),
    focus: resolved.color.focus,
    selected: resolved.color.selected
  });
}

export function historicalBorderRatio() {
  return contrastRatio(HISTORICAL_NATIVE_BORDER, themes.dark.color.ground);
}
