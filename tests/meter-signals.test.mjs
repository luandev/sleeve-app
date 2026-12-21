import {test} from 'node:test';
import assert from 'node:assert/strict';
import {StereoAnalysis} from '../public/analysis-core.js';

const sampleRate = 48_000;
const sampleCount = 1_024;
const cycles = 32;
const silence = new Float32Array(sampleCount);
const sine = amplitude => Float32Array.from(
  {length: sampleCount},
  (_, sample) => amplitude * Math.sin(2 * Math.PI * cycles * sample / sampleCount)
);

// This fixture describes each display scale, not a live/native audio tap.
function readings(pcm, drive) {
  const audioDbfs = pcm?.length === sampleCount
    ? Math.max(-60, Math.min(0, new StereoAnalysis(sampleRate, sampleCount).analyse(pcm, pcm, 1).rmsDb))
    : null;
  const visualPercent = Number.isFinite(drive) ? Math.max(0, Math.min(1, drive)) * 100 : null;
  return {audioDbfs, visualPercent};
}

test('known silence and whole-cycle sine windows have deterministic dBFS readings', t => {
  for (const [name, pcm, expected] of [
    ['silence', silence, -60],
    ['full-scale sine', sine(1), -3.01],
    ['half-scale sine', sine(0.5), -9.03]
  ]) {
    const actual = readings(pcm).audioDbfs;
    t.diagnostic(name + ': ' + actual.toFixed(2) + ' dBFS (expected ' + expected + ')');
    if (name === 'silence') assert.equal(actual, expected);
    else assert.ok(Math.abs(actual - expected) <= 0.1, name + ': ' + actual);
  }
});

test('missing PCM remains unavailable and never masquerades as silence', () => {
  assert.equal(readings(null, 0.5).audioDbfs, null);
  assert.equal(readings(new Float32Array(0), 0.5).audioDbfs, null);
  assert.equal(readings(silence, 0.5).audioDbfs, -60);
});

test('final visual drive clamps independently of audio and preserves unavailable state', t => {
  for (const [drive, expected] of [[-0.1, 0], [0.5, 50], [1.2, 100]]) {
    for (const pcm of [null, silence, sine(1)]) {
      assert.equal(readings(pcm, drive).visualPercent, expected);
    }
    t.diagnostic('drive ' + drive + ': ' + readings(null, drive).visualPercent + '%');
  }
  assert.equal(readings(silence, undefined).visualPercent, null);
  assert.equal(readings(silence, NaN).visualPercent, null);
  assert.equal(readings(silence, undefined).audioDbfs, -60);
});
