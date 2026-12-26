export type AlbumCover = Readonly<{ id: string; title: string; artwork: string | null }>;
export type AlbumPreview = Readonly<{
  playing: AlbumCover;
  preview: AlbumCover | null;
  generation: number;
  requestedPlay: boolean;
}>;
type Event =
  | { type: 'step'; offset: -1 | 1 }
  | { type: 'return' | 'play' }
  | { type: 'playing'; album: AlbumCover }
  | { type: 'artwork'; id: string; generation: number; artwork: string | null };
type Result = { state: AlbumPreview; intent?: { type: 'play-album'; id: string } };

export function createAlbumPreview(playing: AlbumCover): AlbumPreview {
  return { playing, preview: null, generation: 0, requestedPlay: false };
}

export function updateAlbumPreview(state: AlbumPreview, event: Event, collection: readonly AlbumCover[]): Result {
  switch (event.type) {
    case 'step': {
      const current = collection.findIndex(album => album.id === (state.preview ?? state.playing).id);
      const next = current < 0 ? undefined : collection[current + event.offset];
      if (!next) return { state };
      return { state: { ...state, preview: next.id === state.playing.id ? null : next,
        generation: state.generation + 1, requestedPlay: false } };
    }
    case 'return':
      return { state: { ...state, preview: null, generation: state.generation + 1, requestedPlay: false } };
    case 'playing':
      if (event.album.id === state.playing.id) return { state: { ...state, playing: event.album } };
      return { state: { ...createAlbumPreview(event.album), generation: state.generation + 1 } };
    case 'artwork':
      if (!state.preview || state.preview.id !== event.id || state.generation !== event.generation) return { state };
      return { state: { ...state, preview: { ...state.preview, artwork: event.artwork } } };
    case 'play':
      if (!state.preview || state.requestedPlay) return { state };
      return { state: { ...state, requestedPlay: true }, intent: { type: 'play-album', id: state.preview.id } };
  }
}
