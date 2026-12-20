// Deterministic slow-read delivery measurement. Synthetic bytes only.
import http from 'node:http';
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';

const SOURCE = '0123456789';

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function measureStreamDelivery({phase = 'after'} = {}) {
  const mock = http.createServer(async (req, res) => {
    if (req.url === '/library/metadata/12') {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({MediaContainer: {Metadata: [{type: 'track', Media: [{Part: [{key: '/library/parts/42/file.flac'}]}]}]}}));
      return;
    }
    if (req.url === '/library/parts/42/file.flac') {
      await delay(80);
      res.writeHead(200, {'Content-Type': 'audio/flac', 'Content-Length': String(SOURCE.length), 'Accept-Ranges': 'bytes'});
      res.write(SOURCE.slice(0, 4));
      await delay(40);
      res.end(SOURCE.slice(4));
      return;
    }
    if (req.url?.startsWith('/library/metadata/12/thumb')) {
      await delay(40);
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
  const imported = await import('../server.mjs?measure-' + phase + '-' + Date.now());
  const {server, streamDelivery} = imported;
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = 'http://127.0.0.1:' + server.address().port;

  async function timed(path) {
    const started = performance.now();
    const response = await fetch(url + path);
    const first = performance.now();
    const body = await response.arrayBuffer();
    return {
      status: response.status,
      firstByteMs: Math.round(first - started),
      completeMs: Math.round(performance.now() - started),
      bytes: body.byteLength
    };
  }

  const healthy = await timed('/api/stream/12');
  const streamStarted = performance.now();
  const streamPending = fetch(url + '/api/stream/12').then(async response => {
    const first = performance.now();
    const body = await response.arrayBuffer();
    return {
      status: response.status,
      firstByteMs: Math.round(first - streamStarted),
      completeMs: Math.round(performance.now() - streamStarted),
      bytes: body.byteLength
    };
  });
  await delay(10);
  const artStarted = performance.now();
  const art = await fetch(url + '/api/art?path=' + encodeURIComponent('/library/metadata/12/thumb'));
  const competingArtworkFirstByteMs = Math.round(performance.now() - artStarted);
  await art.arrayBuffer();
  const competingStream = await streamPending;
  const staleReaders = streamDelivery?.snapshot().readers ?? null;
  await Promise.all([new Promise(resolve => server.close(resolve)), new Promise(resolve => mock.close(resolve))]);
  return {phase, healthy, competingStream, competingArtworkFirstByteMs, staleReaders};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await measureStreamDelivery({phase: process.argv[2] || 'after'});
  console.log(JSON.stringify(result, null, 2));
}
