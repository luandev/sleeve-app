// Read-only card status. Job controls, provider writes and playback stay outside this module.

export const SCHEMA_VERSION = 1;
export const ELIGIBLE_CARDS = ['artwork', 'info', 'lyrics', 'files', 'summary'];
export const AVAILABILITY = ['ready', 'partial', 'missing', 'restricted', 'needs-review'];
export const WORK = ['idle', 'queued', 'fetching', 'refreshing', 'retry_wait', 'failed', 'disabled'];
export const POLL_DELAYS_MS = [3000, 10000, 30000];
export const TERMINAL_WORK = new Set(['idle', 'failed', 'disabled']);
export const WITHHELD_LINKS = ['release-photos', 'timed-lyrics', 'edition-credits'];

const ALBUM_ID = /^(?:\d+|[a-z0-9][a-z0-9-]{0,63})$/;
const TRACK_ID = /^(?:\d+|[a-z0-9][a-z0-9-]{0,63})$/;
const SCOPE_TO_CARD = {
  artwork: 'artwork',
  cover: 'artwork',
  info: 'info',
  credits: 'info',
  lyrics: 'lyrics',
  files: 'files',
  summary: 'summary'
};

function clone(value) {
  return structuredClone(value);
}

function cardState(input = {}) {
  const availability = AVAILABILITY.includes(input.availability) ? input.availability : 'missing';
  const work = WORK.includes(input.work) ? input.work : 'idle';
  return {
    availability,
    work,
    freshness: input.freshness || (availability === 'ready' ? 'fresh' : 'unknown'),
    lastSuccessAt: input.lastSuccessAt ?? null,
    failureCode: input.failureCode ?? null,
    retryAt: input.retryAt ?? null,
    content: typeof input.content === 'string' ? input.content : null
  };
}

function identityState(input, albumId) {
  const decision = ['confirm', 'abstain', 'conflict'].includes(input?.decision) ? input.decision : 'abstain';
  return {
    libraryAlbumId: String(albumId),
    decision,
    mappingRevision: Number.isInteger(input?.mappingRevision) && input.mappingRevision > 0 ? input.mappingRevision : 1,
    withheldLinks: decision === 'confirm' ? [] : [...WITHHELD_LINKS]
  };
}

export function defaultCards({artworkReady = false, providersDisabled = true} = {}) {
  const idleWork = providersDisabled ? 'disabled' : 'idle';
  return {
    artwork: cardState({
      availability: artworkReady ? 'ready' : 'missing',
      work: 'idle',
      freshness: artworkReady ? 'fresh' : 'unknown',
      content: artworkReady ? 'Local cover' : null
    }),
    info: cardState({availability: 'missing', work: idleWork}),
    lyrics: cardState({availability: 'missing', work: idleWork}),
    files: cardState({availability: 'missing', work: idleWork}),
    summary: cardState({availability: 'missing', work: idleWork})
  };
}

export function cardsFromEvidence(rows = [], options = {}) {
  const cards = defaultCards(options);
  let revision = 1;
  let previousContent = null;
  const now = typeof options.now === 'function' ? options.now() : Date.now();
  for (const row of rows) {
    if (!row) continue;
    revision = Math.max(revision, Number(row.revision) || 1);
    const cardName = SCOPE_TO_CARD[row.fieldScope];
    if (!cardName) continue;
    if (row.withdrawn || (row.rights && row.rights !== 'permitted' && row.rights !== 'unknown')) {
      cards[cardName] = cardState({
        availability: 'restricted',
        work: 'idle',
        lastSuccessAt: row.retrievedAt ?? null,
        content: cards[cardName].content
      });
      continue;
    }
    if (row.negative) {
      cards[cardName] = cardState({
        availability: 'missing',
        work: 'idle',
        lastSuccessAt: row.retrievedAt ?? null
      });
      continue;
    }
    const content = typeof row.payload?.content === 'string' ? row.payload.content
      : typeof row.payload?.text === 'string' ? row.payload.text
      : null;
    const stale = row.expiry != null && Number(row.expiry) < now;
    cards[cardName] = cardState({
      availability: content || row.payload?.ready ? 'ready' : 'partial',
      work: stale ? 'refreshing' : 'idle',
      freshness: stale ? 'stale' : 'fresh',
      lastSuccessAt: row.retrievedAt ?? null,
      content
    });
    if (content) previousContent = content;
  }
  return {cards, revision, previousContent};
}

