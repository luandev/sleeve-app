import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {
  FALLBACK_THEME,
  RESOLUTION_VERSION,
  resolveTokens
} from '../context/token-resolution.mjs';
import {themes} from '../context/design-tokens.mjs';

const root = resolve(import.meta.dirname, '..');
const docPath = resolve(root, 'docs/features/token-resolution.md');
const modulePath = resolve(root, 'context/token-resolution.mjs');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Token resolution documentation is checked on a full checkout';

test('both themes resolve to frozen typed output without a player', () => {
  const dark = resolveTokens({theme: 'dark', version: RESOLUTION_VERSION});
  const light = resolveTokens({theme: 'light', version: RESOLUTION_VERSION});
  assert.equal(dark.ok, true);
  assert.equal(light.ok, true);
  assert.equal(dark.theme.version, RESOLUTION_VERSION);
  assert.equal(dark.theme.name, 'dark');
  assert.equal(light.theme.name, 'light');
  assert.equal(dark.theme.roles['text.primary'], themes.dark.color.ink);
  assert.equal(light.theme.roles['text.primary'], themes.light.color.ink);
  assert.equal(dark.theme.roles['surface.ground'], themes.dark.color.ground);
  assert.equal(light.theme.roles['focus.ring'], themes.light.color.focus);
  assert.equal(Object.isFrozen(dark.theme), true);
  assert.equal(Object.isFrozen(dark.theme.roles), true);
  assert.equal(Object.isFrozen(FALLBACK_THEME), true);
  assert.equal(FALLBACK_THEME.roles['text.primary'], themes.dark.color.ink);
});

test('aliases resolve and a complete override commits an immutable theme', () => {
  const aliases = {
    'text.primary': 'ink',
    ink: themes.dark.color.ink,
    'surface.ground': 'ground',
    ground: themes.dark.color.ground
  };
  const resolved = resolveTokens({
    theme: 'dark',
    version: RESOLUTION_VERSION,
    aliases,
    overrides: {'text.primary': '#f4f1e8'}
  });
  assert.equal(resolved.ok, true);
  assert.equal(resolved.theme.roles['text.primary'], '#f4f1e8');
  assert.equal(resolved.theme.roles.ink, undefined);
  assert.throws(() => {
    resolved.theme.roles['text.primary'] = '#000000';
  });
});

test('cycles, unknown versions and failed overrides keep the last valid theme', () => {
  const lastValid = resolveTokens({theme: 'light', version: RESOLUTION_VERSION}).theme;
  const cycle = resolveTokens({
    theme: 'dark',
    version: RESOLUTION_VERSION,
    aliases: {'amber.a': 'amber.b', 'amber.b': 'amber.a'},
    lastValid
  });
  assert.equal(cycle.ok, false);
  assert.match(cycle.reason, /cycle/);
  assert.equal(cycle.theme, lastValid);
  assert.equal(cycle.theme.roles['text.primary'], themes.light.color.ink);

  const unknown = resolveTokens({theme: 'dark', version: 2, lastValid});
  assert.equal(unknown.ok, false);
  assert.match(unknown.reason, /unknown version/);
  assert.equal(unknown.theme, lastValid);

  const failed = resolveTokens({
    theme: 'dark',
    version: RESOLUTION_VERSION,
    overrides: {'text.primary': 'red'},
    lastValid
  });
  assert.equal(failed.ok, false);
  assert.match(failed.reason, /invalid color|incomplete/);
  assert.equal(failed.theme, lastValid);
  assert.equal(failed.theme.name, 'light');
});

test('missing last valid theme uses the immutable fallback', () => {
  const failed = resolveTokens({theme: 'dark', version: 9});
  assert.equal(failed.ok, false);
  assert.equal(failed.theme, FALLBACK_THEME);
  assert.equal(failed.theme.name, 'dark');
});

test('resolver has no UI imports and records a token migration example', {skip: skipDoc}, () => {
  const source = readFileSync(modulePath, 'utf8');
  assert.doesNotMatch(source, /from ['"]react/);
  assert.doesNotMatch(source, /react-native/);
  assert.doesNotMatch(source, /design\.tsx/);
  const migrated = resolveTokens({theme: 'dark', version: RESOLUTION_VERSION});
  assert.equal(migrated.theme.roles['action.primary.fill'], themes.dark.color.accent);
  assert.equal(migrated.theme.roles['action.border'], themes.dark.color.border);
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#118',
    '#42',
    'immutable fallback',
    'unknown version',
    'cycle',
    'last valid',
    'no UI',
    'migration'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});
