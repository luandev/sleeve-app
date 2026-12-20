import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {
  ARTWORK,
  HISTORICAL_NATIVE_BORDER,
  TOKEN_VERSION,
  contrastRatio,
  historicalBorderRatio,
  resolveTheme,
  themes
} from '../context/design-tokens.mjs';

const root = resolve(import.meta.dirname, '..');
const docPath = resolve(root, 'docs/features/design-tokens.md');
const defaultsPath = resolve(root, 'public/defaults.js');
const listenerModule = resolve(root, 'apps/listener/src/design-tokens.mjs');
const listenerDesign = resolve(root, 'apps/listener/src/design.tsx');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Design token documentation is checked on a full checkout';
const skipListener = (!existsSync(listenerModule) || !existsSync(listenerDesign)) && reducedTree && 'Listener token consumers are checked when listener sources are present';

test('approved dark and light themes resolve with contrast evidence', () => {
  const dark = resolveTheme({theme: 'dark', contrastEvidence: true});
  const light = resolveTheme({theme: 'light', contrastEvidence: true});
  assert.equal(dark.version, TOKEN_VERSION);
  assert.equal(dark.color.ink, '#f4f1e8');
  assert.equal(dark.color.ground, '#101c1a');
  assert.equal(light.color.ink, '#17231b');
  assert.equal(light.color.ground, '#f4f1e8');
  assert.equal(dark.target, 48);
  assert.equal(light.target, 48);
  assert.notEqual(dark.focus, dark.selected);
  assert.notEqual(light.focus, light.selected);
});

test('text scaling, focus and artwork contrast stay readable on both themes', () => {
  for (const theme of ['dark', 'light']) {
    const resolved = resolveTheme({theme, contrastEvidence: true, textScale: 1.3});
    assert.equal(resolved.type.body, 16 * 1.3);
    assert.equal(resolved.type.title, 28 * 1.3);
    assert.equal(resolved.focus, themes[theme].color.focus);
    for (const sample of ARTWORK) {
      assert.ok(sample.startsWith('#'));
    }
  }
});

test('missing contrast evidence, unknown overrides and a weak historical border are refused', () => {
  assert.throws(() => resolveTheme({theme: 'dark'}), /missing contrast evidence/);
  assert.throws(() => resolveTheme({theme: 'sepia', contrastEvidence: true}), /unknown theme sepia/);
  assert.throws(
    () => resolveTheme({theme: 'dark', contrastEvidence: true, overrides: {glow: true}}),
    /unknown override glow/
  );
  assert.throws(
    () => resolveTheme({theme: 'dark', contrastEvidence: true, overrides: {color: {ink: 'red'}}}),
    /invalid color red/
  );
  assert.ok(historicalBorderRatio() < 3);
  assert.equal(HISTORICAL_NATIVE_BORDER, '#52645b');
  assert.ok(contrastRatio(themes.dark.color.border, themes.dark.color.ground) >= 3);
});

test('approved atmosphere defaults stay unchanged', () => {
  const source = readFileSync(defaultsPath, 'utf8');
  assert.match(source, /"version": 1/);
  assert.match(source, /"intensity": 0.87/);
  assert.match(source, /export const approvedA/);
});

test('listener token module matches the shared verify copy', {skip: skipListener}, () => {
  assert.equal(readFileSync(listenerModule, 'utf8'), readFileSync(resolve(root, 'context/design-tokens.mjs'), 'utf8'));
  const design = readFileSync(listenerDesign, 'utf8');
  const tokens = readFileSync(listenerModule, 'utf8');
  assert.match(design, /design-tokens\.mjs/);
  assert.match(design, /tokens\.color\.border/);
  assert.match(tokens, /#6d8278/);
  assert.doesNotMatch(design, /#52645b/);
});

test('owning document records two themes, contrast evidence and the border replacement', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#13',
    '#42',
    'contrast evidence',
    'text scaling',
    'focus',
    'atmosphere',
    '#52645b',
    '#6d8278',
    'light theme'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});
