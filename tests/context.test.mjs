import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFile, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { validateCorpus, loadContextStore } from '../context/store.mjs';
const sample = JSON.parse(await readFile(new URL('../context/sample-albums.json', import.meta.url), 'utf8'));
const temp = await mkdtemp(join(tmpdir(), 'sleeve-context-'));
const running = [];
after(async () => {
  for (const server of running) await new Promise(resolve => server.close(resolve));
  const rel = relative(tmpdir(), temp);
  if (!rel.startsWith('sleeve-context-') || rel.includes('..')) throw Error('Unsafe test cleanup target');
  await rm(temp, { recursive: true, force: true });
});

process.env.NODE_ENV = 'test'; process.env.ALLOWED_HOSTS = '';
process.env.PLEX_URL = 'http://127.0.0.1:1'; process.env.PLEX_TOKEN = 'context-test-secret';
delete process.env.SLEEVE_FACTS_FILE;
const { server } = await import('../server.mjs?context-sample');
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve)); running.push(server);
const base = 'http://127.0.0.1:' + server.address().port;

test('design API returns concise samples with resolvable provenance and no Plex dependency', async () => {
  const index = await (await fetch(base + '/api/v1/context/albums')).json();
  assert.equal(index.mode, 'sample'); assert.equal(index.schemaVersion, 1); assert.equal(index.items.length, 3);
  for (const item of index.items) {
    const response = await fetch(base + '/api/v1/context/albums/' + item.id);
    assert.equal(response.status, 200);
    const data = await response.json(); assert.equal(data.album.identity, 'album-level'); assert.equal(data.album.coverage, 'partial');
    assert.ok(data.album.missing.includes('edition-match'));
    for (const fact of data.album.facts) {
      assert.ok(fact.value.length <= 140); assert.ok(fact.sourceIds.length);
      assert.ok(fact.sourceIds.every(id => data.album.sources.some(source => source.id === id)));
    }
    assert.ok(!JSON.stringify(data).includes('context-test-secret'));
  }
});

test('partial artwork and named review scores retain honest design states', async () => {
  const bowie = await (await fetch(base + '/api/v1/context/albums/blackstar-2016')).json();
  assert.equal(bowie.album.artwork[0].assetUrl, null); assert.equal(bowie.album.artwork[0].rights, 'unreviewed');
  const metal = await (await fetch(base + '/api/v1/context/albums/back-through-time-2011')).json();
  const review = metal.album.facts.find(f => f.category === 'review');
  assert.deepEqual(review.review, { reviewer: 'MetalMike', publication: 'The Metal Crypt', date: '2011-06-20', rating: 4, scale: 5 });
});

test('context endpoints preserve Host, method, HEAD, ID and fixed-query boundaries', async () => {
  const path = '/api/v1/context/albums/rumours-1977';
  const head = await fetch(base + path, { method: 'HEAD' }); assert.equal(head.status, 200); assert.equal(await head.text(), '');
  assert.equal((await fetch(base + path, { method: 'POST' })).status, 405);
  assert.equal((await fetch(base + '/api/v1/context/albums/missing')).status, 404);
  for (const suffix of ['?url=https://attacker.example', '?file=/private/config.json', '?id=a&id=b']) assert.equal((await fetch(base + path + suffix)).status, 400);
  assert.equal((await fetch(base + '/api/v1/context/albums/INVALID')).status, 400);
  const status = await new Promise((resolve, reject) => {
    const req = http.get(base + path, { headers: { Host: 'attacker.example' } }, res => { res.resume(); resolve(res.statusCode); }); req.on('error', reject);
  }); assert.equal(status, 403);
});

test('invalid provenance, invented summaries and unsafe source URLs fail validation', () => {
  for (const mutate of [
    d => { d.albums[0].facts[0].sourceIds = []; },
    d => { d.albums[0].facts[0].sourceIds = ['missing']; },
    d => { d.albums[0].facts[0].personIds = ['missing']; },
    d => { d.albums[0].facts[0].subject = { type: 'track', id: 'unknown' }; },
    d => { d.albums[0].narrative = 'Invented prose'; },
    d => { d.albums[0].sources[0].token = 'secret'; },
    d => { d.albums[0].sources[0].url = 'https://example.com/?token=secret'; },
    d => { d.albums[0].sources[0].url = 'https://secret@example.com/'; },
    d => { d.albums[0].sources[0].url = 'https://127.0.0.1/'; },
    d => { d.albums[0].artwork[0].assetUrl = 'https://example.com/image.jpg'; },
    d => { d.albums[0].facts.push(d.albums[0].facts[0]); },
    d => { d.albums[0].coverage = 'complete'; },
    d => { d.albums[2].facts[1].review.rating = 6; },
    d => { d.albums[2].facts[1].review.date = '2011-02-30'; }
  ]) { const copy = structuredClone(sample); mutate(copy); assert.throws(() => validateCorpus(copy)); }
});

test('bounded curated file loading rejects missing, malformed and oversized inputs', async () => {
  assert.equal((await loadContextStore(join(temp, 'missing.json'))).available, false);
  const file = join(temp, 'facts.json'); await writeFile(file, '{"token":"never-expose"}'); assert.equal((await loadContextStore(file)).available, false);
  await writeFile(file, ' '.repeat(1024 * 1024 + 1)); assert.equal((await loadContextStore(file)).available, false);
  const curated = structuredClone(sample); curated.mode = 'curated'; await writeFile(file, JSON.stringify(curated));
  assert.equal((await loadContextStore(file)).index().mode, 'curated');
});

test('unavailable context returns redacted 503 without affecting server health', async () => {
  process.env.SLEEVE_FACTS_FILE = join(temp, 'private-token-file.json');
  const { server: unavailable } = await import('../server.mjs?context-unavailable');
  delete process.env.SLEEVE_FACTS_FILE;
  await new Promise(resolve => unavailable.listen(0, '127.0.0.1', resolve)); running.push(unavailable);
  const origin = 'http://127.0.0.1:' + unavailable.address().port;
  const response = await fetch(origin + '/api/v1/context/albums'); assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'Album facts unavailable' });
  assert.equal((await fetch(origin + '/api/health')).status, 200);
});
