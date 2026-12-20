export const FIELDS = [
  'local-metadata',
  'artwork',
  'press-photos',
  'credits',
  'lyrics',
  'release-era'
];

export const TERMS_REVIEWED = '2026-12-20';

const row = (source, field, extra) => ({
  source,
  field,
  display: extra.display,
  cache: extra.cache,
  attribution: extra.attribution,
  expiry: extra.expiry,
  region: extra.region,
  removal: extra.removal,
  termsUrl: extra.termsUrl,
  termsReviewed: TERMS_REVIEWED,
  localAlternative: extra.localAlternative,
  rights: extra.rights
});

export const REGISTER = [
  row('plex-local', 'local-metadata', {
    display: 'permitted',
    cache: 'local-library',
    attribution: 'library tags',
    expiry: 'until library refresh',
    region: 'owner library',
    removal: 'drop when the library record is removed',
    termsUrl: 'https://github.com/luandev/sleeve-app/blob/main/docs/features/provider-rights.md',
    localAlternative: 'Keep the local album id, title, artist and year.',
    rights: 'local-library'
  }),
  row('plex-local', 'credits', {
    display: 'permitted',
    cache: 'local-library',
    attribution: 'library tags',
    expiry: 'until library refresh',
    region: 'owner library',
    removal: 'drop when the library record is removed',
    termsUrl: 'https://github.com/luandev/sleeve-app/blob/main/docs/features/provider-rights.md',
    localAlternative: 'Show only credits already present in local tags.',
    rights: 'local-library'
  }),
  row('plex-local', 'artwork', {
    display: 'permitted',
    cache: 'local-library',
    attribution: 'local cover',
    expiry: 'until library refresh',
    region: 'owner library',
    removal: 'drop when the library record is removed',
    termsUrl: 'https://github.com/luandev/sleeve-app/blob/main/docs/features/provider-rights.md',
    localAlternative: 'Use the local cover already stored with the album.',
    rights: 'local-library'
  }),
  row('local-lyrics', 'lyrics', {
    display: 'permitted',
    cache: 'owner-supplied',
    attribution: 'owner-supplied file',
    expiry: 'until the owner removes the file',
    region: 'owner library',
    removal: 'drop when the owner removes the file',
    termsUrl: 'https://github.com/luandev/sleeve-app/blob/main/docs/research/music-data-sources.md',
    localAlternative: 'Use a local .lrc or .txt file the owner supplied. Possession is not redistribution.',
    rights: 'owner-supplied'
  }),
  row('musicbrainz-core', 'local-metadata', {
    display: 'permitted',
    cache: 'allowed',
    attribution: 'MusicBrainz identity, CC0 core data',
    expiry: 'refresh on identity change',
    region: 'worldwide, subject to local law',
    removal: 'drop on withdrawal or identity correction',
    termsUrl: 'https://musicbrainz.org/doc/About/Data_License',
    localAlternative: 'Keep the local library identity when a MusicBrainz match is withheld.',
    rights: 'cc0-core'
  }),
  row('musicbrainz-core', 'credits', {
    display: 'permitted',
    cache: 'allowed',
    attribution: 'MusicBrainz identity, CC0 core data',
    expiry: 'refresh on identity change',
    region: 'worldwide, subject to local law',
    removal: 'drop on withdrawal or identity correction',
    termsUrl: 'https://musicbrainz.org/doc/About/Data_License',
    localAlternative: 'Keep local tagged credits when a MusicBrainz match is withheld.',
    rights: 'cc0-core'
  }),
  row('musicbrainz-supplementary', 'credits', {
    display: 'review',
    cache: 'noncommercial-review',
    attribution: 'MusicBrainz, CC BY-NC-SA 3.0',
    expiry: 'recheck commercial use before retain',
    region: 'worldwide, subject to local law',
    removal: 'drop if commercial use is unresolved',
    termsUrl: 'https://musicbrainz.org/doc/About/Data_License',
    localAlternative: 'Keep local tagged credits and withhold supplementary notes.',
    rights: 'cc-by-nc-sa'
  }),
  row('wikidata', 'local-metadata', {
    display: 'permitted',
    cache: 'allowed',
    attribution: 'Wikidata structured data, CC0',
    expiry: 'refresh on identity change',
    region: 'worldwide, subject to local law',
    removal: 'drop on withdrawal or identity correction',
    termsUrl: 'https://www.wikidata.org/wiki/Wikidata:Licensing',
    localAlternative: 'Keep the local library identity.',
    rights: 'cc0'
  }),
  row('wikipedia', 'release-era', {
    display: 'permitted',
    cache: 'allowed-with-attribution',
    attribution: 'Wikipedia article link, CC BY-SA 4.0',
    expiry: 'refresh when the cited revision changes',
    region: 'worldwide, subject to local law',
    removal: 'drop copied text on withdrawal; keep the source link',
    termsUrl: 'https://en.wikipedia.org/wiki/Wikipedia:Copyrights',
    localAlternative: 'Link the article and withhold copied paragraphs.',
    rights: 'cc-by-sa'
  }),
  row('wikipedia', 'artwork', {
    display: 'unavailable',
    cache: 'forbidden',
    attribution: 'per-file licence required',
    expiry: 'none until a file licence is reviewed',
    region: 'per-file',
    removal: 'do not store Wikipedia image bytes',
    termsUrl: 'https://en.wikipedia.org/wiki/Wikipedia:Copyrights',
    localAlternative: 'Use the local cover or a reviewed Commons file.',
    rights: 'unknown'
  }),
  row('commons', 'artwork', {
    display: 'review',
    cache: 'per-file',
    attribution: 'file author and licence',
    expiry: 'recheck the file licence before retain',
    region: 'per-file',
    removal: 'drop bytes if the file licence is withdrawn or unknown',
    termsUrl: 'https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia',
    localAlternative: 'Use the local cover until the file licence is reviewed.',
    rights: 'per-file'
  }),
  row('commons', 'press-photos', {
    display: 'review',
    cache: 'per-file',
    attribution: 'file author and licence',
    expiry: 'recheck the file licence before retain',
    region: 'per-file',
    removal: 'drop bytes if the file licence is withdrawn or unknown',
    termsUrl: 'https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia',
    localAlternative: 'Withhold the photo and keep a source link.',
    rights: 'per-file'
  }),
  row('cover-art-archive', 'artwork', {
    display: 'unavailable',
    cache: 'forbidden',
    attribution: 'archival availability is not a reuse licence',
    expiry: 'none until image rights are reviewed',
    region: 'per-image',
    removal: 'do not store Cover Art Archive bytes without a reviewed licence',
    termsUrl: 'https://musicbrainz.org/doc/Cover_Art_Archive',
    localAlternative: 'Use the local cover. Keep the release id and image role.',
    rights: 'unknown'
  }),
  row('lrclib', 'lyrics', {
    display: 'unavailable',
    cache: 'forbidden',
    attribution: 'API access is not a lyrics licence',
    expiry: 'none',
    region: 'unknown',
    removal: 'do not store LRCLIB lyric bytes or excerpts',
    termsUrl: 'https://lrclib.net/docs',
    localAlternative: 'Use owner-supplied local lyrics or mark lyrics unavailable.',
    rights: 'unknown'
  }),
  row('genius', 'lyrics', {
    display: 'unavailable',
    cache: 'forbidden',
    attribution: 'official terms were not retrieved',
    expiry: 'none',
    region: 'unknown',
    removal: 'do not store Genius lyric bytes or excerpts',
    termsUrl: 'https://docs.genius.com/',
    localAlternative: 'Use owner-supplied local lyrics or mark lyrics unavailable.',
    rights: 'unknown'
  }),
  row('discogs', 'local-metadata', {
    display: 'unavailable',
    cache: 'forbidden',
    attribution: 'API terms were not retrieved in this review',
    expiry: 'none',
    region: 'unknown',
    removal: 'do not store Discogs API content until terms are reviewed',
    termsUrl: 'https://support.discogs.com/hc/en-us/articles/360009334593-API-Terms-of-Use',
    localAlternative: 'Keep local library metadata and MusicBrainz core identity.',
    rights: 'unknown'
  }),
  row('journalism', 'release-era', {
    display: 'unavailable',
    cache: 'forbidden',
    attribution: 'no universal reuse permission',
    expiry: 'none',
    region: 'per-site',
    removal: 'do not archive articles; keep a citation link',
    termsUrl: 'https://github.com/luandev/sleeve-app/blob/main/docs/research/music-data-sources.md',
    localAlternative: 'Cite the source and withhold copied article text.',
    rights: 'unknown'
  })
];

