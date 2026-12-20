import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/style-inventory.json');
const rolesPath = resolve(root, 'tests/fixtures/semantic-roles.json');
const docPath = resolve(root, 'docs/features/style-inventory.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Style-inventory documentation is checked on a full checkout';
const requiredConsumers = ['Action', 'TrackRow', 'Settings'];
const requiredCases = [
  'complete-inventory-accepted',
  'missing-consumer-rejected',
  'shortfall-marked-passing-rejected'
];
const sourceNeedles = {
  'apps/listener/src/design.tsx': [
    'tokens.color.ground',
    'tokens.color.ink',
    'tokens.color.border',
    'tokens.color.accent',
    'tokens.color.focus'
  ],
  'apps/listener/src/design-tokens.mjs': ['#52645b', '#6d8278', '#101c1a', '#f4f1e8', '#bec8c0', '#deebbd', '#b9e6ca'],
  'apps/listener/src/TrackRow.tsx': ['#344c3e', '#2a4232', '#869b68', 'tokens.color.ink', 'tokens.color.muted', 'tokens.color.focus', 'tokens.color.accent'],
  'apps/listener/src/Settings.tsx': ['#16271f', '#52665b', '#20392d', '#fff', '#000', '#d7ddc7', 'tokens.color.ink', 'tokens.color.muted', 'tokens.color.accent']
};

function loadFixture() {
  return JSON.parse(readFileSync(fixturePath, 'utf8'));
}

function loadRoles() {
  return JSON.parse(readFileSync(rolesPath, 'utf8'));
}

function hashSnapshot(snapshot) {
  return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
}

function requireText(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} required`);
}

function parseColor(value) {
  if (typeof value !== 'string' || !value.trim()) throw new Error('color required');
  let hex = value.trim().replace(/^#/, '');
  if (hex.length === 3) hex = hex.split('').map(part => part + part).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) throw new Error(`invalid color ${value}`);
  return {
    r: Number.parseInt(hex.slice(0, 2), 16),
    g: Number.parseInt(hex.slice(2, 4), 16),
    b: Number.parseInt(hex.slice(4, 6), 16)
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
  const first = luminance(parseColor(foreground));
  const second = luminance(parseColor(background));
  const [hi, lo] = first > second ? [first, second] : [second, first];
  return (hi + 0.05) / (lo + 0.05);
}

function recordedRatio(value) {
  return Number(value.toFixed(2));
}

function roleIds(rolesFixture) {
  return new Set(rolesFixture.roles.map(role => role.id));
}

function validateFixture(fixture, knownRoles) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (!Array.isArray(fixture.consumers)) throw new Error('consumers required');
  for (const consumer of requiredConsumers) {
    if (!fixture.consumers.includes(consumer)) throw new Error(`missing consumer ${consumer}`);
  }
  if (!fixture.thresholds || fixture.thresholds['control-boundary'] !== 3) {
    throw new Error('control-boundary threshold 3 required');
  }
  if (!fixture.shortfall || fixture.shortfall.id !== 'native-border-shortfall') {
    throw new Error('native border shortfall required');
  }
  if (fixture.shortfall.ratio !== 2.77 || fixture.shortfall.threshold !== 3 || fixture.shortfall.passes !== false) {
    throw new Error('2.77 ratio cannot pass the 3 threshold');
  }
  if (!Array.isArray(fixture.rows) || fixture.rows.length === 0) throw new Error('rows required');
  if (!Array.isArray(fixture.cases)) throw new Error('cases required');
  const ids = new Set();
  const seenConsumers = new Set();
  for (const row of fixture.rows) {
    if (!row?.id || ids.has(row.id)) throw new Error('duplicate or missing row id');
    ids.add(row.id);
    requireText(row.consumer, `${row.id}: consumer`);
    requireText(row.source, `${row.id}: source path`);
    requireText(row.kind, `${row.id}: kind`);
    requireText(row.value, `${row.id}: value`);
    requireText(row.pairedSurface, `${row.id}: paired surface`);
    requireText(row.status, `${row.id}: status`);
    requireText(row.thresholdKind, `${row.id}: threshold kind`);
    if (!requiredConsumers.includes(row.consumer)) throw new Error(`${row.id}: unknown consumer`);
    seenConsumers.add(row.consumer);
    if (!Number.isFinite(row.ratio)) throw new Error(`${row.id}: ratio required`);
    if (typeof row.passes !== 'boolean') throw new Error(`${row.id}: passes required`);
    const measured = recordedRatio(contrastRatio(row.value, row.pairedSurface));
    if (measured !== row.ratio) {
      throw new Error(`${row.id}: recorded ratio ${row.ratio} does not match ${measured}`);
    }
    if (row.thresholdKind === 'none') {
      if (row.value !== row.pairedSurface) throw new Error(`${row.id}: none threshold requires a self-paired surface`);
      if (row.passes !== true) throw new Error(`${row.id}: self-paired surface stays mapped`);
    } else {
      const minimum = fixture.thresholds[row.thresholdKind];
      if (!minimum) throw new Error(`${row.id}: unknown threshold kind`);
      const actuallyPasses = measured + 1e-9 >= minimum;
      if (row.passes !== actuallyPasses) throw new Error(`${row.id}: passes does not match threshold`);
    }
    if (row.ratio === 2.77 && row.passes === true) {
      throw new Error('2.77 ratio cannot pass the 3 threshold');
    }
    if (row.status === 'mapped') {
      requireText(row.roleId, `${row.id}: role id`);
      if (!knownRoles.has(row.roleId)) throw new Error(`${row.id}: unknown role id`);
      if (row.unmappedReason) throw new Error(`${row.id}: mapped row cannot carry an unmapped reason`);
    } else if (row.status === 'unmapped' || row.status === 'failing') {
      if (row.roleId) throw new Error(`${row.id}: unmapped or failing row cannot claim a role id`);
      requireText(row.unmappedReason, `${row.id}: unmapped reason`);
    } else {
      throw new Error(`${row.id}: mapped, unmapped or failing status required`);
    }
  }
  for (const consumer of requiredConsumers) {
    if (!seenConsumers.has(consumer)) throw new Error(`missing consumer ${consumer}`);
  }
  if (!ids.has('native-border-shortfall')) throw new Error('native border shortfall required');
  const shortfall = fixture.rows.find(row => row.id === 'native-border-shortfall');
  if (shortfall.value !== '#52645b' || shortfall.ratio !== 2.77 || shortfall.passes !== false) {
    throw new Error('native border shortfall must stay 2.77 and failing');
  }
  const caseNames = new Set();
  for (const entry of fixture.cases) {
    if (!entry?.name || caseNames.has(entry.name)) throw new Error('duplicate or missing case name');
    caseNames.add(entry.name);
    if (!entry.input || typeof entry.input !== 'object') throw new Error(`${entry.name}: explicit input required`);
    if (!entry.expected || typeof entry.expected !== 'object') throw new Error(`${entry.name}: expected result required`);
  }
  for (const required of requiredCases) {
    if (!caseNames.has(required)) throw new Error(`missing ${required}`);
  }
  return fixture;
}

function evaluateCase(fixture, entry) {
  if (entry.name === 'missing-consumer-rejected' || entry.name === 'complete-inventory-accepted') {
    const missing = requiredConsumers.find(consumer => !entry.input.consumers.includes(consumer));
    if (missing) return {rejected: true, reason: `missing consumer ${missing}`};
    return {rejected: false, reason: 'mapped or listed'};
  }
  if (entry.input.ratio === 2.77 && entry.input.threshold === 3 && entry.input.passes === true) {
    return {rejected: true, reason: '2.77 ratio cannot pass the 3 threshold'};
  }
  return {rejected: false, reason: 'mapped or listed'};
}

test('style inventory records Action, TrackRow and Settings consumers', () => {
  const fixture = validateFixture(loadFixture(), roleIds(loadRoles()));
  assert.deepEqual(fixture.consumers, requiredConsumers);
  assert.equal(fixture.shortfall.ratio, 2.77);
  assert.equal(fixture.shortfall.passes, false);
});

test('each foreground and surface maps to a role id or an explicit unmapped reason', () => {
  const fixture = validateFixture(loadFixture(), roleIds(loadRoles()));
  const before = hashSnapshot(fixture);
  const mapped = fixture.rows.filter(row => row.status === 'mapped');
  const listed = fixture.rows.filter(row => row.status === 'unmapped' || row.status === 'failing');
  assert.ok(mapped.length > 0);
  assert.ok(listed.length > 0);
  assert.ok(mapped.every(row => row.roleId));
  assert.ok(listed.every(row => row.unmappedReason));
  const shortfall = fixture.rows.find(row => row.id === 'native-border-shortfall');
  assert.equal(shortfall.status, 'failing');
  assert.equal(shortfall.passes, false);
  assert.match(shortfall.unmappedReason, /2\.77/);
  for (const entry of fixture.cases) {
    const result = evaluateCase(fixture, entry);
    assert.equal(result.rejected, entry.expected.rejected, entry.name);
    assert.equal(result.reason, entry.expected.reason, entry.name);
  }
  assert.equal(hashSnapshot(fixture), before);
});

test('a missing consumer or a passing 2.77 mapping is rejected', () => {
  const fixture = validateFixture(loadFixture(), roleIds(loadRoles()));
  const missing = structuredClone(fixture);
  missing.consumers = ['Action', 'TrackRow'];
  missing.rows = missing.rows.filter(row => row.consumer !== 'Settings');
  assert.throws(() => validateFixture(missing, roleIds(loadRoles())), /missing consumer Settings/);

  const passingShortfall = structuredClone(fixture);
  passingShortfall.shortfall.passes = true;
  assert.throws(() => validateFixture(passingShortfall, roleIds(loadRoles())), /2\.77 ratio cannot pass the 3 threshold/);

  const rowPass = structuredClone(fixture);
  rowPass.rows.find(row => row.id === 'native-border-shortfall').passes = true;
  assert.throws(() => validateFixture(rowPass, roleIds(loadRoles())), /2\.77 ratio cannot pass the 3 threshold|passes does not match threshold/);
});

test('a mutated expected shortfall result fails locally', () => {
  const fixture = validateFixture(loadFixture(), roleIds(loadRoles()));
  const expected = fixture.cases.find(entry => entry.name === 'shortfall-marked-passing-rejected');
  const result = evaluateCase(fixture, expected);
  assert.equal(result.rejected, expected.expected.rejected);
  const mutated = structuredClone(expected);
  mutated.expected.rejected = false;
  assert.notEqual(result.rejected, mutated.expected.rejected);
});

test('full checkout sources keep the inventoried values', () => {
  const fixture = validateFixture(loadFixture(), roleIds(loadRoles()));
  for (const [source, needles] of Object.entries(sourceNeedles)) {
    const sourcePath = resolve(root, source);
    if (!existsSync(sourcePath)) {
      if (reducedTree) continue;
      throw new Error(`missing source ${source}`);
    }
    const text = readFileSync(sourcePath, 'utf8');
    for (const needle of needles) {
      assert.ok(text.includes(needle), `${source} missing ${needle}`);
    }
  }
  for (const row of fixture.rows) {
    const sourcePath = resolve(root, row.source);
    if (!existsSync(sourcePath)) {
      if (reducedTree) continue;
      throw new Error(`${row.id}: missing source ${row.source}`);
    }
  }
});

test('owning document records the snapshot table, native border shortfall and rejection cases', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#117',
    '#79',
    '#14',
    'Action',
    'TrackRow',
    'Settings',
    'native border shortfall',
    '2.77',
    '3 threshold',
    'unmapped',
    'mapped',
    'source paths',
    'role ids',
    'apps/listener/src/design.tsx',
    'apps/listener/src/TrackRow.tsx',
    'apps/listener/src/Settings.tsx',
    'text.onAccent.native',
    'action.border.native'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});
