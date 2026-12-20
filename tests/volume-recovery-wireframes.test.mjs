import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const docPath = resolve(root, 'docs/features/volume-recovery-wireframes.md');
const transportPath = resolve(root, 'apps/listener/src/Transport.tsx');
const settingsPath = resolve(root, 'apps/listener/src/Settings.tsx');
const rangePath = resolve(root, 'apps/listener/src/controls.tsx');
const sliderPath = resolve(root, 'apps/listener/src/SliderControl.web.tsx');
const sourceCheckout = existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && !sourceCheckout && 'Volume recovery wireframes are checked on a full checkout';
const skipSources = (!existsSync(transportPath) || !existsSync(settingsPath) || !existsSync(rangePath) || !existsSync(sliderPath)) && !sourceCheckout
  && 'Listener TSX inventory is checked on a full checkout';

function loadDoc() {
  return readFileSync(docPath, 'utf8');
}

test('volume recovery wireframes cover compact and wide paths plus retry-then-pause', {skip: skipDoc}, () => {
  const doc = loadDoc();
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    'compact',
    'wide',
    'volume',
    'retry-then-pause',
    'unsupported',
    'focus',
    'mute',
    'application gain',
    'device level',
    'precise',
    'reset',
    'EQ',
    'unavailable routes',
    'seek',
    'panel drag',
    'buffering',
    'codec',
    'surprise restart',
    'diagnostic'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});

test('focus alone does not change values, and pause while retrying does not restart', {skip: skipDoc}, () => {
  const doc = loadDoc();
  assert.match(doc, /Focus alone must not alter values/);
  assert.match(doc, /no surprise restart/i);
  assert.match(doc, /observed/i);
  assert.match(doc, /proposed/i);
});

test('production transport and settings stay the inventory inputs', {skip: skipSources}, () => {
  const transport = readFileSync(transportPath, 'utf8');
  const settings = readFileSync(settingsPath, 'utf8');
  const range = readFileSync(rangePath, 'utf8');
  const slider = readFileSync(sliderPath, 'utf8');
  assert.match(transport, /width >= 850/);
  assert.match(transport, /label="Volume"/);
  assert.match(transport, /Buffering/);
  assert.match(settings, /Listening/);
  assert.match(settings, /label="Volume"/);
  assert.match(range, /accessibilityLabel=\{label\}|SliderControl/);
  assert.match(slider, /aria-label=\{label\}/);
});
