// Decisions stay independent of React, rendering and platform audio lifecycles.
export function successorBoundary(entries, currentIndex) {
  const current = entries[currentIndex];
  if (!current) return -1;
  return entries.findIndex(
    (entry, index) =>
      index > currentIndex && entry.album.id !== current.album.id,
  );
}
const artistKey = (album) =>
  String(album?.artist || "")
    .trim()
    .toLowerCase();
const hash = (value) => {
  let n = 2166136261;
  for (const c of String(value)) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  return n >>> 0;
};
export function albumPicks(albums, entries, current) {
  const seen = new Set(entries.map((entry) => entry.album.id));
  const artists = new Set(
    entries.map((entry) => artistKey(entry.album)).filter(Boolean),
  );
  if (artistKey(current)) artists.add(artistKey(current));
  const normal = (tags) => (tags || []).map((tag) => String(tag).toLowerCase());
  const ranked = albums
    .filter(
      (album) =>
        !seen.has(album.id) &&
        artistKey(album) &&
        !artists.has(artistKey(album)),
    )
    .map((album) => {
      let score = 0;const reasons=[];
      for (const key of ["genres", "moods", "styles"]) {
        const tags = normal(current?.[key]);
        const shared=normal(album[key]).filter(tag=>tags.includes(tag));
        if(shared.length)reasons.push((key==='genres'?'Genre':key==='moods'?'Mood':'Style')+' · '+shared[0]);
        score +=
          normal(album[key]).filter((tag) => tags.includes(tag)).length *
          (key === "genres" ? 3 : 2);
      }
      if (current?.bpm && album.bpm && Math.abs(current.bpm - album.bpm) <= 18){score += 2;reasons.push('Known tempo · '+Math.round(album.bpm)+' BPM');}
      return { album, score,reasons };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        hash(a.album.id + current?.id) - hash(b.album.id + current?.id),
    );
  const picks = [];
  for (const pick of ranked) {
    const key = artistKey(pick.album);
    if (artists.has(key)) continue;
    artists.add(key);
    picks.push(pick);
    if (picks.length === 3) break;
  }
  return picks;
}
