const unique = (albums) => {
  const seen = new Set();
  const rows = [];
  for (const album of albums || []) {
    if (!album?.id || seen.has(album.id)) continue;
    seen.add(album.id);
    rows.push(album);
  }
  return rows;
};

export function nextGeneration(current) {
  const value = Number(current);
  return (Number.isFinite(value) && value > 0 ? Math.floor(value) : 0) + 1;
}

export function acceptGeneration(currentGeneration, pageGeneration) {
  if (pageGeneration == null || pageGeneration === '') return true;
  const incoming = Number(pageGeneration);
  if (!Number.isFinite(incoming)) return false;
  const current = Number(currentGeneration) || 0;
  return incoming >= current;
}

export function uniqueAlbums(albums) {
  return unique(albums);
}

export function nearestFallback(selected, remaining) {
  const rows = unique(remaining);
  if (!selected) return rows[0]?.id || null;
  const sameArtist = rows.find((album) => album.artist === selected.artist);
  if (sameArtist) return sameArtist.id;
  if (rows[0]) return rows[0].id;
  return selected.artist ? 'artist:' + selected.artist : null;
}

export function reconcileRefresh({
  query = '',
  selectedId = null,
  playingId = null,
  playbackIntent = null,
  previousAlbums = [],
  incomingAlbums = [],
  rowState = {},
  currentGeneration = 0,
  pageGeneration = null,
  availableIds = null
} = {}) {
  const previous = unique(previousAlbums);
  if (!acceptGeneration(currentGeneration, pageGeneration)) {
    return {
      accepted: false,
      late: true,
      query,
      albums: previous,
      selectedId,
      missing: false,
      removedId: null,
      playbackIntent,
      playingId,
      focusFallback: selectedId,
      substituteId: null,
      restoredState: selectedId ? rowState[selectedId] || null : null,
      available: true
    };
  }

  const albums = unique(incomingAlbums);
  const ids = new Set(albums.map((album) => album.id));
  const known = availableIds instanceof Set ? availableIds : null;
  const selected = previous.find((album) => album.id === selectedId)
    || albums.find((album) => album.id === selectedId)
    || null;
  const present = Boolean(selectedId) && (ids.has(selectedId) || Boolean(known?.has(selectedId)));

  if (selectedId && !present) {
    return {
      accepted: true,
      late: false,
      query,
      albums,
      selectedId: null,
      missing: true,
      removedId: selectedId,
      playbackIntent,
      playingId,
      focusFallback: nearestFallback(selected, albums),
      substituteId: null,
      restoredState: null,
      available: false
    };
  }

  const playingAvailable = !playingId || ids.has(playingId) || Boolean(known?.has(playingId)) || !known;
  return {
    accepted: true,
    late: false,
    query,
    albums,
    selectedId: selectedId || null,
    missing: false,
    removedId: null,
    playbackIntent,
    playingId,
    focusFallback: selectedId || nearestFallback(selected, albums),
    substituteId: null,
    restoredState: selectedId ? rowState[selectedId] || null : null,
    available: playingAvailable
  };
}

export function markQueueAvailability(entries, availableIds) {
  const known = availableIds instanceof Set ? availableIds : null;
  return (entries || []).map((entry) => {
    const id = entry?.album?.id || entry?.id;
    return {
      ...entry,
      available: !known || known.has(id),
      substituteId: null
    };
  });
}
