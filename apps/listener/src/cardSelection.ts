export type StackCard = 'Tracks' | 'Queue' | 'Info' | 'Files' | 'Summary';
export type NotesPage = 'Artwork' | 'Notes' | 'Lyrics';
export type Destination = 'Album' | StackCard | NotesPage;
export type LegacyDestination = 'Album' | 'Artwork' | 'Info' | 'Lyrics' | 'Files' | 'Summary';

export function resolveDestination(destination: Destination) {
  switch (destination) {
    case 'Album': return { surface: 'album' } as const;
    case 'Artwork':
    case 'Notes':
    case 'Lyrics': return { surface: 'notes', page: destination } as const;
    default: return { surface: 'stack', card: destination } as const;
  }
}

type Content = { status: 'pending' | 'unavailable' } | { status: 'ready'; text: string };
export type CardSelection = Readonly<{
  albumId: string;
  destination: Destination;
  pinned: Destination | null;
  generation: number;
  content: Content;
}>;
type Event =
  | { type: 'album'; albumId: string }
  | { type: 'select'; destination: Destination }
  | { type: 'pin' | 'unpin' | 'timer' }
  | { type: 'response'; albumId: string; destination: Destination; generation: number; text: string | null };

export function createCardSelection(albumId: string): CardSelection {
  return { albumId, destination: 'Album', pinned: null, generation: 0, content: { status: 'pending' } };
}

function open(state: CardSelection, albumId: string, destination: Destination): CardSelection {
  return { ...state, albumId, destination, generation: state.generation + 1, content: { status: 'pending' } };
}

export function reduceCardSelection(state: CardSelection, event: Event): CardSelection {
  switch (event.type) {
    case 'album':
      return event.albumId === state.albumId ? state : open(state, event.albumId, state.pinned ?? 'Album');
    case 'select':
      return event.destination === state.destination ? state : open(state, state.albumId, event.destination);
    case 'pin': return { ...state, pinned: state.destination };
    case 'unpin': return { ...state, pinned: null };
    case 'timer': return state;
    case 'response':
      if (event.generation !== state.generation || event.albumId !== state.albumId ||
          event.destination !== state.destination) return state;
      return { ...state, content: event.text?.trim() ? { status: 'ready', text: event.text } : { status: 'unavailable' } };
  }
}
