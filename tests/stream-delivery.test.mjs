import {after, test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import http from 'node:http';
import {resolve} from 'node:path';
import {
  MAX_AUDIO_READERS,
  attachIdleTimeout,
  createStreamDelivery
} from '../stream-delivery.mjs';
import {Readable} from 'node:stream';

const root = resolve(import.meta.dirname, '..');
const docPath = resolve(root, 'docs/features/stream-delivery.md');
const runPath = resolve(root, 'tests/fixtures/stream-delivery-run.json');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Stream delivery documentation is checked on a full checkout';
const skipRun = !existsSync(runPath) && reducedTree && 'Recorded delivery measurements are checked on a full checkout';

const SOURCE = '0123456789';
const aborted = {count: 0};

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

const mock = http.createServer(async (req, res) => {
  req.on('close', () => {
    if (!res.writableEnded) aborted.count += 1;
  });
  if (req.url === '/library/metadata/99') {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({MediaContainer: {Metadata: []}}));
    return;
  }
  if (req.url === '/library/metadata/12' || req.url === '/library/metadata/13' || req.url === '/library/metadata/14' || req.url === '/library/metadata/15') {
    res.setHeader('Content-Type', 'application/json');
    const part = req.url.endsWith('13') ? '/library/parts/43/file.flac' : req.url.endsWith('14') ? '/library/parts/44/file.flac' : req.url.endsWith('15') ? '/library/parts/45/file.flac' : '/library/parts/42/file.flac';
    res.end(JSON.stringify({MediaContainer: {Metadata: [{type: 'track', Media: [{Part: [{key: part}]}]}]}}));
    return;
  }
  if (req.url === '/library/parts/42/file.flac') {
    const range = req.headers.range;
    if (range === 'bytes=10-') {
      res.writeHead(416, {'Content-Range': 'bytes */10', 'Accept-Ranges': 'bytes'});
      res.end();
      return;
    }
    if (range === 'bytes=4-9') {
      res.writeHead(206, {'Content-Type': 'audio/flac', 'Content-Length': '6', 'Content-Range': 'bytes 4-9/10', 'Accept-Ranges': 'bytes'});
      res.end(SOURCE.slice(4));
      return;
    }
    res.writeHead(200, {'Content-Type': 'audio/flac', 'Content-Length': '10', 'Accept-Ranges': 'bytes'});
    res.end(SOURCE);
    return;
  }
  if (req.url === '/library/parts/43/file.flac') {
    res.writeHead(200, {'Content-Type': 'audio/flac', 'Content-Length': '10', 'Accept-Ranges': 'bytes'});
    res.end(SOURCE);
    return;
  }
  if (req.url === '/library/parts/44/file.flac') {
    await delay(180);
    if (res.destroyed) return;
    res.writeHead(200, {'Content-Type': 'audio/flac', 'Content-Length': '10'});
    res.write(SOURCE.slice(0, 4));
    await delay(180);
    if (!res.destroyed) res.end(SOURCE.slice(4));
    return;
  }
  if (req.url === '/library/parts/45/file.flac') {
    res.writeHead(200, {'Content-Type': 'audio/flac', 'Content-Length': '10', 'Accept-Ranges': 'bytes'});
    res.write(SOURCE.slice(0, 4));
    await delay(180);
    if (!res.destroyed) res.end(SOURCE.slice(4));
    return;
  }
  if (req.url?.startsWith('/library/metadata/12/thumb')) {
    await delay(20);
    res.writeHead(200, {'Content-Type': 'image/jpeg'});
    res.end('jpeg');
    return;
  }
  res.writeHead(404);
  res.end('{}');
});

await new Promise(resolve => mock.listen(0, '127.0.0.1', resolve));
process.env.NODE_ENV = 'test';
process.env.PLEX_URL = 'http://127.0.0.1:' + mock.address().port;
process.env.PLEX_TOKEN = 'test-secret';
process.env.SLEEVE_HEADER_TIMEOUT_MS = '80';
process.env.SLEEVE_BODY_IDLE_MS = '80';
process.env.SLEEVE_ARTWORK_WAIT_MS = '60';
const {server, streamDelivery} = await import('../server.mjs');
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = 'http://127.0.0.1:' + server.address().port;
after(async () => {
  await Promise.all([new Promise(resolve => server.close(resolve)), new Promise(resolve => mock.close(resolve))]);
});

test('delivery helper bounds audio readers and defers artwork under pressure', async () => {
  const delivery = createStreamDelivery({maxReaders: 2, artworkWaitMs: 40});
  const first = delivery.acquire('audio');
  const second = delivery.acquire('audio');
  assert.equal(delivery.snapshot().readers, 2);
  assert.equal(delivery.snapshot().pressure, true);
  const third = delivery.acquire('audio');
  assert.equal(first.controller.signal.aborted, true);
  assert.equal(delivery.snapshot().readers, 2);
  const waited = delivery.waitForArtworkSlot();
  await delay(50);
  const slot = await waited;
  assert.equal(slot.deferred, true);
  delivery.release(second);
  delivery.release(third);
  assert.equal(delivery.snapshot().readers, 0);
  assert.equal(MAX_AUDIO_READERS, 2);
});

