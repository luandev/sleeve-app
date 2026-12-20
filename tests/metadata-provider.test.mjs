import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createProviderLayer, USER_AGENT} from '../context/metadata-provider.mjs';

const root = resolve(import.meta.dirname, '..');
const docPath = resolve(root, 'docs/features/metadata-provider.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Metadata provider documentation is checked on a full checkout';

const RELEASE = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
const OTHER = 'ffffffff-1111-2222-3333-444444444444';

function startFake(handler) {
  const calls = [];
  const server = http.createServer(async (req, res) => {
    calls.push({url: req.url, headers: req.headers});
    await handler(req, res, calls);
  });
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => {
      resolve({
        calls,
        origin: `http://127.0.0.1:${server.address().port}`,
        close: () => new Promise(done => server.close(done))
      });
    });
  });
}

test('two consumers share one permitted fetch and keep attribution', async () => {
  const fake = await startFake(async (req, res) => {
    await new Promise(resolve => setTimeout(resolve, 40));
    res.writeHead(200, {'Content-Type': 'application/json'});
    res.end(JSON.stringify({id: RELEASE, title: 'Amber Ledger', date: '1999', 'artist-credit': [{name: 'Copper Ensemble'}]}));
  });
  try {
    const layer = createProviderLayer({bases: {'musicbrainz-core': fake.origin}});
    const [first, second] = await Promise.all([
      layer.lookup({source: 'musicbrainz-core', field: 'local-metadata', releaseId: RELEASE}),
      layer.lookup({source: 'musicbrainz-core', field: 'local-metadata', releaseId: RELEASE})
    ]);
    assert.equal(fake.calls.length, 1);
    assert.equal(layer.fetches(), 1);
    assert.equal(first.status, 'ok');
    assert.equal(second.status, 'ok');
    assert.equal(first.value.title, 'Amber Ledger');
    assert.equal(first.attribution, 'MusicBrainz identity, CC0 core data');
    assert.equal(first.licence, 'CC0 core data');
    assert.equal(first.origin, 'https://musicbrainz.org');
    assert.equal(typeof first.fetchedAt, 'number');
    assert.equal(typeof first.ttlMs, 'number');
    assert.equal(fake.calls[0].headers['user-agent'], USER_AGENT);
    assert.equal(fake.calls[0].headers['x-plex-token'], undefined);
  } finally {
    await fake.close();
  }
});

test('MusicBrainz waits one second between distinct lookups on a fake clock', async () => {
  let now = 0;
  const waits = [];
  const fake = await startFake((req, res) => {
    res.writeHead(200, {'Content-Type': 'application/json'});
    const id = req.url.includes(OTHER) ? OTHER : RELEASE;
    res.end(JSON.stringify({id, title: 'Amber Ledger', 'artist-credit': [{name: 'Copper Ensemble'}]}));
  });
  try {
    const layer = createProviderLayer({
      bases: {'musicbrainz-core': fake.origin},
      now: () => now,
      sleep: async ms => {
        waits.push(ms);
        now += ms;
      }
    });
    await layer.lookup({source: 'musicbrainz-core', field: 'local-metadata', releaseId: RELEASE});
    await layer.lookup({source: 'musicbrainz-core', field: 'local-metadata', releaseId: OTHER});
    assert.equal(fake.calls.length, 2);
    assert.deepEqual(waits, [1000]);
  } finally {
    await fake.close();
  }
});

test('429 honors Retry-After and 503 stays distinct from no-match', async () => {
  let mode = 'rate';
  const fake = await startFake((req, res) => {
    if (mode === 'rate') {
      res.writeHead(429, {'Retry-After': '5'});
      res.end('{}');
      return;
    }
    if (mode === 'outage') {
      res.writeHead(503);
      res.end('{}');
      return;
    }
    res.writeHead(404);
    res.end('{}');
  });
  try {
    let now = 0;
    const layer = createProviderLayer({
      bases: {'musicbrainz-core': fake.origin, wikidata: fake.origin},
      now: () => now,
      sleep: async ms => { now += ms; }
    });
    const limited = await layer.lookup({source: 'musicbrainz-core', field: 'local-metadata', releaseId: RELEASE});
    assert.equal(limited.status, 'rate-limited');
    const again = await layer.lookup({source: 'musicbrainz-core', field: 'local-metadata', releaseId: RELEASE});
    assert.equal(again.status, 'rate-limited');
    assert.equal(fake.calls.length, 1);

    mode = 'outage';
    now = 6000;
    const outage = await layer.lookup({source: 'musicbrainz-core', field: 'credits', releaseId: RELEASE});
    assert.equal(outage.status, 'outage');

    mode = 'missing';
    const missing = await layer.lookup({source: 'wikidata', field: 'local-metadata', releaseId: 'Q1'});
    assert.equal(missing.status, 'no-match');
    assert.notEqual(missing.status, outage.status);
  } finally {
    await fake.close();
  }
});

