// Session identity for queue loads. UI rendering does not own advancement.
export const QUEUE_STATES = [
  'idle',
  'preparing',
  'playing',
  'paused',
  'seeking',
  'overlap',
  'retry',
  'stopped'
];
export const QUEUE_ALBUM_LIMIT = 2;

export function boundEntries(entries, currentIndex = 0, albumLimit = QUEUE_ALBUM_LIMIT) {
  if (!Array.isArray(entries) || entries.length === 0) return [];
  const startAlbum = entries[Math.max(0, Math.min(currentIndex, entries.length - 1))]?.album?.id;
  const start = Math.max(0, entries.findIndex(entry => entry?.album?.id === startAlbum));
  const kept = [];
  const albums = new Set();
  for (let index = start; index < entries.length; index++) {
    const albumId = entries[index]?.album?.id;
    if (albumId && !albums.has(albumId)) {
      if (albums.size >= albumLimit) break;
      albums.add(albumId);
    }
    kept.push(entries[index]);
  }
  return kept;
}

export function createQueueSession() {
  let generation = 0;
  let state = 'idle';
  let owner = null;
  let successor = null;
  let playIntent = false;
  let entries = [];

  const snapshot = () => ({
    generation,
    state,
    owner,
    successor,
    playIntent,
    entries: entries.slice(),
    albumCount: new Set(entries.map(entry => entry.album?.id).filter(Boolean)).size
  });

  const bump = () => {
    generation += 1;
    return generation;
  };

  return {
    snapshot,
    get generation() { return generation; },
    accept(token) {
      return token === generation && state !== 'stopped';
    },
    select(albumId) {
      const token = bump();
      state = 'preparing';
      owner = albumId ?? null;
      successor = null;
      playIntent = true;
      return token;
    },
    append(albumId) {
      if (state === 'stopped' || state === 'idle') return this.select(albumId);
      successor = albumId ?? successor;
      return generation;
    },
    cancelSuccessor() {
      const token = bump();
      successor = null;
      entries = boundEntries(entries.filter(entry => !owner || entry.album?.id === owner), 0, 1);
      if (state !== 'stopped' && state !== 'idle') state = playIntent ? state : 'paused';
      return token;
    },
    stop() {
      const token = bump();
      state = 'stopped';
      owner = null;
      successor = null;
      playIntent = false;
      entries = [];
      return token;
    },
    pause() {
      if (state === 'stopped' || state === 'idle') return snapshot();
      playIntent = false;
      state = 'paused';
      return snapshot();
    },
    play() {
      if (state === 'stopped') return snapshot();
      playIntent = true;
      if (state === 'preparing' || state === 'paused' || state === 'retry' || state === 'seeking' || state === 'overlap') state = 'playing';
      return snapshot();
    },
    seek() {
      if (state === 'stopped' || state === 'idle') return snapshot();
      state = 'seeking';
      return snapshot();
    },
    overlap() {
      if (state === 'playing') state = 'overlap';
      return snapshot();
    },
    retry() {
      if (state === 'stopped') return snapshot();
      state = 'retry';
      return snapshot();
    },
    commit(token, nextEntries, {append = false, currentIndex = 0} = {}) {
      if (!this.accept(token)) return false;
      const incoming = Array.isArray(nextEntries) ? nextEntries : [];
      entries = boundEntries(append ? [...entries, ...incoming] : incoming, append ? currentIndex : 0);
      owner = entries[0]?.album?.id ?? owner;
      const albums = [...new Set(entries.map(entry => entry.album?.id).filter(Boolean))];
      successor = albums[1] ?? null;
      state = playIntent ? 'playing' : 'paused';
      return true;
    },
    ended(token, nextIndex) {
      if (!this.accept(token) || !playIntent) return false;
      if (!Number.isInteger(nextIndex) || nextIndex < 0 || nextIndex >= entries.length) {
        state = 'paused';
        playIntent = false;
        return false;
      }
      state = 'playing';
      return true;
    }
  };
}
