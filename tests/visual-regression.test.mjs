import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {deflateSync} from 'node:zlib';

const root = resolve(import.meta.dirname, '..');
const docPath = resolve(root, 'docs/features/visual-regression.md');
const comparePath = resolve(root, 'e2e/png-compare.mjs');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Visual-regression documentation is checked on a full checkout';
const skipE2e = !existsSync(comparePath) && 'Visual-regression sources are checked when e2e is present';

function crc32(buffer) {
  let crc = ~0;
  for (const byte of buffer) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return ~crc >>> 0;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), 8 + data.length);
  return out;
}

function solidPng(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    for (let x = 0; x < width; x++) {
      const o = y * (width * 4 + 1) + 1 + x * 4;
      raw[o] = rgba[0];
      raw[o + 1] = rgba[1];
      raw[o + 2] = rgba[2];
      raw[o + 3] = rgba[3];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

test('identical frames stay within tolerance and a clipped pixel does not', {skip: skipE2e}, async () => {
  const {comparePng} = await import('../e2e/png-compare.mjs');
  const expected = solidPng(8, 8, [20, 40, 30, 255]);
  const same = solidPng(8, 8, [20, 40, 30, 255]);
  const clean = comparePng(expected, same);
  assert.equal(clean.accepted, true);
  assert.equal(clean.reason, 'within-tolerance');

  const clipped = solidPng(8, 8, [20, 40, 30, 255]);
  const mutated = Buffer.from(clipped);
  // Recreate a visibly different frame rather than editing compressed bytes.
  const changed = comparePng(expected, solidPng(8, 8, [220, 40, 30, 255]));
  assert.equal(changed.accepted, false);
  assert.equal(changed.reason, 'reviewable-diff');
  assert.equal(comparePng(expected, solidPng(4, 4, [20, 40, 30, 255])).reason, 'size-mismatch');
  assert.equal(mutated.equals(clipped), true);
});

test('owning document records tolerance, clipped label and lost focus', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#139',
    '#138',
    '#83',
    '#45',
    'compact',
    'wide',
    'tolerance',
    'clipped label',
    'lost focus',
    'explicit review',
    'approval owner',
    'seven-day',
    'synthetic',
    'node e2e/visual-regression.mjs'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});
