import {themes} from './design-tokens.mjs';

export const RESOLUTION_VERSION = 1;

const DEFAULT_ALIASES = Object.freeze({
  'surface.ground': 'ground',
  'surface.panel': 'panel',
  'text.primary': 'ink',
  'text.note': 'muted',
  'action.primary.fill': 'accent',
  'text.onAccent': 'onAccent',
  'focus.ring': 'focus',
  'action.border': 'border',
  'action.selected': 'selected'
});

const COLOR = /^#[0-9a-fA-F]{6}$/;

/**
 * @typedef {{
 *   version: number,
 *   name: string,
 *   roles: Readonly<Record<string, string>>
 * }} ResolvedTheme
 *
 * @typedef {{
 *   ok: boolean,
 *   theme: ResolvedTheme,
 *   reason?: string
 * }} ResolutionResult
 */

function freezeTheme(name, roles) {
  return Object.freeze({
    version: RESOLUTION_VERSION,
    name,
    roles: Object.freeze({...roles})
  });
}

function isColor(value) {
  return typeof value === 'string' && COLOR.test(value);
}

function resolveAlias(aliases, role, path = []) {
  if (path.includes(role)) {
    throw new Error(`cycle ${[...path, role].join(' -> ')}`);
  }
  if (!(role in aliases)) throw new Error(`missing role ${role}`);
  const next = aliases[role];
  if (isColor(next)) return next;
  if (typeof next !== 'string' || !next) throw new Error(`incomplete alias ${role}`);
  return resolveAlias(aliases, next, [...path, role]);
}

function paletteFor(themeName) {
  const theme = themes[themeName];
  if (!theme) throw new Error(`unknown theme ${themeName}`);
  return {
    ...DEFAULT_ALIASES,
    ...theme.color
  };
}

function resolveRoles(aliases, overrides) {
  const roles = {};
  const names = Object.keys(aliases).filter(name => name.includes('.'));
  if (names.length === 0) throw new Error('incomplete aliases');
  for (const name of names) {
    roles[name] = resolveAlias(aliases, name);
  }
  if (overrides && typeof overrides === 'object') {
    for (const [name, value] of Object.entries(overrides)) {
      if (!name.includes('.')) throw new Error(`incomplete override ${name}`);
      if (!isColor(value)) throw new Error(`invalid color ${value}`);
      if (!(name in roles) && !(name in aliases)) throw new Error(`unknown override ${name}`);
      roles[name] = value;
    }
  }
  for (const [name, value] of Object.entries(roles)) {
    if (!isColor(value)) throw new Error(`incomplete role ${name}`);
  }
  return roles;
}

const fallbackRoles = resolveRoles(paletteFor('dark'));
export const FALLBACK_THEME = freezeTheme('dark', fallbackRoles);

/**
 * @param {{
 *   theme?: string,
 *   version?: number,
 *   aliases?: Record<string, string>,
 *   overrides?: Record<string, string>,
 *   lastValid?: ResolvedTheme | null
 * }} [input]
 * @returns {ResolutionResult}
 */
export function resolveTokens({
  theme = 'dark',
  version = RESOLUTION_VERSION,
  aliases,
  overrides = {},
  lastValid = null
} = {}) {
  const retained = lastValid && Object.isFrozen(lastValid) ? lastValid : FALLBACK_THEME;
  try {
    if (version !== RESOLUTION_VERSION) throw new Error(`unknown version ${version}`);
    const table = aliases ? {...aliases} : paletteFor(theme);
    if (!aliases && !themes[theme]) throw new Error(`unknown theme ${theme}`);
    const roles = resolveRoles(table, overrides);
    return Object.freeze({
      ok: true,
      theme: freezeTheme(aliases ? theme : theme, roles)
    });
  } catch (error) {
    return Object.freeze({
      ok: false,
      theme: retained,
      reason: error instanceof Error ? error.message : 'resolution failed'
    });
  }
}
