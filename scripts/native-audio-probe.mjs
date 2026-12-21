// Development fixture only. No Plex, credentials or production routes.
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

const { album } = JSON.parse(readFileSync(
  new URL('../tests/fixtures/native-audio-architecture.json', import.meta.url), 'utf8',
));

// Different levels in each channel make accidental mono and swaps observable.
export function writeToneWav({ frequencyHz, durationMs, sampleRateHz, channels }, leadingChannel) {
  const frames = sampleRateHz * durationMs / 1000;
  const bytes = frames * channels * 2;
  const buffer = Buffer.alloc(44 + bytes);
  buffer.write('RIFF');
  buffer.writeUInt32LE(36 + bytes, 4);
  buffer.write('WAVEfmt ', 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(channels, 22);
  buffer.writeUInt32LE(sampleRateHz, 24);
  buffer.writeUInt32LE(sampleRateHz * channels * 2, 28);
  buffer.writeUInt16LE(channels * 2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(bytes, 40);
  for (let frame = 0; frame < frames; frame++) {
    const wave = Math.sin(2 * Math.PI * frequencyHz * frame / sampleRateHz);
    for (let ch = 0; ch < channels; ch++) {
      const sample = Math.round(wave * (ch === leadingChannel ? 4096 : 2048));
      buffer.writeInt16LE(sample, 44 + (frame * channels + ch) * 2);
    }
  }
  return buffer;
}

export function createProbeServer() {
  const tracks = album.tracks.map(({ id, title, durationMs }, i) =>
    ({ id, title, index: i + 1, duration: durationMs }));
  const streams = new Map(album.tracks.map((track, index) =>
    ['/api/stream/' + track.id, writeToneWav(track, index)]));
  return createServer((req, res) => {
    res.setHeader('X-Sleeve-Probe', 'amber-v1');
    res.setHeader('Cache-Control', 'no-store');
    if (req.headers.host !== '127.0.0.1:' + req.socket.localPort) return res.writeHead(403).end();
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
    if (req.url === '/api/albums/amber-ledger/tracks') {
      return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(tracks));
    }
    const bytes = streams.get(req.url);
    if (!bytes) return res.writeHead(404).end();
    const headers = { 'Content-Type': 'audio/wav', 'Accept-Ranges': 'bytes' };
    const range = req.headers.range;
    if (!range) return res.writeHead(200, { ...headers, 'Content-Length': bytes.length }).end(bytes);
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    const start = match?.[1] ? Number(match[1]) : Math.max(0, bytes.length - Number(match?.[2]));
    const end = match?.[1] && match[2] ? Math.min(Number(match[2]), bytes.length - 1) : bytes.length - 1;
    if (!match || start > end) return res.writeHead(416, { 'Content-Range': 'bytes */' + bytes.length }).end();
    res.writeHead(206, { ...headers, 'Content-Length': end - start + 1,
      'Content-Range': 'bytes ' + start + '-' + end + '/' + bytes.length });
    res.end(bytes.subarray(start, end + 1));
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createProbeServer().listen(8796, '127.0.0.1', () => {
    console.log('Amber Ledger · synthetic stereo WAV at http://127.0.0.1:8796');
  });
}
