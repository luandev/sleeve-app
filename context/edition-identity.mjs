// Local edition matching. Provider lookup and Plex writes stay outside this module.
export const DURATION_TOLERANCE_MS = 2000;
export const IDENTIFIER_HIERARCHY = [
  'libraryAlbumId',
  'libraryTrackId',
  'releaseGroupId',
  'releaseId',
  'recordingId',
  'filePartId'
];
export const WITHHELD_LINKS = ['release-photos', 'timed-lyrics', 'edition-credits'];

export function normalizeText(value) {
  return String(value ?? '').normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
}

function trackConflict(libraryTracks, candidateTracks) {
  if (!Array.isArray(libraryTracks) || !Array.isArray(candidateTracks)) return 'track-count';
  if (libraryTracks.length !== candidateTracks.length) return 'track-count';
  for (let index = 0; index < libraryTracks.length; index++) {
    const left = libraryTracks[index];
    const right = candidateTracks[index];
    if (left.disc !== right.disc) return 'disc';
    if (left.position !== right.position) return 'position';
    if (normalizeText(left.title) !== normalizeText(right.title)) return 'title';
    if (!Number.isInteger(left.durationMs) || !Number.isInteger(right.durationMs)) return 'durationMs';
    if (Math.abs(left.durationMs - right.durationMs) > DURATION_TOLERANCE_MS) return 'durationMs';
  }
  return null;
}

function artworkConflict(library, candidate) {
  if (library?.artworkId && candidate?.artworkId && library.artworkId !== candidate.artworkId) return 'artwork';
  return null;
}

function recordingLinks(library, candidate, confirmed) {
  const tracks = Array.isArray(library?.tracks) ? library.tracks : [];
  return tracks.map((track, index) => {
    const recording = candidate?.tracks?.[index];
    if (!confirmed || !recording) {
      return {
        libraryTrackId: track.id,
        recordingId: null,
        confidence: 'withheld',
        reason: confirmed ? 'missing-recording' : 'release-unconfirmed'
      };
    }
    return {
      libraryTrackId: track.id,
      recordingId: recording.id,
      confidence: 'confirmed',
      reason: 'ordered-track-evidence'
    };
  });
}

function result(library, fields) {
  const confirmed = fields.decision === 'confirm';
  return {
    libraryAlbumId: library.albumId,
    decision: fields.decision,
    confirmedReleaseId: confirmed ? fields.confirmedReleaseId : null,
    releaseConfidence: confirmed ? 'confirmed' : fields.decision === 'conflict' ? 'conflict' : 'withheld',
    recordingConfidence: recordingLinks(library, fields.candidate, confirmed),
    reasons: fields.reasons,
    withheld: confirmed ? [] : [...WITHHELD_LINKS],
    conflictField: fields.conflictField ?? null,
    revision: fields.revision ?? 1,
    library: {
      albumId: library.albumId,
      title: library.title ?? null,
      artist: library.artist ?? null,
      year: library.year ?? null,
      artworkId: library.artworkId ?? null
    }
  };
}

export function genreFallback({albumGenre, artistGenre} = {}) {
  if (typeof albumGenre === 'string' && albumGenre.trim()) {
    return {genre: albumGenre, source: 'album', labelled: false};
  }
  if (typeof artistGenre === 'string' && artistGenre.trim()) {
    return {genre: artistGenre, source: 'artist', labelled: true};
  }
  return {genre: null, source: 'unknown', labelled: true};
}

export function resolveEdition(input, revision = 1) {
  const library = input?.library;
  const candidates = Array.isArray(input?.candidates) ? input.candidates : [];
  if (!library?.albumId) throw new Error('library album id required');

  if (library.releaseId) {
    const exact = candidates.filter(candidate => candidate.releaseId === library.releaseId);
    if (exact.length === 1) {
      const candidate = exact[0];
      const conflictField = artworkConflict(library, candidate) || trackConflict(library.tracks, candidate.tracks);
      if (!conflictField) {
        return result(library, {
          decision: 'confirm',
          confirmedReleaseId: candidate.releaseId,
          candidate,
          reasons: ['exact-release-identifier', 'ordered-track-evidence'],
          revision
        });
      }
      return result(library, {
        decision: 'conflict',
        candidate,
        reasons: ['exact-release-identifier', `conflict:${conflictField}`],
        conflictField,
        revision
      });
    }
    if (exact.length > 1) {
      return result(library, {
        decision: 'conflict',
        reasons: ['duplicate-release-identifier'],
        conflictField: 'releaseId',
        revision
      });
    }
  }

  return result(library, {
    decision: 'abstain',
    reasons: library.releaseId ? ['release-identifier-unmatched'] : ['no-decisive-identifier'],
    revision
  });
}

export function createEditionStore() {
  const automatic = new Map();
  const corrections = new Map();
  const revisions = new Map();

  function nextRevision(albumId) {
    const revision = (revisions.get(albumId) || 0) + 1;
    revisions.set(albumId, revision);
    return revision;
  }

  function current(albumId) {
    return corrections.get(albumId) || automatic.get(albumId) || null;
  }

  return {
    resolve(input) {
      const albumId = input.library.albumId;
      const resolved = resolveEdition(input, nextRevision(albumId));
      automatic.set(albumId, {input, result: resolved});
      corrections.delete(albumId);
      return resolved;
    },
    correct(albumId, releaseId, input = automatic.get(albumId)?.input) {
      if (!input || input.library.albumId !== albumId) throw new Error('unknown library album');
      const candidate = (input.candidates || []).find(entry => entry.releaseId === releaseId);
      const revision = nextRevision(albumId);
      if (!candidate) {
        const rejected = result(input.library, {
          decision: 'conflict',
          reasons: ['correction-unknown-release'],
          conflictField: 'releaseId',
          revision
        });
        corrections.set(albumId, {input, result: rejected});
        return rejected;
      }
      const conflictField = artworkConflict(input.library, candidate) || trackConflict(input.library.tracks, candidate.tracks);
      if (conflictField) {
        const rejected = result(input.library, {
          decision: 'conflict',
          candidate,
          reasons: ['correction-rejected', `conflict:${conflictField}`],
          conflictField,
          revision
        });
        corrections.set(albumId, {input, result: rejected});
        return rejected;
      }
      const accepted = result(input.library, {
        decision: 'confirm',
        confirmedReleaseId: candidate.releaseId,
        candidate,
        reasons: ['local-correction', 'ordered-track-evidence'],
        revision
      });
      corrections.set(albumId, {input, result: accepted});
      return accepted;
    },
    undo(albumId) {
      const previous = automatic.get(albumId);
      if (!previous) throw new Error('unknown library album');
      corrections.delete(albumId);
      const restored = {...previous.result, revision: nextRevision(albumId)};
      automatic.set(albumId, {input: previous.input, result: restored});
      return restored;
    },
    reset(albumId) {
      return this.undo(albumId);
    },
    current
  };
}
