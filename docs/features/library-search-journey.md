# Library search journey

Search journey for [#86](https://github.com/luandev/sleeve-app/issues/86). This designs one library search and selection journey across grid, artists and map for [#40](https://github.com/luandev/sleeve-app/issues/40). The inventory inputs are `apps/listener/src/Library.tsx`, `apps/listener/src/useCatalog.ts` and `apps/listener/src/ArtistCard.tsx`. Artist cards from merged [#66](https://github.com/luandev/sleeve-app/issues/66) are current library behavior. Search implementation and the map stay with [#16](https://github.com/luandev/sleeve-app/issues/16), [#27](https://github.com/luandev/sleeve-app/issues/27)–[#29](https://github.com/luandev/sleeve-app/issues/29), [#55](https://github.com/luandev/sleeve-app/issues/55)–[#57](https://github.com/luandev/sleeve-app/issues/57) and [#43](https://github.com/luandev/sleeve-app/issues/43). Navigation and production components stay unchanged.

Observed notes come from that source on `main` at `159caab`. Proposed notes are the later reversible journey. No browser journey, native compilation or physical-device measurement is claimed here.

```mermaid
flowchart LR
  A[Search or browse] --> B[Compare records]
  B --> C[Inspect edition]
  C --> D[Play or return]
  B -->|Unavailable| E[Preserve access and listener intent]
  C -->|Back| B
  B -->|Zero or partial results| F[Keep query and offer clear filters]
```

## Where state lives now

| State | Observed owner | Lost when the library sheet closes? |
| --- | --- | --- |
| Search query, genre, mood, decade, sort, smart filter, view | Listening room state passed into `Library` | No. Close restores those filters. |
| Artist-card expansion | `ArtistCard` local state | Yes. |
| Loaded albums, total, loading flag, section | `useCatalog` in the listening room | No. The first page loads, then more pages load on demand. |
| Playing album | Player provider | No. |
| Scroll offset | Library `FlatList` | Yes. |

The catalog request belongs to the room, so reopening the library does not by itself retry. Search matches album title, artist, genre or mood on the albums already loaded.

## Observed now

The Expo library defaults to Artist cards and can switch to All albums. There is no Expo genre map. The browser reference has a separate 3D genre space with genre chips and an album grid; that surface is not the proposed 2D map.

The status line shows matches and `loaded/total` records, plus `loading library…` while pages arrive. Artist cards also show the artist count. When the filtered list is empty and loading has finished, the empty copy is `No records match these filters. Try clearing one.` When the filtered list is empty and the catalog is still loading, the empty copy is `Gathering your records…`. `Clear filters` clears query, genre, mood, decade and smart filter. It does not reset sort, view or library section.

Expanding an artist card does not start playback. Choosing an album tile or an expanded album row closes the sheet and calls `load`, which is play now. There is no inspect action and no queue-after-this-album action in the library. Two albums with the same title stay separate rows because each keeps its album id. The grid shows year and the first genre. An expanded artist row shows release date or year.

The library list is a virtualized `FlatList`. Closing the sheet restores query, filters and view. Expansion and scroll still reset, so there is no observed return to the prior item. Invented cursor pages for equal titles are in [cursor page fixtures](cursor-pages.md). Production paging is [library pages](library-pages.md).

## Same filtered query

Synthetic input: query `amber`, genre `Night jazz`, two loaded pressings named `Amber Ledger` by `Copper Ensemble`.

| View | Proposed walk | Observed now |
| --- | --- | --- |
| Grouped artist | The same filtered query keeps `Copper Ensemble` and both `Amber Ledger` rows inside the expanded card. | Artist cards use the same `shown` albums as the grid. |
| Album grid / list | Switching to All albums keeps query `amber` and genre `Night jazz`. Both pressings stay visible. | All albums uses the same filters. |
| Optional genre map | The map uses the same filtered query. Genre chips and the equivalent list show the same two pressings. | Expo has no map. The browser atlas does not share the Expo artist-card journey. |

Incomplete library loads stay labelled with loaded count, total count and `loading library…`. Results from a partial catalog are not described as the whole library.

## Inspect, play and queue

| Action | Proposed result | Observed now |
| --- | --- | --- |
| Inspect | Opens edition clues for the chosen album id. Playback does not start. | No inspect action. Choosing a row plays. |
| Play now | Explicit Play loads that album id. | Choosing a tile or expanded row loads that album. |
| Queue after this album | Explicit queue keeps the current record playing. | Library choice replaces the queue. After album exists only in recommendations. |

## Edition comparison

Synthetic input: two identical names, `Amber Ledger`, 2003, by `Copper Ensemble`. Distinguishing clues are album id, release date, format and track count.

Expected edition comparison: both rows stay visible. The listener can inspect either pressing. Do not silently choose a different pressing. Play now uses only the album id that was chosen.

Observed now: both rows can appear, with year or release date as the visible clue. Choosing one row plays that id. There is no comparison view.

## Empty, partial, clear, removed and Back

| Case | Synthetic input | Proposed result | Observed now |
| --- | --- | --- | --- |
| Zero results / empty results | Query `zzzz-no-match` | Keep the query. Show empty results and Clear filters. Do not invent a record. | After loading finishes, empty copy asks to clear one filter. While the catalog is still loading, empty copy is `Gathering your records…`. |
| Partial results | Catalog still loading, query `amber` | Show the matches already loaded and label the incomplete library. | Status shows loaded/total and `loading library…`. An empty filtered list still loading says `Gathering your records…`. |
| Clear filters | Clear filters after the empty query | Query and filters reset. Sort and view stay unless the listener changes them. | Clear filters resets query and the named filters, not sort or view. |
| Removed album | `Amber Ledger` press B disappears after a refresh | Keep the query. Remove only that row. If it was the prior item, restore the nearest remaining pressing or the artist card. | Refresh keeps the query, names the missing row and keeps playback on the original id. Invented cases are in [missing album fixtures](missing-album.md). Production recovery is in [library refresh](library-refresh.md). |
| Back | Back from inspect | Return to the prior item in the same view, query and filters. | Close restores query and filters. Expansion and scroll still reset, and the prior item is not focused. |

## Focus and map actions

Proposed: after a virtualized row is recycled, focus restoration uses the stable album id or artist key, not the recycled row index. If that key is gone, focus moves to the nearest remaining result and the gap stays visible.

Proposed non-drag map actions: genre chips, an equivalent list, zoom in, zoom out, Reset view, and keyboard arrows. Drag or pinch may exist, but they are not the only path.

Observed now: Expo has no map. Closing the library does not restore focus. The browser atlas has genre chips, zoom buttons and arrow-key camera control, plus drag to orbit.

## Limits

This journey does not implement search, pagination, artist grouping changes or the map. Compact layout, physical remote, recycled-row focus and map measurement remain unverified. Parent [#40](https://github.com/luandev/sleeve-app/issues/40) stays open. Handoff is to [#16](https://github.com/luandev/sleeve-app/issues/16) and [#28](https://github.com/luandev/sleeve-app/issues/28).

The local check is `node --test tests/library-search-journey.test.mjs`. A full checkout reads this document plus `Library.tsx`, `useCatalog.ts` and `ArtistCard.tsx`. The browser-image verify stage omits `docs/` and listener TSX, so that reduced tree skips those source checks.