test('idle timeout ignores a paused backpressured reader', async () => {
  const stream = Readable.from(['abcd']);
  stream.pause();
  let idle = 0;
  const clear = attachIdleTimeout(stream, 30, () => { idle += 1; });
  await delay(50);
  clear();
  stream.resume();
  assert.equal(idle, 0);
});

test('full, partial, ignored and unsatisfiable ranges keep length and Content-Range', async () => {
  const full = await fetch(url + '/api/stream/12');
  assert.equal(full.status, 200);
  assert.equal(full.headers.get('content-length'), '10');
  assert.equal(await full.text(), SOURCE);

  const partial = await fetch(url + '/api/stream/12', {headers: {Range: 'bytes=4-9'}});
  assert.equal(partial.status, 206);
  assert.equal(partial.headers.get('content-range'), 'bytes 4-9/10');
  assert.equal(partial.headers.get('content-length'), '6');
  assert.equal(await partial.text(), '456789');

  const ignored = await fetch(url + '/api/stream/13', {headers: {Range: 'bytes=4-9'}});
  assert.equal(ignored.status, 200);
  assert.equal(await ignored.text(), SOURCE);

  const missing = await fetch(url + '/api/stream/12', {headers: {Range: 'bytes=10-'}});
  assert.equal(missing.status, 416);
  assert.equal(missing.headers.get('content-range'), 'bytes */10');
  assert.equal(await missing.text(), '');
});

test('header timeout fails before a delayed first byte, and body idle stops a mid-body pause', async () => {
  const headerStarted = Date.now();
  const headers = await fetch(url + '/api/stream/14');
  assert.equal(headers.status, 502);
  assert.ok(Date.now() - headerStarted < 160);

  const body = await fetch(url + '/api/stream/15');
  assert.equal(body.status, 200);
  const reader = body.body.getReader();
  const first = await reader.read();
  assert.equal(Buffer.from(first.value).toString(), '0123');
  await assert.rejects(() => reader.read());
  await delay(40);
  assert.equal(streamDelivery.snapshot().readers, 0);
});

test('rapid range seeks keep the later partial response and a missing track stays unavailable', async () => {
  const first = new AbortController();
  const pending = fetch(url + '/api/stream/14', {headers: {Range: 'bytes=0-3'}, signal: first.signal}).catch(error => error);
  await delay(20);
  first.abort();
  await pending;
  const next = await fetch(url + '/api/stream/12', {headers: {Range: 'bytes=4-9'}});
  assert.equal(next.status, 206);
  assert.equal(await next.text(), '456789');
  const missing = await fetch(url + '/api/stream/99');
  assert.equal(missing.status, 404);
  await delay(40);
  assert.equal(streamDelivery.snapshot().readers, 0);
});

test('cancelling a slow read aborts the upstream body and leaves no stale reader', async () => {
  const before = aborted.count;
  const controller = new AbortController();
  const pending = fetch(url + '/api/stream/14', {signal: controller.signal}).catch(error => error);
  await delay(30);
  controller.abort();
  await pending;
  await delay(40);
  assert.ok(aborted.count > before);
  assert.equal(streamDelivery.snapshot().readers, 0);
});

test('a third overlapping stream aborts the oldest reader', async () => {
  const first = fetch(url + '/api/stream/14');
  const second = fetch(url + '/api/stream/14');
  await delay(20);
  assert.equal(streamDelivery.snapshot().readers, 2);
  const third = fetch(url + '/api/stream/12');
  const results = await Promise.allSettled([first, second, third]);
  const thirdResponse = await results[2].value;
  assert.equal(thirdResponse.status, 200);
  assert.equal(await thirdResponse.text(), SOURCE);
  await delay(40);
  assert.equal(streamDelivery.snapshot().readers, 0);
});

test('artwork waits while an audio reader is active', async () => {
  const stream = fetch(url + '/api/stream/14');
  await delay(20);
  const started = Date.now();
  const art = await fetch(url + '/api/art?path=' + encodeURIComponent('/library/metadata/12/thumb'));
  const waited = Date.now() - started;
  assert.equal(art.status, 200);
  assert.equal(await art.text(), 'jpeg');
  assert.ok(waited >= 50, 'artwork should defer under audio pressure');
  await stream.catch(() => {});
  await delay(40);
  assert.equal(streamDelivery.snapshot().readers, 0);
});

test('owning document records delivery priority, timeouts and measured limits', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of ['#71', '#69', 'header timeout', 'body idle', 'artwork', 'before', 'after', '416']) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});

test('recorded before and after measurements keep healthy first-byte from regressing', {skip: skipRun}, () => {
  const run = JSON.parse(readFileSync(runPath, 'utf8'));
  assert.equal(run.units.time, 'ms');
  assert.ok(run.before.healthy.firstByteMs > 0);
  assert.ok(run.after.healthy.firstByteMs > 0);
  assert.ok(run.after.healthy.firstByteMs <= run.before.healthy.firstByteMs + 40);
  assert.ok(run.after.competingArtworkFirstByteMs > run.before.competingArtworkFirstByteMs);
  assert.equal(run.after.staleReaders, 0);
});
