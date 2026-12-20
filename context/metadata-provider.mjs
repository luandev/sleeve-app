import {decideUse} from './provider-rights.mjs';

export const USER_AGENT = 'Sleeve/0.2.0 (https://github.com/luandev/sleeve-app)';
export const MB_INTERVAL_MS = 1000;
export const POSITIVE_TTL_MS = 86400000;
export const NEGATIVE_TTL_MS = 300000;
export const MAX_CACHE = 64;
export const MAX_BYTES = 65536;

const MBID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const QID = /^Q[1-9][0-9]*$/;

const ADAPTERS = {
  'musicbrainz-core': {
    fields: new Set(['local-metadata', 'credits']),
    origin: 'https://musicbrainz.org',
    licence: 'CC0 core data',
    attribution: 'MusicBrainz identity, CC0 core data',
    validId: id => MBID.test(id || ''),
    path: ({releaseId, field}) => field === 'credits'
      ? `/ws/2/release/${releaseId}?inc=artist-credits&fmt=json`
      : `/ws/2/release/${releaseId}?fmt=json`,
    normalize(body, field) {
      if (!body || typeof body !== 'object' || typeof body.id !== 'string') return null;
      if (field === 'credits') {
        const credits = Array.isArray(body['artist-credit'])
          ? body['artist-credit'].map(entry => entry?.name || entry?.artist?.name).filter(name => typeof name === 'string')
          : [];
        return {id: body.id, title: body.title || '', credits};
      }
      return {
        id: body.id,
        title: typeof body.title === 'string' ? body.title : '',
        artist: body['artist-credit']?.[0]?.name || body['artist-credit']?.[0]?.artist?.name || '',
        date: typeof body.date === 'string' ? body.date : ''
      };
    }
  },
  wikidata: {
    fields: new Set(['local-metadata']),
    origin: 'https://www.wikidata.org',
    licence: 'CC0 structured data',
    attribution: 'Wikidata structured data, CC0',
    validId: id => QID.test(id || ''),
    path: ({releaseId}) => `/wiki/Special:EntityData/${releaseId}.json`,
    normalize(body, _field, releaseId) {
      const entity = body?.entities?.[releaseId];
      if (!entity || typeof entity !== 'object') return null;
      const label = entity.labels?.en?.value;
      return {id: releaseId, title: typeof label === 'string' ? label : ''};
    }
  },
  'cover-art-archive': {
    fields: new Set(['artwork']),
    origin: 'https://coverartarchive.org',
    licence: 'archival availability is not a reuse licence',
    attribution: 'Cover Art Archive release identity and image role',
    validId: id => MBID.test(id || ''),
    path: ({releaseId}) => `/release/${releaseId}`,
    normalize(body) {
      if (!body || typeof body !== 'object' || !Array.isArray(body.images)) return null;
      return {
        id: body.release || '',
        images: body.images.map(image => ({
          role: Array.isArray(image?.types) ? image.types[0] || 'unknown' : 'unknown',
          front: Boolean(image?.front)
        }))
      };
    }
  }
};

function result(partial) {
  return {
    serve: false,
    stale: false,
    value: null,
    origin: null,
    fetchedAt: null,
    ttlMs: null,
    licence: null,
    attribution: null,
    reason: null,
    ...partial
  };
}