const byKey = new Map(REGISTER.map(entry => [`${entry.source}:${entry.field}`, entry]));

export function lookupRights(source, field) {
  return byKey.get(`${source}:${field}`) || null;
}

export function decideUse({source, field, rights, withdrawn = false} = {}) {
  const entry = lookupRights(source, field);
  const effective = rights ?? entry?.rights ?? 'unknown';
  if (withdrawn || effective === 'withdrawn') {
    return {
      status: 'withdrawn',
      available: false,
      serve: false,
      refresh: false,
      reason: 'withdrawn',
      localAlternative: entry?.localAlternative || 'Mark the field unavailable.'
    };
  }
  if (!entry || effective === 'unknown' || entry.display === 'unavailable') {
    return {
      status: 'unavailable',
      available: false,
      serve: false,
      refresh: false,
      reason: !entry || effective === 'unknown' ? 'unknown-rights' : 'blocked',
      localAlternative: entry?.localAlternative || 'Mark the field unavailable.'
    };
  }
  const reviewedFile = new Set(['cc-by', 'cc-by-sa', 'public-domain']);
  if (entry.display === 'review' && entry.rights === 'per-file' && reviewedFile.has(effective)) {
    return {
      status: 'permitted',
      available: true,
      serve: true,
      refresh: true,
      reason: 'permitted',
      localAlternative: entry.localAlternative
    };
  }
  if (entry.display === 'review' && entry.rights === 'per-file') {
    return {
      status: 'review',
      available: false,
      serve: false,
      refresh: false,
      reason: 'file-licence-required',
      localAlternative: entry.localAlternative
    };
  }
  if (entry.display === 'review') {
    return {
      status: 'review',
      available: false,
      serve: false,
      refresh: false,
      reason: 'commercial-review',
      localAlternative: entry.localAlternative
    };
  }
  return {
    status: 'permitted',
    available: true,
    serve: true,
    refresh: entry.cache !== 'forbidden',
    reason: 'permitted',
    localAlternative: entry.localAlternative
  };
}