test('withdrawn cache is not served stale and malformed replies stay unavailable', async () => {
  let payload = {id: RELEASE, title: 'Amber Ledger', 'artist-credit': [{name: 'Copper Ensemble'}]};
  const fake = await startFake((req, res) => {
    res.writeHead(200, {'Content-Type': 'application/json'});
    res.end(typeof payload === 'string' ? payload : JSON.stringify(payload));
  });
  try {
    let now = 0;
    const layer = createProviderLayer({
      bases: {'musicbrainz-core': fake.origin},
      now: () => now,
      sleep: async ms => { now += ms; }
    });
    const first = await layer.lookup({source: 'musicbrainz-core', field: 'local-metadata', releaseId: RELEASE});
    assert.equal(first.serve, true);
    layer.withdraw('musicbrainz-core', 'local-metadata', RELEASE);
    const revoked = await layer.lookup({source: 'musicbrainz-core', field: 'local-metadata', releaseId: RELEASE});
    assert.equal(revoked.status, 'withdrawn');
    assert.equal(revoked.serve, false);
    assert.equal(revoked.stale, false);
    assert.equal(fake.calls.length, 1);

    payload = '{not-json';
    const malformed = await layer.lookup({source: 'musicbrainz-core', field: 'credits', releaseId: OTHER});
    assert.equal(malformed.status, 'unavailable');
    assert.equal(malformed.reason, 'malformed');
  } finally {
    await fake.close();
  }
});

test('unsupported fields, blocked artwork and opt-out make no outbound request', async () => {
  const fake = await startFake((req, res) => {
    res.writeHead(200, {'Content-Type': 'application/json'});
    res.end(JSON.stringify({images: [{front: true, types: ['Front']}]}));
  });
  try {
    const layer = createProviderLayer({bases: {'cover-art-archive': fake.origin, 'musicbrainz-core': fake.origin}});
    const unsupported = await layer.lookup({source: 'musicbrainz-core', field: 'lyrics', releaseId: RELEASE});
    assert.equal(unsupported.reason, 'unsupported-field');
    const artwork = await layer.lookup({source: 'cover-art-archive', field: 'artwork', releaseId: RELEASE});
    assert.equal(artwork.status, 'unavailable');
    assert.equal(artwork.serve, false);
    const opted = createProviderLayer({bases: {'musicbrainz-core': fake.origin}, optOut: true});
    const skipped = await opted.lookup({source: 'musicbrainz-core', field: 'local-metadata', releaseId: RELEASE});
    assert.equal(skipped.reason, 'opt-out');
    assert.equal(fake.calls.length, 0);
  } finally {
    await fake.close();
  }
});

test('Wikidata adapter normalizes a permitted label', async () => {
  const fake = await startFake((req, res) => {
    res.writeHead(200, {'Content-Type': 'application/json'});
    res.end(JSON.stringify({entities: {Q1: {labels: {en: {value: 'Amber Ledger'}}}}}));
  });
  try {
    const layer = createProviderLayer({bases: {wikidata: fake.origin}});
    const found = await layer.lookup({source: 'wikidata', field: 'local-metadata', releaseId: 'Q1'});
    assert.equal(found.status, 'ok');
    assert.equal(found.value.title, 'Amber Ledger');
    assert.equal(found.attribution, 'Wikidata structured data, CC0');
    assert.equal(fake.calls.length, 1);
  } finally {
    await fake.close();
  }
});

test('owning document records concurrent fetch, attribution and stale refusal', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#9',
    'concurrent',
    'attribution',
    'stale',
    'unavailable',
    'rate limit',
    'withdrawal',
    '429',
    'malformed',
    'no outbound'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});
