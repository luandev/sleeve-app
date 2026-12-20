export const DEFAULT_ARTWORK_BUDGET_BYTES = 16 * 1024 * 1024;
export const METADATA_LIMIT = 100;
export const QUEUE_ALBUM_LIMIT = 2;
const BYTES_PER_PIXEL = 4;

export function decodedBytes(width, height) {
  const w = Number(width), h = Number(height);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w < 0 || h < 0) throw new Error('Invalid artwork dimension');
  if (w === 0 || h === 0) return 0;
  return Math.ceil(w) * Math.ceil(h) * BYTES_PER_PIXEL;
}

export function createArtworkBudget({ limitBytes = DEFAULT_ARTWORK_BUDGET_BYTES } = {}) {
  if (!Number.isFinite(limitBytes) || limitBytes <= 0) throw new Error('Artwork budget must be a positive byte limit');
  const entries = new Map();
  const metadata = new Map();
  const queue = new Map();
  const listeners = new Set();
  let clock = 0;
  let currentKey = '';
  let mediaActive = '';
  let evicted = [];
  const usedBytes = () => [...entries.values()].reduce((sum, entry) => sum + entry.bytes, 0);
  const notify = () => { for (const listener of listeners) listener(snapshot()); };
  const snapshot = () => ({
    usedBytes: usedBytes(),
    limitBytes,
    currentKey,
    evicted: [...evicted],
    playbackProtected: true,
    media: { active: mediaActive },
    metadataCount: metadata.size,
    queueAlbums: [...queue.keys()],
    entries: [...entries.values()].map(entry => ({
      key: entry.key,
      width: entry.width,
      height: entry.height,
      bytes: entry.bytes,
      consumers: [...entry.consumers.keys()],
      essential: entry.essential,
      lastUsed: entry.lastUsed,
    })),
  });
  const refreshEssential = entry => {
    entry.essential = [...entry.consumers.values()].some(Boolean) || entry.key === currentKey && entry.consumers.has('sleeve');
  };
  const drop = key => {
    if (!entries.has(key)) return;
    entries.delete(key);
    evicted.push(key);
  };
  const enforce = ({ allOptional = false } = {}) => {
    const optional = [...entries.values()].filter(entry => !entry.essential).sort((a, b) => a.lastUsed - b.lastUsed);
    for (const entry of optional) {
      if (!allOptional && usedBytes() <= limitBytes) break;
      drop(entry.key);
    }
  };
  const retain = (key, { width, height, consumer, essential = false } = {}) => {
    if (!key || typeof key !== 'string') throw new Error('Artwork key required');
    if (!consumer || typeof consumer !== 'string') throw new Error('Artwork consumer required');
    const bytes = decodedBytes(width, height);
    clock += 1;
    let entry = entries.get(key);
    if (!entry) {
      entry = { key, width: Math.ceil(Number(width)), height: Math.ceil(Number(height)), bytes, consumers: new Map(), essential: false, lastUsed: clock };
      entries.set(key, entry);
    } else {
      entry.width = Math.ceil(Number(width));
      entry.height = Math.ceil(Number(height));
      entry.bytes = bytes;
      entry.lastUsed = clock;
    }
    entry.consumers.set(consumer, Boolean(essential) || consumer === 'sleeve' && key === currentKey);
    refreshEssential(entry);
    if (!entry.essential && (bytes > limitBytes || usedBytes() > limitBytes)) enforce();
    else if (usedBytes() > limitBytes) enforce();
    if (!entries.has(key) && !entry.essential) {
      notify();
      return snapshot();
    }
    if (usedBytes() > limitBytes) enforce();
    notify();
    return snapshot();
  };
  return {
    retain,
    release(key, consumer) {
      const entry = entries.get(key);
      if (!entry) return snapshot();
      if (consumer) entry.consumers.delete(consumer);
      else entry.consumers.clear();
      if (!entry.consumers.size) drop(key);
      else refreshEssential(entry);
      notify();
      return snapshot();
    },
    has(key) { return entries.has(key); },
    setCurrent(key) {
      currentKey = key || '';
      for (const entry of entries.values()) {
        if (entry.consumers.has('sleeve')) entry.consumers.set('sleeve', entry.key === currentKey);
        refreshEssential(entry);
      }
      enforce();
      notify();
      return snapshot();
    },
    pressure() {
      enforce({ allOptional: true });
      notify();
      return snapshot();
    },
    retainMetadata(id, value) {
      if (!id) throw new Error('Metadata key required');
      if (metadata.size >= METADATA_LIMIT && !metadata.has(id)) metadata.delete(metadata.keys().next().value);
      metadata.set(id, value);
      return snapshot();
    },
    retainQueue(albumId, tracks) {
      if (!albumId) throw new Error('Queue album required');
      if (queue.size >= QUEUE_ALBUM_LIMIT && !queue.has(albumId)) queue.delete(queue.keys().next().value);
      queue.set(albumId, Array.isArray(tracks) ? tracks.slice() : []);
      return snapshot();
    },
    retainMedia(id) {
      mediaActive = id || mediaActive;
      return snapshot();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    snapshot,
  };
}

export const artworkBudget = createArtworkBudget();
