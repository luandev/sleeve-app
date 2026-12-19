import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(import.meta.dirname, 'fixtures/semantic-roles.json');
const thresholds = {'text-normal': 4.5, 'text-large': 3, 'control-boundary': 3};
const sourceCheckout = existsSync(resolve(root, '.git'));

function loadFixture(path = fixturePath) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function parseColor(value) {
  if (typeof value !== 'string' || !value.trim()) throw new Error('color required');
  const color = value.trim();
  if (color.startsWith('#')) {
    let hex = color.slice(1);
    let alpha = 1;
    if (hex.length === 8) {
      alpha = Number.parseInt(hex.slice(6, 8), 16) / 255;
      hex = hex.slice(0, 6);
    }
    if (hex.length === 3) hex = hex.split('').map(part => part + part).join('');
    if (!/^[0-9a-fA-F]{6}$/.test(hex)) throw new Error(`invalid color ${value}`);
    return {
      r: Number.parseInt(hex.slice(0, 2), 16),
      g: Number.parseInt(hex.slice(2, 4), 16),
      b: Number.parseInt(hex.slice(4, 6), 16),
      a: alpha
    };
  }
  const match = color.match(/^rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)(?:\s*,\s*([0-9.]+))?\s*\)$/);
  if (!match) throw new Error(`invalid color ${value}`);
  return {r: Number(match[1]), g: Number(match[2]), b: Number(match[3]), a: match[4] == null ? 1 : Number(match[4])};
}

function composite(foreground, background) {
  const alpha = foreground.a + background.a * (1 - foreground.a);
  if (alpha === 0) return {r: 0, g: 0, b: 0, a: 0};
  return {
    r: (foreground.r * foreground.a + background.r * background.a * (1 - foreground.a)) / alpha,
    g: (foreground.g * foreground.a + background.g * background.a * (1 - foreground.a)) / alpha,
    b: (foreground.b * foreground.a + background.b * background.a * (1 - foreground.a)) / alpha,
    a: alpha
  };
}

function channel(value) {
  const scaled = value / 255;
  return scaled <= 0.04045 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
}

function luminance(color) {
  return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
}

function contrastRatio(foreground, background) {
  const first = luminance(foreground);
  const second = luminance(background);
  const lighter = Math.max(first, second);
  const darker = Math.min(first, second);
  return (lighter + 0.05) / (darker + 0.05);
}

function roleMap(fixture) {
  return Object.fromEntries(fixture.roles.map(role => [role.id, role]));
}

function resolvedDark(role) {
  if (role.dark) return role.dark;
  if (role.fallback) return role.fallback;
  throw new Error(`${role.id}: dark value unavailable`);
}

function surfacesFor(pair, fixture, roles) {
  const background = roles[pair.background];
  if (!background) throw new Error(`${pair.foreground} on ${pair.background}: missing background role`);
  const base = parseColor(resolvedDark(background));
  if (base.a >= 1 || !pair.compositeArtwork) return [{name: pair.background, color: base.a >= 1 ? base : composite(base, parseColor(resolvedDark(roles[pair.underlay])))}];
  return fixture.artwork.map(sample => ({
    name: `${pair.background} over ${sample}`,
    color: composite(base, parseColor(sample))
  }));
}

function measurePair(pair, fixture, roles) {
  const foreground = roles[pair.foreground];
  if (!foreground) throw new Error(`${pair.foreground} on ${pair.background}: missing foreground role`);
  const ink = parseColor(resolvedDark(foreground));
  return surfacesFor(pair, fixture, roles).map(surface => {
    const painted = ink.a >= 1 ? ink : composite(ink, surface.color);
    return {
      pair: `${pair.foreground} on ${pair.background}`,
      surface: surface.name,
      ratio: contrastRatio(painted, surface.color),
      kind: pair.kind
    };
  });
}

