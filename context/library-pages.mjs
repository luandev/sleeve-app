import {createHash} from 'node:crypto';

export const PAGE_SIZE = 36;
export const MAX_PAGE_SIZE = 36;
export const QUERY_LIMIT = 120;
export const SNAPSHOT_TTL_MS = 30000;

const normal = (value) => String(value || '').toLowerCase();

export function clampPageSize(value) {
  const size = Number(value);
  if (!Number.isFinite(size) || size <= 0) return PAGE_SIZE;
  return Math.max(1, Math.min(MAX_PAGE_SIZE, Math.floor(size)));
}

export function normalizeQuery(value) {
  return String(value || '').slice(0, QUERY_LIMIT);
}

export function groupKey(album) {
  return normal(album?.artist) + '\0' + normal(album?.title);
}

export function stableSort(albums) {
  return [...albums].sort((left, right) =>
    normal(left.artist).localeCompare(normal(right.artist)) ||
    normal(left.title).localeCompare(normal(right.title)) ||
    String(left.id).localeCompare(String(right.id))
  );
}

export function snapshotId({section, query, total, ids}) {
  return createHash('sha256')
    .update(JSON.stringify({section: String(section || ''), query: String(query || ''), total: Number(total) || 0, ids: ids || []}))
    .digest('hex')
    .slice(0, 16);
}

export function parseCursor(cursor) {
  if (cursor == null || cursor === '') return null;
  const parts = String(cursor).split(':');
  if (parts.length !== 3) return {invalid: true};
  const [snapshot, offsetText, lastId] = parts;
  const offset = Number(offsetText);
  if (!snapshot || !lastId || !Number.isInteger(offset) || offset < 1) return {invalid: true};
  return {snapshot, offset, lastId};
}

export function encodeCursor(snapshot, offset, lastId) {
  return snapshot + ':' + offset + ':' + lastId;
}

function emptyPage({restartRequired = false, cancelled = false, total = 0, pageSize = PAGE_SIZE} = {}) {
  return {
    items: [],
    total,
    pageSize,
    loaded: 0,
    partial: false,
    nextCursor: null,
    snapshot: null,
    restartRequired,
    cancelled
  };
}

function prefixStable(albums, needed, complete) {
  if (complete || needed <= 0) return true;
  if (albums.length <= needed) return false;
  const sorted = stableSort(albums);
  return groupKey(sorted[needed - 1]) !== groupKey(sorted[needed]);
}

export function createLibraryStore({ttlMs = SNAPSHOT_TTL_MS, now = () => Date.now()} = {}) {
  const snapshots = new Map();

  function prune(time) {
    for (const [id, snapshot] of snapshots) {
      if (time - snapshot.created > ttlMs) snapshots.delete(id);
    }
  }

  function latest(section, query, time) {
    let found = null;
    for (const snapshot of snapshots.values()) {
      if (snapshot.section === section && snapshot.query === query && time - snapshot.created <= ttlMs) {
        if (!found || snapshot.created >= found.created) found = snapshot;
      }
    }
    return found;
  }

  async function fill(snapshot, needed, fetchPage, pageSize, signal) {
    while (!snapshot.complete && !prefixStable(snapshot.albums, needed, snapshot.complete)) {
      if (signal?.aborted) {
        const error = new Error('cancelled');
        error.code = 'CANCELLED';
        throw error;
      }
      const page = await fetchPage(snapshot.plexStart, pageSize, signal);
      snapshot.total = Number(page.total) || 0;
      const incoming = Array.isArray(page.items) ? page.items : [];
      const seen = new Set(snapshot.albums.map((album) => album.id));
      for (const album of incoming) {
        if (album?.id && !seen.has(album.id)) {
          snapshot.albums.push(album);
          seen.add(album.id);
        }
      }
      snapshot.plexStart += incoming.length;
      if (!incoming.length || snapshot.plexStart >= snapshot.total) snapshot.complete = true;
    }
    snapshot.albums = stableSort(snapshot.albums);
    if (!snapshot.id) {
      snapshot.id = snapshotId({
        section: snapshot.section,
        query: snapshot.query,
        total: snapshot.total,
        ids: snapshot.albums.map((album) => album.id)
      });
      snapshots.set(snapshot.id, snapshot);
    }
  }

  async function page({section, query = '', cursor = null, start = 0, pageSize = PAGE_SIZE, fetchPage, signal} = {}) {
    const size = clampPageSize(pageSize);
    const q = normalizeQuery(query);
    const time = now();
    prune(time);
    if (signal?.aborted) return emptyPage({cancelled: true, pageSize: size});

    const parsed = parseCursor(cursor);
    if (parsed?.invalid) return emptyPage({restartRequired: true, pageSize: size});

    try {
      let snapshot;
      let offset = 0;
      if (parsed) {
        snapshot = snapshots.get(parsed.snapshot);
        if (!snapshot || snapshot.section !== String(section) || snapshot.query !== q) {
          return emptyPage({restartRequired: true, pageSize: size});
        }
        const probe = await fetchPage(0, size, signal);
        if ((Number(probe.total) || 0) !== snapshot.total) {
          snapshots.delete(snapshot.id);
          return emptyPage({restartRequired: true, total: Number(probe.total) || 0, pageSize: size});
        }
        offset = parsed.offset;
        await fill(snapshot, offset, fetchPage, size, signal);
        if (offset > snapshot.albums.length || snapshot.albums[offset - 1]?.id !== parsed.lastId) {
          return emptyPage({restartRequired: true, total: snapshot.total, pageSize: size});
        }
      } else {
        offset = Number.isFinite(Number(start)) ? Math.max(0, Math.floor(Number(start))) : 0;
        snapshot = offset > 0 ? latest(String(section), q, time) : null;
        if (!snapshot) {
          snapshot = {
            id: null,
            section: String(section),
            query: q,
            total: 0,
            albums: [],
            plexStart: 0,
            complete: false,
            created: time
          };
        }
      }

      await fill(snapshot, offset + size, fetchPage, size, signal);
      if (offset > snapshot.albums.length) return emptyPage({restartRequired: Boolean(parsed), total: snapshot.total, pageSize: size});

      const items = snapshot.albums.slice(offset, offset + size);
      const loaded = offset + items.length;
      const last = items[items.length - 1];
      const more = Boolean(last) && (loaded < snapshot.albums.length || !snapshot.complete);
      return {
        items,
        total: snapshot.total,
        pageSize: size,
        loaded,
        partial: loaded < snapshot.total,
        nextCursor: more ? encodeCursor(snapshot.id, loaded, last.id) : null,
        snapshot: snapshot.id,
        restartRequired: false,
        cancelled: false
      };
    } catch (error) {
      if (error?.code === 'CANCELLED' || signal?.aborted) return emptyPage({cancelled: true, pageSize: size});
      throw error;
    }
  }

  return {page, snapshots};
}

export function mergeAlbumPages(existing, incoming) {
  const merged = new Map();
  for (const album of existing || []) if (album?.id) merged.set(album.id, album);
  for (const album of incoming || []) if (album?.id) merged.set(album.id, album);
  return [...merged.values()];
}
