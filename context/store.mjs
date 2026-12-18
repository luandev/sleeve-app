import { open } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { isIP } from 'node:net';

const idPattern = /^[a-z0-9][a-z0-9-]{0,63}$/;
const categories = ['release', 'credit', 'recording', 'award', 'review'];
const fail = () => { throw new Error('Invalid album facts corpus'); };
const object = (x, keys) => {
  if (!x || typeof x !== 'object' || Array.isArray(x) || Object.keys(x).some(k => !keys.includes(k))) fail();
};
const text = (x, max = 160) => { if (typeof x !== 'string' || !x.trim() || x.length > max || /[\x00-\x1f\x7f]/.test(x)) fail(); };
const id = x => { if (typeof x !== 'string' || !idPattern.test(x)) fail(); };
const list = (x, max = 64) => { if (!Array.isArray(x) || x.length > max) fail(); };
const oneOf = (x, values) => { if (!values.includes(x)) fail(); };
const unique = values => { if (new Set(values).size !== values.length) fail(); };
const date = x => { if (typeof x !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(x) || !Number.isFinite(Date.parse(x)) || new Date(x).toISOString().slice(0, 10) !== x) fail(); };
const url = x => {
  text(x, 2048);
  let parsed; try { parsed = new URL(x); } catch { fail(); }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.port || !parsed.hostname.includes('.') || isIP(parsed.hostname.replace(/[\[\]]/g, '')) || /(?:\.local|\.internal|\.home\.arpa)$/.test(parsed.hostname)) fail();
};
const strings = (x, max = 16) => { list(x, max); x.forEach(v => text(v)); unique(x); };

export function validateCorpus(data) {
  object(data, ['schemaVersion', 'mode', 'checkedAt', 'albums']);
  if (data.schemaVersion !== 1) fail();
  oneOf(data.mode, ['sample', 'curated']); date(data.checkedAt); list(data.albums, 100);
  unique(data.albums.map(a => a.id));
  for (const album of data.albums) {
    object(album, ['id', 'title', 'artist', 'releaseYear', 'identity', 'coverage', 'tracks', 'people', 'facts', 'artwork', 'sources', 'missing']);
    id(album.id); text(album.title); text(album.artist);
    if (!Number.isInteger(album.releaseYear) || album.releaseYear < 1800 || album.releaseYear > 2200) fail();
    oneOf(album.identity, ['album-level', 'edition-confirmed']); oneOf(album.coverage, ['partial', 'complete']);
    strings(album.missing);
    for (const field of ['tracks', 'people', 'facts', 'artwork', 'sources']) { list(album[field]); unique(album[field].map(x => x.id)); }
    if (!album.sources.length) fail();
    for (const source of album.sources) { object(source, ['id', 'title', 'url']); id(source.id); text(source.title); url(source.url); }
    for (const person of album.people) { object(person, ['id', 'name', 'roles']); id(person.id); text(person.name); strings(person.roles); }
    for (const track of album.tracks) { object(track, ['id', 'title', 'index']); id(track.id); text(track.title); if (!Number.isInteger(track.index) || track.index < 1 || track.index > 1000) fail(); }
    const refs = (values, available) => { list(values, 8); unique(values); if (values.some(v => !available.some(x => x.id === v))) fail(); };
    for (const fact of album.facts) {
      object(fact, ['id', 'category', 'subject', 'label', 'value', 'personIds', 'sourceIds', 'review']);
      id(fact.id); oneOf(fact.category, categories); text(fact.label, 48); text(fact.value, 140);
      object(fact.subject, ['type', 'id']); oneOf(fact.subject.type, ['album', 'track']); id(fact.subject.id);
      if (fact.subject.type === 'album' ? fact.subject.id !== album.id : !album.tracks.some(t => t.id === fact.subject.id)) fail();
      refs(fact.personIds, album.people); refs(fact.sourceIds, album.sources); if (!fact.sourceIds.length) fail();
      if (fact.category === 'review') {
        object(fact.review, ['reviewer', 'publication', 'date', 'rating', 'scale']); text(fact.review.reviewer); text(fact.review.publication); date(fact.review.date);
        if (!Number.isFinite(fact.review.rating) || !Number.isFinite(fact.review.scale) || fact.review.scale <= 0 || fact.review.rating < 0 || fact.review.rating > fact.review.scale) fail();
      } else if (fact.review !== undefined) fail();
    }
    for (const art of album.artwork) {
      object(art, ['id', 'role', 'creatorId', 'assetUrl', 'rights', 'licenseUrl', 'sourceIds']); id(art.id);
      oneOf(art.role, ['front', 'back', 'booklet', 'other']); if (art.creatorId !== null && !album.people.some(p => p.id === art.creatorId)) fail();
      oneOf(art.rights, ['unreviewed', 'licensed', 'public-domain']);
      if (art.assetUrl !== null) { url(art.assetUrl); if (art.rights === 'unreviewed') fail(); }
      if (art.licenseUrl !== null) url(art.licenseUrl);
      if (art.rights === 'licensed' && !art.licenseUrl) fail();
      refs(art.sourceIds, album.sources); if (!art.sourceIds.length) fail();
    }
    if (album.coverage === 'complete' && album.missing.length) fail();
  }
  return data;
}

export async function loadContextStore(file = fileURLToPath(new URL('./sample-albums.json', import.meta.url))) {
  let handle;
  try {
    handle = await open(file, 'r'); const stat = await handle.stat();
    if (!stat.isFile() || stat.size > 1024 * 1024) fail();
    // Read at most the fixed bound even if an operator replaces/grows the file.
    const buffer = Buffer.alloc(1024 * 1024 + 1);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    if (bytesRead > 1024 * 1024) fail();
    const data = validateCorpus(JSON.parse(buffer.subarray(0, bytesRead).toString('utf8')));
    const meta = { schemaVersion: 1, mode: data.mode, checkedAt: data.checkedAt };
    return {
      available: true,
      index: () => ({ ...meta, items: data.albums.map(a => ({ id: a.id, title: a.title, artist: a.artist, releaseYear: a.releaseYear, identity: a.identity, coverage: a.coverage, factCount: a.facts.length })) }),
      album: key => { const album = data.albums.find(a => a.id === key); return album ? { ...meta, album } : null; }
    };
  } catch { return { available: false }; }
  finally { await handle?.close(); }
}

export function contextResponse(store, pathname, params) {
  const base = '/api/v1/context/albums';
  if (pathname !== base && !pathname.startsWith('/api/v1/context/')) return null;
  if ([...params].length) return { status: 400, data: { error: 'Context query parameters are not supported' } };
  const detail = pathname.match(/^\/api\/v1\/context\/albums\/([a-z0-9][a-z0-9-]{0,63})$/);
  if (pathname !== base && !detail) return { status: 400, data: { error: 'Invalid context request' } };
  if (!store.available) return { status: 503, data: { error: 'Album facts unavailable' } };
  const data = detail ? store.album(detail[1]) : store.index();
  return data ? { status: 200, data } : { status: 404, data: { error: 'Album context not found' } };
}