export function statusCopy(snapshot) {
  const cards = ELIGIBLE_CARDS.map(name => snapshot.cards[name]);
  const ready = cards.filter(card => card.availability === 'ready').length;
  const eligible = snapshot.eligible;
  const parts = [];
  if (eligible == null) parts.push(`${ready} ready`, 'Total unknown');
  else parts.push(`${ready} of ${eligible} ready`);

  const work = cards.map(card => card.work);
  if (work.includes('refreshing') || work.includes('fetching')) parts.push('Checking credits');
  else if (work.includes('queued')) parts.push('Credits check queued');
  else if (work.includes('retry_wait')) parts.push('Lyrics retry scheduled');
  else if (work.includes('failed')) parts.push('Offline');

  if (snapshot.cards.artwork.availability === 'restricted') parts.push('Artwork restricted');

  const previous = snapshot.previousContent;
  const previousKept = Boolean(previous) && (
    work.includes('refreshing') || work.includes('failed') || snapshot.cards.artwork.availability === 'restricted'
  );
  if (previousKept) parts.push(previous);

  const visible = parts.join(' · ');
  return {
    ready,
    eligible: eligible ?? null,
    completed: ready,
    visible,
    spoken: visible,
    percent: null,
    previousKept
  };
}

export function snapshotEtag(snapshot) {
  const text = JSON.stringify({
    schemaVersion: snapshot.schemaVersion,
    albumId: snapshot.albumId,
    trackId: snapshot.trackId,
    revision: snapshot.revision,
    cards: snapshot.cards,
    previousContent: snapshot.previousContent,
    eligible: snapshot.eligible,
    identity: snapshot.identity
  });
  let hash = 2166136261;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return '"' + (hash >>> 0).toString(16).padStart(8, '0') + '"';
}

export function projectStatus(input) {
  if (!input?.albumId || !ALBUM_ID.test(String(input.albumId))) throw new Error('album id required');
  if (input.trackId != null && input.trackId !== '' && !TRACK_ID.test(String(input.trackId))) {
    throw new Error('track id invalid');
  }
  if (input.schemaVersion != null && Number(input.schemaVersion) !== SCHEMA_VERSION) {
    const error = new Error('wrong version');
    error.code = 'wrong-version';
    throw error;
  }
  const identity = identityState(input.identity, input.albumId);
  const cards = {};
  for (const name of ELIGIBLE_CARDS) cards[name] = cardState(input.cards?.[name]);
  if (identity.decision !== 'confirm' && cards.lyrics.content) {
    cards.lyrics = cardState({
      ...cards.lyrics,
      availability: cards.lyrics.availability === 'restricted' ? 'restricted' : 'needs-review',
      content: null
    });
  }
  const snapshot = {
    schemaVersion: SCHEMA_VERSION,
    albumId: String(input.albumId),
    trackId: input.trackId ? String(input.trackId) : null,
    revision: Number.isInteger(input.revision) && input.revision > 0 ? input.revision : 1,
    eligible: input.eligible === null ? null : (input.eligible ?? ELIGIBLE_CARDS.length),
    previousContent: input.previousContent ?? null,
    cards,
    album: {availability: 'ready', work: 'idle', local: true},
    identity
  };
  const copy = statusCopy(snapshot);
  return {
    ...snapshot,
    ...copy,
    etag: snapshotEtag(snapshot)
  };
}

