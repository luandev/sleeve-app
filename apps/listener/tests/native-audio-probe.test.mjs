import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { request } from "node:http";
import { createProbeServer } from "../../../scripts/native-audio-probe.mjs";
import { levelAt, prepareAlbum, sourceBytes } from "../src/probe-audio.ts";

async function openProbe(t) {
  const server = createProbeServer().listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  return "http://127.0.0.1:" + server.address().port;
}

test("only the two synthetic tracks are streamable, with bounded seek ranges", async t => {
  const base = await openProbe(t);
  const uri = base + "/api/stream/trk-amber-open";
  const head = await fetch(uri, { method: "HEAD" });
  assert.equal(head.status, 200);
  assert.equal(head.headers.get("x-sleeve-probe"), "amber-v1");
  assert.equal(head.headers.get("content-type"), "audio/wav");
  assert.equal(Number(head.headers.get("content-length")), sourceBytes);
  const full = new Uint8Array(await (await fetch(uri)).arrayBuffer());
  for (const [range, start, end] of [
    ["bytes=0-1", 0, 2], ["bytes=44-103", 44, 104], ["bytes=-5", sourceBytes - 5, sourceBytes],
    ["bytes=384000-", 384000, sourceBytes], ["bytes=384000-900000", 384000, sourceBytes],
  ]) {
    const res = await fetch(uri, { headers: { range } });
    assert.equal(res.status, 206);
    assert.equal(res.headers.get("content-range"), "bytes " + start + "-" + (end - 1) + "/" + sourceBytes);
    assert.deepEqual(new Uint8Array(await res.arrayBuffer()), full.slice(start, end));
  }
  for (const range of ["bytes=-", "bytes=-0", "bytes=8-1", "bytes=0-1,4-5", "bytes=384044-"]) {
    const res = await fetch(uri, { headers: { range } });
    assert.equal(res.status, 416, range);
    assert.equal(res.headers.get("content-range"), "bytes */" + sourceBytes);
  }
  assert.equal((await fetch(uri, { method: "POST" })).status, 405);
  assert.equal((await fetch(uri + "?extra=1")).status, 404);
  assert.equal((await fetch(base + "/api/stream/unrelated")).status, 404);
  const req = request(uri, { headers: { host: "unrelated.example" } });
  req.end();
  const [response] = await once(req, "response");
  response.resume();
  assert.equal(response.statusCode, 403);
});

async function readAlbum(t) {
  const base = await openProbe(t);
  const tracks = await (await fetch(base + "/api/albums/amber-ledger/tracks")).json();
  assert.deepEqual(tracks.map(track => track.id), ["trk-amber-open", "trk-amber-close"]);
  return Promise.all(tracks.map(async ({ id }) => (await fetch(base + "/api/stream/" + id)).arrayBuffer()));
}

test("one streamed album drives the stereo timeline, seeks, blend, EQ and safe bypass", async t => {
  const sources = await readAlbum(t);
  const { streams, bypass, eq } = prepareAlbum(...sources);
  assert.deepEqual(streams.map(s => s.length), [40, 40]);
  assert.equal(bypass.levels.length, 70);
  assert.equal(eq.levels.length, 70);
  const left = levelAt(streams[0], 1.8), right = levelAt(streams[1], 0);
  assert.ok(Math.abs(left.left / left.right - 2) < 0.001);
  assert.ok(Math.abs(right.right / right.left - 2) < 0.001);
  assert.equal(levelAt(streams[0], 0.55), streams[0][11]);
  for (const time of [-1, 2, NaN]) assert.equal(levelAt(streams[0], time), undefined);
  assert.equal(levelAt(undefined, 0), undefined);
  // Outside the overlap the bypass must reproduce every source sample exactly.
  assert.deepEqual(bypass.wav.subarray(44, 44 + 72000 * 4), new Uint8Array(sources[0], 44, 72000 * 4));
  assert.deepEqual(bypass.wav.subarray(44 + 96000 * 4), new Uint8Array(sources[1], 44 + 24000 * 4));
  const mix = new DataView(bypass.wav.buffer);
  assert.equal(mix.getUint32(40, true), 168000 * 4);
  // Recover both frequencies from the center of the overlap on both channels.
  for (const ch of [0, 1]) {
    for (const hz of [440, 550]) {
      let dot = 0;
      for (let i = 81600; i < 86400; i++) {
        dot += mix.getInt16(44 + i * 4 + ch * 2, true) * Math.sin(2 * Math.PI * hz * i / 48000);
      }
      const amplitude = 2 * dot / 4800;
      const expected = (ch === 0 ? hz === 440 : hz === 550) ? 4096 : 2048;
      assert.ok(Math.abs(amplitude / expected - Math.SQRT1_2) < 0.01);
    }
  }
  assert.ok(eq.levels[10].left < bypass.levels[10].left);
  assert.ok(eq.levels[10].left / bypass.levels[10].left > eq.levels[60].right / bypass.levels[60].right);
  for (const variant of [bypass, eq]) {
    const peak = Math.max(...variant.levels.map(w => w.peak));
    assert.ok(peak > 0 && peak < 0.18);
    t.diagnostic((variant === eq ? "Shelf" : "Bypass") + " peak " + (20 * Math.log10(peak)).toFixed(2) + " dBFS");
  }
  // Report time, but never treat host CPU speed as a device gate.
  const durations = [];
  for (let i = 0; i < 30; i++) {
    const start = performance.now();
    prepareAlbum(...sources);
    durations.push(performance.now() - start);
  }
  durations.sort((a, b) => a - b);
  t.diagnostic("Host only, 30 warm renders · median " + durations[14].toFixed(2) +
    " ms · p95 " + durations[28].toFixed(2) + " ms");
});

test("reject truncated, incompatible and out-of-budget source bytes before caching", async t => {
  const [a, b] = await readAlbum(t);
  assert.throws(() => prepareAlbum(a.slice(0, -1), b), /Invalid/);
  const mono = b.slice(0);
  new DataView(mono).setUint16(22, 1, true);
  assert.throws(() => prepareAlbum(a, mono), /Invalid/);
  new DataView(b).setInt16(44, -32768, true);
  assert.throws(() => prepareAlbum(a, b), /Unsafe/);
});
