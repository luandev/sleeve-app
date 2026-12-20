# Library pages

Bounded library paging for [#55](https://github.com/luandev/sleeve-app/issues/55). Invented equal-title cursors from [#128](https://github.com/luandev/sleeve-app/issues/128) stay in [cursor page fixtures](cursor-pages.md). Search and selection stay in [library search journey](library-search-journey.md). Invented tiny-library recommendation traces stay in [finite trail fixtures](finite-trails.md). Parent [#19](https://github.com/luandev/sleeve-app/issues/19) stays open.

The listener asks for one bounded page. The server returns that page with a stable artist, title and id order, a filtered total and a cursor. A later page continues from that cursor. A stale or invalid cursor requires an explicit restart. A cancelled query returns no page. The first usable page arrives before the rest of the library is transferred.

```mermaid
flowchart TD
  A["Search or browse the library"] --> B["Request one bounded page"]
  B --> C{"Is the cursor valid for the current query?"}
  C -->|Yes| D["Return stable page, filtered total and next cursor"]
  C -->|No| E["Invalidate the stale cursor and require restart"]
  B -->|Cancelled| F["Return no page"]
  D --> G["Show the first usable page"]
  G --> H["Load more only on demand"]
  G --> I["Trail suggestions use unfiltered loaded pages"]
  E --> A
```

## Scope

This slice adds server-backed search and pagination on the existing read-only `/api/albums` route. It does not add a generic proxy. Page size stays at most 36. Search query text stays at most 120 characters. Equal artist and title values sort by stable album id. The filtered total is the matching library count, not the loaded count. A partial count is the loaded albums over that total.

Genre, mood, decade and smart filters still apply to loaded albums. Missing year, genre, mood or artwork stays explicit: unknown year, empty tags and no invented values. Search and filter state stay in the listening room when the library sheet closes.

## Implemented behavior

`GET /api/albums` stays a fixed read-only route. It accepts `section`, optional `q`, `start`, `cursor` and `size`. Page size is clamped to 1–36. The server reads Plex in bounded windows, sorts by artist, title and stable id, and returns `items`, `total`, `partial`, `nextCursor` and `snapshot`. A cursor from another snapshot, an invalid cursor, or a changed filtered total returns HTTP 409 with no albums. Client close aborts the upstream library read.

The Expo library requests the first page for the current section and search text, then loads more on demand. A new query cancels the previous request. Loaded pages merge by album id. Trail suggestions keep the unfiltered loaded pages, so a library search does not hide other artists from the listening room. The browser reference still pages with `start` and load more. Search, genre, mood, decade and smart-filter state stay in the listening room. Empty copy remains `Gathering your records…` while a page is loading, and `No records match these filters. Try clearing one.` after loading finishes.

Unknown metadata stays explicit. A missing year still shows `Year unknown`. Missing genre, mood or artwork stays empty. Tempo filters still use only recorded BPM.

## Verification

Run `node --test tests/library-pages.test.mjs tests/server.test.mjs tests/catalog.test.mjs`. The checks cover repeated titles, a bounded first page, filtered totals, stale and invalid cursors, cancellation, and merge without duplicate ids. A full checkout reads this document and the listener sources. The browser-image verify stage omits `docs/` and listener TSX, so that reduced tree skips those source checks.

## Limits

Physical-device browsing is unverified. Artist grouping covers loaded library pages. Trail suggestions cover unfiltered loaded pages. Refresh recovery for a changed library is in [library refresh](library-refresh.md). Invented missing-row cases are in [missing album fixtures](missing-album.md).