function assertReadable(pair, fixture, roles) {
  const minimum = thresholds[pair.kind];
  if (!minimum) throw new Error(`${pair.foreground} on ${pair.background}: unknown kind`);
  for (const measured of measurePair(pair, fixture, roles)) {
    if (measured.ratio + 1e-9 < minimum) {
      throw new Error(`${measured.pair}: ${measured.ratio.toFixed(2)}:1 is below ${minimum}:1`);
    }
  }
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (!Array.isArray(fixture.roles) || fixture.roles.length === 0) throw new Error('roles required');
  if (!Array.isArray(fixture.pairs) || fixture.pairs.length === 0) throw new Error('pairs required');
  if (!Array.isArray(fixture.artwork) || fixture.artwork.length === 0) throw new Error('artwork fixtures required');
  const ids = new Set();
  for (const role of fixture.roles) {
    if (!role?.id || ids.has(role.id)) throw new Error(`${role?.id || 'role'}: unique id required`);
    ids.add(role.id);
    for (const field of ['role', 'alias', 'platform', 'consumer', 'pairedSurface', 'fallback', 'source']) {
      if (typeof role[field] !== 'string' || !role[field].trim()) throw new Error(`${role.id}: ${field} required`);
    }
    if (role.light !== null) throw new Error(`${role.id}: light value must stay unavailable`);
    if (role.dark != null) parseColor(role.dark);
    if (role.fallback !== 'unavailable') parseColor(role.fallback);
    if (role.dark == null && role.fallback !== 'unavailable') {
      throw new Error(`${role.id}: missing dark value needs an unavailable fallback`);
    }
  }
  if (![...ids].includes('focus.ring.web') || ![...ids].includes('action.selected.web')) {
    throw new Error('focus and selected must be independent roles');
  }
  const roles = roleMap(fixture);
  for (const pair of fixture.pairs) {
    if (!roles[pair.foreground] || !roles[pair.background]) {
      throw new Error(`${pair.foreground} on ${pair.background}: unknown role`);
    }
    if (!thresholds[pair.kind]) throw new Error(`${pair.foreground} on ${pair.background}: unknown kind`);
  }
  return fixture;
}

test('semantic role mapping records light, dark, consumer, paired surface and fallback', () => {
  const fixture = validateFixture(loadFixture());
  const aliases = fixture.roles.map(role => `${role.alias}->${role.role}`);
  assert.ok(aliases.includes('action.primary.label->text.onAccent'));
  assert.ok(fixture.roles.some(role => role.role === 'focus.ring'));
  assert.ok(fixture.roles.some(role => role.role === 'action.selected'));
  assert.equal(fixture.roles.find(role => role.id === 'focus.ring.web').dark, '#b9e6ca');
  assert.equal(fixture.roles.find(role => role.id === 'action.selected.web').dark, '#d0e4ba');
  assert.notEqual(
    fixture.roles.find(role => role.id === 'focus.ring.web').dark,
    fixture.roles.find(role => role.id === 'action.selected.web').dark
  );
});

test('mapped text, large text and control pairs meet contrast after artwork compositing', () => {
  const fixture = validateFixture(loadFixture());
  const roles = roleMap(fixture);
  for (const pair of fixture.pairs.filter(entry => entry.required)) {
    assertReadable(pair, fixture, roles);
  }
  const nativePanel = fixture.pairs.find(pair => pair.id === 'native-note-on-panel');
  assert.equal(nativePanel.compositeArtwork, true);
  const measured = measurePair(nativePanel, fixture, roles);
  assert.equal(measured.length, fixture.artwork.length);
});

test('production sources keep the mapped dark values and a deliberately unreadable pair fails with the role pair', () => {
  const fixture = validateFixture(loadFixture());
  for (const role of fixture.roles) {
    if (!role.dark) continue;
    const sourcePath = resolve(root, role.source);
    if (!existsSync(sourcePath)) {
      // The browser-image verify stage copies public/ and omits listener TSX.
      if (!sourceCheckout && role.source.startsWith('apps/listener/')) continue;
      throw new Error(`${role.id}: missing source ${role.source}`);
    }
    const source = readFileSync(sourcePath, 'utf8');
    assert.ok(source.includes(role.dark), `${role.id} missing from ${role.source}`);
  }

  const roles = roleMap(fixture);
  const unreadable = {
    id: 'unreadable-pair',
    foreground: 'text.unreadable',
    background: 'surface.unreadable',
    kind: 'text-normal',
    required: true
  };
  const local = structuredClone(fixture);
  local.roles.push(
    {id: 'text.unreadable', role: 'text.unreadable', alias: 'text.unreadable', platform: 'fixture', light: null, dark: '#777777', consumer: 'negative test', pairedSurface: 'surface.unreadable', fallback: '#777777', source: 'tests/fixtures/semantic-roles.json'},
    {id: 'surface.unreadable', role: 'surface.unreadable', alias: 'surface.unreadable', platform: 'fixture', light: null, dark: '#888888', consumer: 'negative test', pairedSurface: 'surface.unreadable', fallback: '#888888', source: 'tests/fixtures/semantic-roles.json'}
  );
  assert.throws(
    () => assertReadable(unreadable, local, roleMap(local)),
    /text\.unreadable on surface\.unreadable/
  );

  const observed = fixture.observedLimits.find(entry => entry.id === 'native-action-border');
  const borderPair = {
    foreground: 'action.border.native',
    background: 'surface.ground.native',
    kind: 'control-boundary'
  };
  assert.throws(
    () => assertReadable(borderPair, fixture, roles),
    /action\.border\.native on surface\.ground\.native/
  );
  assert.ok(observed.ratio < 3);
});