export function createRightsStore() {
  const items = new Map();
  return {
    put(record) {
      const decision = decideUse(record);
      items.set(record.id, {
        ...record,
        payload: decision.available ? record.payload : null,
        decision
      });
      return items.get(record.id);
    },
    serve(id) {
      const item = items.get(id);
      if (!item) {
        return {available: false, payload: null, reason: 'missing'};
      }
      const decision = decideUse(item);
      if (!decision.serve) {
        return {available: false, payload: null, reason: decision.reason};
      }
      return {available: true, payload: item.payload, reason: 'permitted'};
    },
    refresh(id, payload) {
      const item = items.get(id);
      if (!item) return {refreshed: false, reason: 'missing'};
      const decision = decideUse(item);
      if (!decision.refresh) {
        item.payload = null;
        item.decision = decision;
        return {refreshed: false, reason: decision.reason};
      }
      item.payload = payload;
      item.decision = decision;
      return {refreshed: true, reason: 'permitted'};
    },
    withdraw(id) {
      const item = items.get(id);
      if (!item) return {withdrawn: false, reason: 'missing'};
      item.withdrawn = true;
      item.rights = 'withdrawn';
      item.payload = null;
      item.decision = decideUse(item);
      return {withdrawn: true, reason: 'withdrawn'};
    }
  };
}