export function createCardStatusStore({now = () => Date.now()} = {}) {
  const subjects = new Map();

  function key(albumId, trackId) {
    return `${albumId}::${trackId || ''}`;
  }

  function read(albumId, trackId = null) {
    return subjects.get(key(albumId, trackId)) || null;
  }

  function compute(albumId, trackId, options = {}) {
    const evidence = Array.isArray(options.evidenceRows) ? options.evidenceRows : [];
    const projected = evidence.length ? cardsFromEvidence(evidence, {...options, now}) : null;
    return projectStatus({
      albumId,
      trackId,
      revision: projected?.revision || 1,
      eligible: ELIGIBLE_CARDS.length,
      previousContent: projected?.previousContent || null,
      cards: projected?.cards || defaultCards(options),
      identity: options.identity
    });
  }

  return {
    put(input) {
      const projected = projectStatus(input);
      subjects.set(key(projected.albumId, projected.trackId), projected);
      return projected;
    },
    get(albumId, trackId = null, options = {}) {
      const computed = compute(albumId, trackId, options);
      const existing = read(albumId, trackId);
      if (existing && existing.revision >= computed.revision) return existing;
      return computed;
    },
    apply(albumId, patch, trackId = null) {
      const current = this.get(albumId, trackId);
      if (patch.revision != null && patch.revision < current.revision) {
        return {accepted: false, reason: 'stale-revision', snapshot: current};
      }
      const next = projectStatus({
        ...current,
        ...patch,
        albumId,
        trackId,
        revision: patch.revision ?? current.revision + 1,
        cards: {...current.cards, ...(patch.cards || {})},
        previousContent: patch.previousContent ?? current.previousContent ?? current.cards.info.content,
        identity: patch.identity ?? current.identity
      });
      subjects.set(key(albumId, trackId), next);
      return {accepted: true, snapshot: next};
    },
    now
  };
}

export function createStatusSession() {
  let generation = 0;
  let albumId = null;
  let trackId = null;
  let visible = true;
  let disposed = false;
  let lastAnnounced = null;
  let pollIndex = 0;
  let snapshot = null;

  function terminal(current) {
    if (!current) return false;
    return ELIGIBLE_CARDS.every(name => TERMINAL_WORK.has(current.cards[name].work));
  }

  return {
    select(nextAlbumId, nextTrackId = null) {
      generation += 1;
      albumId = nextAlbumId;
      trackId = nextTrackId;
      pollIndex = 0;
      snapshot = null;
      lastAnnounced = null;
      return {generation, albumId, trackId};
    },
    setVisible(next) {
      visible = Boolean(next);
    },
    dispose() {
      disposed = true;
    },
    accept(reply) {
      if (disposed || !visible) return {accepted: false, reason: 'inactive'};
      if (!reply || reply.albumId !== albumId || (reply.trackId || null) !== (trackId || null)) {
        return {accepted: false, reason: 'subject-mismatch'};
      }
      if (reply.generation != null && reply.generation !== generation) {
        return {accepted: false, reason: 'stale-generation'};
      }
      if (snapshot && reply.revision < snapshot.revision) {
        return {accepted: false, reason: 'stale-revision'};
      }
      snapshot = reply;
      const announce = reply.visible !== lastAnnounced;
      if (announce) lastAnnounced = reply.visible;
      return {
        accepted: true,
        snapshot: reply,
        announce,
        spoken: announce ? reply.spoken : null,
        mediaRestart: false,
        focusSteal: false
      };
    },
    acceptNotModified() {
      if (disposed || !visible || !snapshot) return {accepted: false, reason: 'inactive'};
      return {
        accepted: true,
        snapshot,
        announce: false,
        spoken: null,
        mediaRestart: false,
        focusSteal: false,
        notModified: true
      };
    },
    nextPollMs() {
      if (disposed || !visible || terminal(snapshot)) return null;
      const delay = POLL_DELAYS_MS[Math.min(pollIndex, POLL_DELAYS_MS.length - 1)];
      pollIndex += 1;
      return delay;
    },
    snapshot() {
      return snapshot ? clone(snapshot) : null;
    },
    generation() {
      return generation;
    }
  };
}

export function readStatusRequest(searchParams) {
  const albumId = searchParams.get('album') || '';
  const trackId = searchParams.get('track');
  const version = searchParams.get('version');
  if ([...searchParams.keys()].some(key => !['album', 'track', 'version'].includes(key))) {
    const error = new Error('unknown parameter');
    error.code = 'bad-request';
    throw error;
  }
  return projectStatus({
    albumId,
    trackId,
    schemaVersion: version == null ? SCHEMA_VERSION : Number(version)
  });
}
