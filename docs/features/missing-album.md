# Missing album fixtures

Proposed synthetic refresh cases for [#129](https://github.com/luandev/sleeve-app/issues/129). These fixtures give [#56](https://github.com/luandev/sleeve-app/issues/56) invented missing-row examples after the [#86](https://github.com/luandev/sleeve-app/issues/86) search journey. They are not a production refresh, a live library query, or a device measurement. Search and selection stay in [library search journey](library-search-journey.md). Bounded paging stays in [library pages](library-pages.md).

A selected pressing disappears while its track is playing. The query stays. The removed row is named. Current playback intent stays on that album id. Focus falls back to the nearest remaining pressing or the artist card. An identically named pressing never substitutes silently. A reappearing id restores only its own state.

```mermaid
flowchart TD
  A["A selected pressing disappears while its track is playing"] --> B{"Original album still exists?"}
  B -->|Yes| C["Restore by id"]
  B -->|No| D["Show missing row and focus fallback"]
  D --> E["Keep query and playback intent"]
  D --> F["Refuse an identically named substitute"]
```

## Scope

The fixture file is `tests/fixtures/missing-album.json`. The check is `node --test tests/missing-album.test.mjs`. A small local reconciler in the test reads invented rows. The check hashes the invented inputs before and after each replay and requires those hashes to stay unchanged. Production refresh is in [library refresh](library-refresh.md).

The invented pressings share the title `Amber Ledger`. The selected id is `album-amber-b`. After that row disappears, the query `amber` remains, the missing row is `album-amber-b`, playback intent stays on `album-amber-b`, and focus falls back to `album-amber-a`. `album-amber-c` has the same title and does not become the selection. When `album-amber-b` returns, only that id restores its saved expanded state. When only `album-amber-c` returns, the missing row stays missing and focus may fall back to that remaining pressing without selecting it.

## Limits

These fixtures do not prove a live library refresh, Plex deletion, or physical-device browsing. Parent acceptance stays with #56.

The local check is `node --test tests/missing-album.test.mjs`. A full checkout reads this document. The browser-image verify stage omits `docs/`, so that reduced tree skips the owning-document check. The fixture rows still run.
