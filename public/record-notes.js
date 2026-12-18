const base = '/api/v1/context/albums';
const normalize = value => String(value ?? '').normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

export function listeningNotes(tracks) {
  const count = tracks.length;
  const lines = [count + (count === 1 ? ' track' : ' tracks')];
  if (!count || !tracks.every(t => Number.isFinite(t.duration) && t.duration > 0)) return lines;
  const clock = ms => {
    const s = Math.round(ms / 1000);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };
  lines[0] += ' · ' + clock(tracks.reduce((sum,t) => sum + t.duration, 0)) + ' total';
  const longest = tracks.reduce((a,b) => a.duration >= b.duration ? a : b);
  if (count > 1) lines.push('Longest track · ' + longest.title + ' · ' + clock(longest.duration));
  return lines;
}

export async function recordNotes(album, get) {
  if (!normalize(album.artist) || !normalize(album.title) || !Number.isInteger(album.year)) return [];
  const matches = a => a.identity === 'album-level' && a.releaseYear === album.year &&
    normalize(a.title) === normalize(album.title) && normalize(a.artist) === normalize(album.artist);
  const index = await get(base);
  if (index.schemaVersion !== 1) return [];
  const candidates = index.items.filter(matches);
  if (candidates.length !== 1 || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(candidates[0].id)) return [];
  const id = candidates[0].id;
  const detail = await get(base + '/' + id);
  const a = detail.album;
  if (detail.schemaVersion !== 1 || detail.mode !== index.mode || a.id !== id || !matches(a)) return [];
  const credits = a.facts.filter(f => f.category === 'credit' && f.subject.type === 'album' && f.subject.id === id);
  return credits.map(f => ({
    label: f.label, value: f.value,
    links: a.sources.filter(s => f.sourceIds.includes(s.id) && /^https:\/\//i.test(s.url))
  })).filter(c => c.links.length);
}

export function creditHeading(label) {
  return label === 'Producer' ? 'Who produced this album?' : label;
}