export function createProviderLayer({
  fetchImpl = fetch,
  now = () => Date.now(),
  sleep = ms => new Promise(resolve => setTimeout(resolve, ms)),
  userAgent = USER_AGENT,
  optOut = false,
  allowLive = false,
  bases = {}
} = {}) {
  const cache = new Map();
  const inflight = new Map();
  const retryAt = new Map();
  const lastFetchAt = new Map();
  let fetches = 0;

  function cacheKey(source, field, releaseId) {
    return `${source}|${field}|${releaseId}`;
  }

  function trimCache() {
    while (cache.size > MAX_CACHE) {
      const oldest = cache.keys().next().value;
      cache.delete(oldest);
    }
  }

  function baseFor(source) {
    if (bases[source]) return bases[source].replace(/\/$/, '');
    return ADAPTERS[source]?.origin || '';
  }

  async function readBody(response) {
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length > MAX_BYTES) return {error: 'oversized'};
    try {
      return {body: JSON.parse(buffer.toString('utf8'))};
    } catch {
      return {error: 'malformed'};
    }
  }

  async function waitForBudget(source) {
    const interval = source === 'musicbrainz-core' ? MB_INTERVAL_MS : 0;
    if (!lastFetchAt.has(source) || interval <= 0) return;
    const wait = lastFetchAt.get(source) + interval - now();
    if (wait > 0) await sleep(wait);
  }

  async function fetchOnce(adapter, source, field, releaseId) {
    await waitForBudget(source);
    const url = `${baseFor(source)}${adapter.path({releaseId, field})}`;
    const parsed = new URL(url);
    const allowed = new Set(['musicbrainz.org', 'coverartarchive.org', 'www.wikidata.org', '127.0.0.1', 'localhost']);
    if (!allowed.has(parsed.hostname)) {
      return result({status: 'unavailable', source, field, reason: 'host-not-allowed'});
    }
    fetches += 1;
    lastFetchAt.set(source, now());
    const response = await fetchImpl(url, {
      headers: {Accept: 'application/json', 'User-Agent': userAgent},
      redirect: 'error'
    });
    if (response.status === 429) {
      const retryAfter = Number(response.headers.get('retry-after') || 1);
      retryAt.set(source, now() + Math.max(1, retryAfter) * 1000);
      return {http: 429};
    }
    if (response.status === 404) return {http: 404};
    if (response.status === 503 || !response.ok) return {http: response.status || 503};
    const read = await readBody(response);
    if (read.error) return {http: 200, error: read.error};
    const value = adapter.normalize(read.body, field, releaseId);
    if (!value) return {http: 200, error: 'malformed'};
    return {http: 200, value};
  }

  async function lookup({source, field, releaseId} = {}) {
    const adapter = ADAPTERS[source];
    if (optOut) return result({status: 'unavailable', source, field, reason: 'opt-out'});
    if (!adapter) return result({status: 'unavailable', source, field, reason: 'unsupported-source'});
    if (!adapter.fields.has(field)) return result({status: 'unavailable', source, field, reason: 'unsupported-field'});
    if (!adapter.validId(releaseId)) return result({status: 'unavailable', source, field, reason: 'invalid-id'});

    const rights = decideUse({source, field});
    if (!rights.serve) {
      return result({
        status: rights.status === 'withdrawn' ? 'withdrawn' : 'unavailable',
        source,
        field,
        reason: rights.reason,
        attribution: adapter.attribution,
        licence: adapter.licence
      });
    }

    const key = cacheKey(source, field, releaseId);
    const cached = cache.get(key);
    if (cached?.withdrawn) {
      return result({status: 'withdrawn', source, field, reason: 'withdrawn', stale: false, serve: false});
    }
    if (cached && cached.expiresAt > now() && cached.status === 'ok') {
      return result({
        status: 'ok',
        serve: true,
        source,
        field,
        value: cached.value,
        origin: cached.origin,
        fetchedAt: cached.fetchedAt,
        ttlMs: cached.ttlMs,
        licence: cached.licence,
        attribution: cached.attribution,
        reason: 'cache'
      });
    }
    if (cached && cached.expiresAt > now() && cached.status === 'no-match') {
      return result({status: 'no-match', source, field, reason: 'negative-cache', origin: cached.origin, fetchedAt: cached.fetchedAt, ttlMs: cached.ttlMs, licence: cached.licence, attribution: cached.attribution});
    }

    if ((retryAt.get(source) || 0) > now()) {
      if (cached?.status === 'ok' && rights.serve) {
        return result({
          status: 'stale',
          serve: true,
          stale: true,
          source,
          field,
          value: cached.value,
          origin: cached.origin,
          fetchedAt: cached.fetchedAt,
          ttlMs: cached.ttlMs,
          licence: cached.licence,
          attribution: cached.attribution,
          reason: 'rate-limited'
        });
      }
      return result({status: 'rate-limited', source, field, reason: 'retry-after'});
    }

    if (!allowLive && !bases[source]) {
      return result({status: 'unavailable', source, field, reason: 'provider-disabled'});
    }

    if (inflight.has(key)) return inflight.get(key);

    const pending = (async () => {
      try {
        const fetched = await fetchOnce(adapter, source, field, releaseId);
        const fetchedAt = now();
        if (fetched.http === 429 || fetched.http === 503 || (fetched.http && fetched.http !== 200 && fetched.http !== 404)) {
          if (cached?.status === 'ok') {
            return result({
              status: 'stale',
              serve: true,
              stale: true,
              source,
              field,
              value: cached.value,
              origin: cached.origin,
              fetchedAt: cached.fetchedAt,
              ttlMs: cached.ttlMs,
              licence: cached.licence,
              attribution: cached.attribution,
              reason: fetched.http === 429 ? 'rate-limited' : 'outage'
            });
          }
          return result({
            status: fetched.http === 429 ? 'rate-limited' : 'outage',
            source,
            field,
            reason: fetched.http === 429 ? 'retry-after' : 'outage'
          });
        }
        if (fetched.http === 404) {
          cache.set(key, {
            status: 'no-match',
            origin: adapter.origin,
            fetchedAt,
            ttlMs: NEGATIVE_TTL_MS,
            expiresAt: fetchedAt + NEGATIVE_TTL_MS,
            licence: adapter.licence,
            attribution: adapter.attribution
          });
          trimCache();
          return result({status: 'no-match', source, field, reason: 'no-match', origin: adapter.origin, fetchedAt, ttlMs: NEGATIVE_TTL_MS, licence: adapter.licence, attribution: adapter.attribution});
        }
        if (fetched.error) {
          return result({status: 'unavailable', source, field, reason: fetched.error});
        }
        const entry = {
          status: 'ok',
          value: fetched.value,
          origin: adapter.origin,
          fetchedAt,
          ttlMs: POSITIVE_TTL_MS,
          expiresAt: fetchedAt + POSITIVE_TTL_MS,
          licence: adapter.licence,
          attribution: adapter.attribution
        };
        cache.set(key, entry);
        trimCache();
        return result({
          status: 'ok',
          serve: true,
          source,
          field,
          value: fetched.value,
          origin: entry.origin,
          fetchedAt,
          ttlMs: entry.ttlMs,
          licence: entry.licence,
          attribution: entry.attribution,
          reason: 'fetch'
        });
      } finally {
        inflight.delete(key);
      }
    })();
    inflight.set(key, pending);
    return pending;
  }

  function withdraw(source, field, releaseId) {
    const key = cacheKey(source, field, releaseId);
    const cached = cache.get(key);
    if (cached) cached.withdrawn = true;
    else cache.set(key, {withdrawn: true, status: 'withdrawn'});
  }

  return {lookup, withdraw, fetches: () => fetches};
}
