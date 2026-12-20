const normal = (value) => String(value || "").toLowerCase();
export function filterAlbums(albums, filters, current, history = []) {
  const query = normal(filters.query).trim();
  const selected = albums.filter((album) => {
    if (
      query &&
      !normal(
        [
          album.title,
          album.artist,
          ...(album.genres || []),
          ...(album.moods || []),
        ].join(" "),
      ).includes(query)
    )
      return false;
    if (filters.genre && !album.genres?.includes(filters.genre)) return false;
    if (filters.mood && !album.moods?.includes(filters.mood)) return false;
    if (
      filters.decade &&
      (filters.decade === "unknown"
        ? !!album.year
        : Math.floor((album.year || 0) / 10) * 10 !== Number(filters.decade))
    )
      return false;
    if (filters.smart === "unplayed" && history.includes(album.id))
      return false;
    if (filters.smart === "artwork" && !album.thumb) return false;
    if (
      filters.smart === "similar" &&
      (!current ||
        !(album.genres || []).some((g) => current.genres?.includes(g)))
    )
      return false;
    if (
      filters.smart === "tempo" &&
      (!current?.bpm || !album.bpm || Math.abs(current.bpm - album.bpm) > 18)
    )
      return false;
    return true;
  });
  const first = (album, key) => normal(album[key]?.[0] || "\uffff");
  const release = (album) => {const date=Date.parse(album.releaseDate || (album.year ? album.year + "-01-01" : ""));return Number.isFinite(date)?date:null;};
  return selected.sort((a, b) => {
    switch (filters.sort) {
      case "newest":
        return (
          (release(b) ?? -Infinity) - (release(a) ?? -Infinity) ||
          normal(a.title).localeCompare(normal(b.title)) ||
          String(a.id).localeCompare(String(b.id))
        );
      case "oldest":
        return (
          (release(a) ?? Infinity) - (release(b) ?? Infinity) ||
          normal(a.title).localeCompare(normal(b.title)) ||
          String(a.id).localeCompare(String(b.id))
        );
      case "genre":
        return (
          first(a, "genres").localeCompare(first(b, "genres")) ||
          normal(a.artist).localeCompare(normal(b.artist)) ||
          String(a.id).localeCompare(String(b.id))
        );
      case "mood":
        return (
          first(a, "moods").localeCompare(first(b, "moods")) ||
          normal(a.title).localeCompare(normal(b.title)) ||
          String(a.id).localeCompare(String(b.id))
        );
      case "title":
        return (
          normal(a.title).localeCompare(normal(b.title)) ||
          String(a.id).localeCompare(String(b.id))
        );
      default:
        return (
          normal(a.artist).localeCompare(normal(b.artist)) ||
          normal(a.title).localeCompare(normal(b.title)) ||
          String(a.id).localeCompare(String(b.id))
        );
    }
  });
}
export function facets(albums, key) {
  return [...new Set(albums.flatMap((a) => a[key] || []))].sort((a, b) =>
    a.localeCompare(b),
  );
}

export function mergeAlbumPages(existing, incoming) {
  const merged = new Map();
  for (const album of existing || []) if (album?.id) merged.set(album.id, album);
  for (const album of incoming || []) if (album?.id) merged.set(album.id, album);
  return [...merged.values()];
}

export function groupAlbumsByArtist(albums){
  const groups=new Map();
  for(const album of albums){
    const artist=String(album.artist||'').trim().replace(/\s+/g,' ');
    const key=artist?artist.normalize('NFKC').toLowerCase():'unknown:'+album.id;
    if(!groups.has(key))groups.set(key,{key,artist:artist||'Unknown artist',albums:[],genres:[]});
    const group=groups.get(key);
    if(!group.albums.some(item=>item.id===album.id))group.albums.push(album);
    for(const genre of album.genres||[])if(!group.genres.includes(genre))group.genres.push(genre);
  }
  return [...groups.values()];
}
