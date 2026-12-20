export const LATENCY_MS = 400;
export const DEFAULT_VOLUME = 0.65;
export const START_FOCUS = 'browse-records';

const ALBUMS = [
  {id: 'album-amber', title: 'Album Amber', artist: 'North Desk', edition: 'Amber Ledger original'},
  {id: 'album-amber-alt', title: 'Album Amber', artist: 'North Desk', edition: null}
];

function cloneAlbums() {
  return ALBUMS.map(album => ({...album}));
}

export function createListeningPrototype({
  layout = 'compact',
  volumeAvailable = true,
  now = () => 0
} = {}) {
  let state;

  function starting() {
    return {
      layout,
      volumeAvailable,
      layer: 'empty',
      selectedId: null,
      inspectedId: null,
      focus: START_FOCUS,
      playback: 'silent',
      playCalls: 0,
      volume: DEFAULT_VOLUME,
      pauseIntent: false,
      error: null,
      pending: null,
      provider: 'idle',
      edition: null,
      simulated: ['latency', 'playback-double', 'provider', 'missing-edition', 'unavailable-volume']
    };
  }

  function snapshot() {
    return {
      ...state,
      pending: state.pending ? {...state.pending} : null,
      simulated: [...state.simulated],
      albums: cloneAlbums()
    };
  }

  function albumById(id) {
    return ALBUMS.find(album => album.id === id) || null;
  }

  function reset() {
    state = starting();
    return snapshot();
  }

  function settleProvider() {
    if (!state.pending) return;
    if (now() < state.pending.readyAt) return;
    const album = albumById(state.pending.albumId);
    if (!album || state.inspectedId !== album.id) {
      state.pending = null;
      return;
    }
    state.provider = album.edition ? 'ready' : 'missing-edition';
    state.edition = album.edition;
    state.pending = null;
  }

  function dispatch(action) {
    if (!action || typeof action !== 'object' || typeof action.type !== 'string') {
      throw new Error('action type required');
    }
    settleProvider();
    switch (action.type) {
      case 'reset':
        return reset();
      case 'browse':
        state.layer = 'library';
        state.focus = 'browse-records';
        state.error = null;
        break;
      case 'inspect': {
        const album = albumById(action.id);
        if (!album) throw new Error('unknown album');
        state.inspectedId = album.id;
        state.focus = `inspect-${album.id}`;
        state.provider = 'late';
        state.edition = null;
        state.pending = {albumId: album.id, readyAt: now() + LATENCY_MS};
        state.error = null;
        break;
      }
      case 'play':
        if (!state.inspectedId && !state.selectedId) throw new Error('selection required');
        state.selectedId = state.inspectedId || state.selectedId;
        state.layer = 'room';
        state.playback = 'playing';
        state.pauseIntent = false;
        state.playCalls += 1;
        state.focus = 'play';
        state.error = null;
        break;
      case 'pause':
        state.playback = state.selectedId ? 'paused' : 'silent';
        state.pauseIntent = true;
        state.focus = 'pause';
        break;
      case 'open-sleeve':
        if (!state.selectedId) throw new Error('selection required');
        state.layer = 'sleeve';
        state.focus = 'open-album-details';
        break;
      case 'open-volume':
        if (!state.volumeAvailable) {
          state.error = 'volume-unavailable';
          break;
        }
        if (state.layout === 'compact') {
          state.layer = 'volume';
          state.focus = 'volume';
        } else {
          state.focus = 'volume';
        }
        break;
      case 'set-volume': {
        if (!state.volumeAvailable) {
          state.error = 'volume-unavailable';
          break;
        }
        const value = Number(action.value);
        if (!Number.isFinite(value)) throw new Error('volume required');
        state.volume = Math.max(0, Math.min(1, value));
        state.focus = 'volume';
        break;
      }
      case 'back':
        if (state.layer === 'sleeve') {
          state.layer = 'room';
          state.focus = 'open-album-details';
        } else if (state.layer === 'volume') {
          state.layer = 'room';
          state.focus = 'volume';
        } else if (state.layer === 'library') {
          state.layer = state.selectedId ? 'room' : 'empty';
          state.focus = START_FOCUS;
        } else if (state.layer === 'room') {
          state.layer = 'library';
          state.focus = START_FOCUS;
        }
        break;
      case 'tick':
        settleProvider();
        break;
      case 'inject-transient':
        state.error = 'transient';
        break;
      case 'inject-outage':
        if (state.playback === 'playing') state.playback = 'interrupted';
        state.error = 'outage';
        break;
      case 'recover':
        if (state.error === 'outage') {
          state.error = null;
          if (state.pauseIntent) state.playback = 'paused';
          else if (state.selectedId) state.playback = 'playing';
        }
        break;
      case 'set-layout':
        if (action.layout !== 'compact' && action.layout !== 'wide') throw new Error('layout required');
        state.layout = action.layout;
        if (state.layout === 'wide' && state.layer === 'volume') {
          state.layer = 'room';
          state.focus = 'volume';
        }
        break;
      default:
        throw new Error(`unknown action ${action.type}`);
    }
    return snapshot();
  }

  reset();
  return {reset, snapshot, dispatch, albums: cloneAlbums};
}

export function replayWalkthrough(prototype, steps) {
  const observed = [];
  for (const step of steps) {
    observed.push(prototype.dispatch(step));
  }
  return observed;
}
