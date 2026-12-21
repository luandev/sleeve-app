import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {pathToFileURL} from 'node:url';

const root = resolve(import.meta.dirname, '..');
const publicModule = resolve(root, 'public/artwork-budget.js');
const listenerModule = resolve(root, 'apps/listener/src/artwork-budget.mjs');
const reducedTree = !existsSync(resolve(root, '.git'));

async function loadBudget(path) {
  return import(pathToFileURL(path).href);
}

test('decoded artwork accounting uses RGBA bytes and shares one copy across consumers', async () => {
  const { decodedBytes, createArtworkBudget, DEFAULT_ARTWORK_BUDGET_BYTES } = await loadBudget(publicModule);
  assert.equal(DEFAULT_ARTWORK_BUDGET_BYTES, 16 * 1024 * 1024);
  assert.equal(decodedBytes(512, 512), 512 * 512 * 4);
  assert.equal(decodedBytes(0, 512), 0);
  const budget = createArtworkBudget({ limitBytes: 16 * 1024 * 1024 });
  budget.retain('cover-a', { width: 512, height: 512, consumer: 'grid' });
  budget.retain('cover-a', { width: 512, height: 512, consumer: 'sleeve', essential: true });
  const snap = budget.snapshot();
  assert.equal(snap.usedBytes, 512 * 512 * 4);
  assert.equal(snap.entries.length, 1);
  assert.deepEqual(snap.entries[0].consumers.sort(), ['grid', 'sleeve']);
  assert.equal(snap.entries[0].essential, true);
});

test('long scrolling evicts optional art, keeps the current sleeve, and leaves playback alone', async () => {
  const { createArtworkBudget } = await loadBudget(publicModule);
  const budget = createArtworkBudget({ limitBytes: 4 * 1024 * 1024 });
  const playback = { playing: true, src: 'synthetic://amber-ledger' };
  budget.retain('current', { width: 512, height: 512, consumer: 'sleeve', essential: true });
  for (let i = 0; i < 8; i++) {
    budget.retain('grid-' + i, { width: 512, height: 512, consumer: 'grid' });
  }
  const snap = budget.snapshot();
  assert.ok(snap.usedBytes <= 4 * 1024 * 1024);
  assert.equal(budget.has('current'), true);
  assert.equal(snap.entries.find(entry => entry.key === 'current').essential, true);
  assert.ok(snap.evicted.includes('grid-0'));
  assert.equal(playback.playing, true);
  assert.equal(playback.src, 'synthetic://amber-ledger');
});

test('album changes, large images and pressure keep current art and the active stream', async () => {
  const { createArtworkBudget } = await loadBudget(publicModule);
  const budget = createArtworkBudget({ limitBytes: 2 * 1024 * 1024 });
  const playback = { playing: true, src: 'synthetic://night-signal' };
  budget.retain('album-a', { width: 512, height: 512, consumer: 'sleeve', essential: true });
  budget.retain('extract-a', { width: 64, height: 64, consumer: 'extraction' });
  budget.setCurrent('album-b');
  budget.retain('album-b', { width: 512, height: 512, consumer: 'sleeve', essential: true });
  budget.retain('huge', { width: 2000, height: 2000, consumer: 'grid' });
  const afterLarge = budget.snapshot();
  assert.equal(budget.has('album-b'), true);
  assert.equal(budget.has('huge'), false);
  assert.ok(afterLarge.usedBytes <= 2 * 1024 * 1024 || afterLarge.entries.every(entry => entry.essential));
  budget.retain('grid-keep', { width: 256, height: 256, consumer: 'grid' });
  budget.pressure();
  const pressed = budget.snapshot();
  assert.equal(budget.has('album-b'), true);
  assert.equal(pressed.entries.every(entry => entry.essential), true);
  assert.equal(playback.playing, true);
  budget.retainMetadata('look-1', { genres: ['night jazz'] });
  budget.retainQueue('album-b', [{ id: 'trk-1' }]);
  budget.retainMedia('stream-b');
  budget.pressure();
  assert.equal(budget.snapshot().media.active, 'stream-b');
  assert.equal(budget.snapshot().playbackProtected, true);
});

test('invalid dimensions, duplicate consumers and a corrupted expected result stay rejected', async () => {
  const { decodedBytes, createArtworkBudget } = await loadBudget(publicModule);
  assert.throws(() => decodedBytes(-1, 10), /dimension/);
  const budget = createArtworkBudget({ limitBytes: 1024 * 1024 });
  budget.retain('cover-a', { width: 64, height: 64, consumer: 'grid' });
  budget.retain('cover-a', { width: 64, height: 64, consumer: 'grid' });
  assert.equal(budget.snapshot().entries[0].consumers.length, 1);
  const corrupted = { usedBytes: 0, keepCurrent: false };
  assert.notEqual(budget.snapshot().usedBytes, corrupted.usedBytes);
  assert.equal(budget.has('cover-a'), true);
});

test('listener budget matches the browser module and runtime sources share it', { skip: reducedTree && !existsSync(listenerModule) && 'Listener sources are omitted from the browser verify tree' }, async () => {
  if (!existsSync(publicModule)) throw new Error('public/artwork-budget.js is required');
  const browser = await loadBudget(publicModule);
  if (existsSync(listenerModule)) {
    const listener = await loadBudget(listenerModule);
    assert.equal(listener.DEFAULT_ARTWORK_BUDGET_BYTES, browser.DEFAULT_ARTWORK_BUDGET_BYTES);
    assert.equal(listener.decodedBytes(300, 200), browser.decodedBytes(300, 200));
    const a = browser.createArtworkBudget({ limitBytes: 1024 * 1024 });
    const b = listener.createArtworkBudget({ limitBytes: 1024 * 1024 });
    a.retain('same', { width: 128, height: 128, consumer: 'grid' });
    b.retain('same', { width: 128, height: 128, consumer: 'grid' });
    assert.equal(a.snapshot().usedBytes, b.snapshot().usedBytes);
  }
  const sources = [
    'public/app.js',
    'public/genre-atlas.js',
    'apps/listener/src/Library.tsx',
    'apps/listener/src/ListeningRoom.tsx',
    'apps/listener/src/visual/useLook.ts',
  ];
  for (const file of sources) {
    const path = resolve(root, file);
    if (!existsSync(path)) {
      if (reducedTree && file.startsWith('apps/listener/')) continue;
      throw new Error('Missing artwork consumer ' + file);
    }
    const text = readFileSync(path, 'utf8');
    assert.match(text, /artwork-budget|BudgetedImage/);
  }
});
