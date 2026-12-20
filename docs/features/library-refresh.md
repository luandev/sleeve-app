# Library refresh

Refresh recovery for a changed library in [#56](https://github.com/luandev/sleeve-app/issues/56). Bounded paging from [#55](https://github.com/luandev/sleeve-app/issues/55) stays in [library pages](library-pages.md). Invented missing-row cases from [#129](https://github.com/luandev/sleeve-app/issues/129) stay in [missing album fixtures](missing-album.md). Search and selection stay in [library search journey](library-search-journey.md). Parent [#19](https://github.com/luandev/sleeve-app/issues/19) stays open.

A deliberate refresh starts a new generation and rescans the loaded window. Added, removed and replaced albums reconcile by stable id. A deletion and an addition at the same timestamp still invalidate a stale cursor. Currently playing media stays independent of the visual refresh. A late page from an older generation is rejected. The query stays, and a missing row names an accessible fallback without switching editions.

```mermaid
flowchart TD
  A["Deliberate refresh during search"] --> B["Start a new refresh generation and invalidate the loaded snapshot"]
  B --> C{"Can the current result be reconciled by stable id?"}
  C -->|Yes| D["Rescan the loaded window, keep stable selections and drop stale rows"]
  C -->|No| E["Show the missing row and name a focus fallback"]
  D --> F["Keep currently playing media independent of visual refresh"]
  E --> F
  B --> G["Reject a late page from an older generation"]
  G --> H["Preserve the query"]
  E --> H
```

## Scope

This slice adds a deliberate library refresh, a refresh generation, and a bounded rescan of the already loaded window. It does not add a generic proxy. `GET /api/albums` stays read-only and accepts `refresh=1` to invalidate snapshots for the current section and query.

The refresh strategy is a bounded rescan, not a timestamp delta. A same-second deletion and addition can leave the filtered total unchanged, so the server re-reads the loaded Plex window and compares stable ids. A changed window requires restart. Load more still merges by album id and does not keep a removed row.

Replacement updates the same album id. An identically named pressing never substitutes for a missing id. Stale artwork stays explicit: a missing thumb uses the existing placeholder. If the library is unavailable, the previous rows stay visible, the error is named, and playback continues.

## Implemented behavior

`GET /api/albums` accepts `refresh=1`. Refresh increments the generation, drops snapshots for that section and query, and returns a new first page. A cursor continues only after a bounded rescan of the loaded window. A changed id, title, artist, year, thumb or total returns HTTP 409 with no albums.

The Expo library and the browser reference both offer Refresh library. Refresh keeps the current query. Pages from an older generation are ignored. Load more still merges by album id. If the playing album is absent from the loaded pages, the listener checks that album id. A missing album names the removed row and a focus fallback. Playback stays on the original id. An identically named pressing never substitutes.

If the library is unavailable, the previous rows stay visible and the error is named. Missing year, genre, mood or artwork stays explicit.

## Verification

Run `node --test tests/library-refresh.test.mjs tests/library-pages.test.mjs tests/server.test.mjs tests/missing-album.test.mjs`. The checks cover a same-timestamp deletion and addition, replacement, stale artwork, late pages, missing-row fixtures, query retention and library-unavailable recovery. A full checkout reads this document and the listener sources. The browser-image verify stage omits `docs/` and listener TSX, so that reduced tree skips those source checks.

## Limits

Physical-device browsing is unverified. Parent acceptance stays with #19.
