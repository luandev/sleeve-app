// Local edition overlay. Plex writes, provider lookup and queue changes stay outside this module.
import {createEditionStore} from './edition-identity.mjs';

export const SCHEMA_VERSION = 1;
export const STORAGE_KEY = 'sleeve-edition-overlay-v1';
export const OPENER = 'inspect-editions';
export const UNCERTAIN = 'Edition unconfirmed';

function clone(value) {
  return structuredClone(value);
}

function emptyState() {
  return {schemaVersion: SCHEMA_VERSION, albums: {}};
}

function libraryCopy(library) {
  return {
    albumId: library.albumId,
    title: library.title ?? null,
    artist: library.artist ?? null,
    year: library.year ?? null,
    artworkId: library.artworkId ?? null,
    tracks: Array.isArray(library.tracks) ? clone(library.tracks) : []
  };
}

function pressingLabel(candidate, index) {
  const year = candidate.year == null ? 'year unknown' : String(candidate.year);
  return `Pressing ${index + 1} · ${candidate.releaseId} · ${year}`;
}

function attributionFor(entry) {
  if (entry.correction?.releaseId) {
    return `Local correction · ${entry.correction.releaseId} · version ${entry.version}`;
  }
  if (entry.result?.decision === 'confirm' && entry.result.confirmedReleaseId) {
    return `Matched edition · ${entry.result.confirmedReleaseId}`;
  }
  return UNCERTAIN;
}

function visibleEdition(entry) {
  if (entry.correction?.releaseId) return entry.correction.releaseId;
  if (entry.result?.decision === 'confirm') return entry.result.confirmedReleaseId;
  return null;
}

export function libraryFromAlbum(album, tracks = []) {
  if (!album?.id) throw new Error('library album id required');
  return {
    albumId: album.id,
    title: album.title ?? null,
    artist: album.artist ?? null,
    year: album.year ?? null,
    artworkId: album.thumb ?? album.artworkId ?? null,
    tracks: (tracks || []).map((track, index) => ({
      id: track.id,
      title: track.title,
      disc: track.disc || 1,
      position: track.index || track.position || index + 1,
      durationMs: Number.isInteger(track.durationMs)
        ? track.durationMs
        : Math.round(Number(track.duration) || 0)
    }))
  };
}

export function createEditionCorrection({saved, save} = {}) {
  let matcher = createEditionStore();
  let state = emptyState();
  if (saved) state = hydrateState(saved);

  function hydrateState(snapshot) {
    matcher = createEditionStore();
    if (!snapshot || snapshot.schemaVersion !== SCHEMA_VERSION) return emptyState();
    const albums = {};
    for (const [albumId, entry] of Object.entries(snapshot.albums || {})) {
      if (!entry?.library?.albumId || entry.library.albumId !== albumId) continue;
      albums[albumId] = {
        library: libraryCopy(entry.library),
        candidates: clone(entry.candidates || []),
        queue: clone(entry.queue || []),
        version: Number(entry.version) || 1,
        result: clone(entry.result || null),
        correction: entry.correction ? clone(entry.correction) : null,
        inspecting: false,
        returnFocus: OPENER
      };
      matcher.resolve({library: entry.library, candidates: entry.candidates || []});
      if (entry.correction?.releaseId) {
        matcher.correct(albumId, entry.correction.releaseId, {
          library: entry.library,
          candidates: entry.candidates || []
        });
      }
    }
    return {schemaVersion: SCHEMA_VERSION, albums};
  }

  function commit() {
    save?.(snapshot());
  }

  function requireAlbum(albumId) {
    const entry = state.albums[albumId];
    if (!entry) throw new Error('unknown library album');
    return entry;
  }

  function snapshot() {
    return clone(state);
  }

  function view(albumId) {
    const entry = requireAlbum(albumId);
    return {
      albumId,
      library: libraryCopy(entry.library),
      queue: clone(entry.queue),
      version: entry.version,
      inspecting: entry.inspecting,
      pressings: entry.candidates.map((candidate, index) => ({
        releaseId: candidate.releaseId,
        label: pressingLabel(candidate, index),
        year: candidate.year ?? null
      })),
      selectedReleaseId: visibleEdition(entry),
      attribution: attributionFor(entry),
      uncertain: visibleEdition(entry) == null,
      correctionActive: Boolean(entry.correction?.releaseId),
      returnFocus: entry.returnFocus || OPENER,
      plex: {
        albumId: entry.library.albumId,
        title: entry.library.title,
        artist: entry.library.artist,
        year: entry.library.year
      }
    };
  }

  return {
    bind({library, candidates = [], queue = []} = {}) {
      if (!library?.albumId) throw new Error('library album id required');
      const previous = state.albums[library.albumId];
      const resolved = matcher.resolve({library, candidates});
      const keepCorrection = previous?.correction?.releaseId
        && candidates.some(candidate => candidate.releaseId === previous.correction.releaseId);
      let result = resolved;
      let correction = null;
      if (keepCorrection) {
        result = matcher.correct(library.albumId, previous.correction.releaseId, {library, candidates});
        correction = result.decision === 'confirm'
          ? {releaseId: previous.correction.releaseId, version: previous.correction.version}
          : null;
      }
      state.albums[library.albumId] = {
        library: libraryCopy(library),
        candidates: clone(candidates),
        queue: clone(queue),
        version: previous?.version || resolved.revision || 1,
        result,
        correction,
        inspecting: false,
        returnFocus: OPENER
      };
      if (keepCorrection && correction) {
        state.albums[library.albumId].version = previous.version;
      }
      commit();
      return view(library.albumId);
    },
    inspect(albumId) {
      const entry = requireAlbum(albumId);
      entry.inspecting = true;
      entry.returnFocus = OPENER;
      return view(albumId);
    },
    close(albumId) {
      const entry = requireAlbum(albumId);
      entry.inspecting = false;
      entry.returnFocus = OPENER;
      return view(albumId);
    },
    choose(albumId, releaseId) {
      const entry = requireAlbum(albumId);
      const accepted = matcher.correct(albumId, releaseId, {
        library: entry.library,
        candidates: entry.candidates
      });
      entry.version += 1;
      entry.result = accepted;
      entry.inspecting = false;
      entry.returnFocus = OPENER;
      if (accepted.decision === 'confirm' && accepted.confirmedReleaseId === releaseId) {
        entry.correction = {releaseId, version: entry.version};
      } else {
        entry.correction = null;
      }
      commit();
      return view(albumId);
    },
    reset(albumId) {
      const entry = requireAlbum(albumId);
      const restored = matcher.reset(albumId);
      entry.version += 1;
      entry.result = restored;
      entry.correction = null;
      entry.inspecting = false;
      entry.returnFocus = OPENER;
      commit();
      return view(albumId);
    },
    applyLate(albumId, response) {
      const entry = requireAlbum(albumId);
      const incoming = Number(response?.revision ?? response?.version ?? 0);
      if (incoming < entry.version || (entry.correction && incoming <= entry.version)) {
        return {...view(albumId), ignored: true, reason: 'stale-revision'};
      }
      if (entry.correction) {
        return {...view(albumId), ignored: true, reason: 'local-correction'};
      }
      return {...view(albumId), ignored: false};
    },
    recoverOffline(albumId) {
      return view(albumId);
    },
    hydrate(snapshot) {
      state = hydrateState(snapshot);
      return snapshot ? clone(state) : emptyState();
    },
    current: view,
    snapshot,
    visible(albumId) {
      return view(albumId);
    }
  };
}
