# Cursor page fixtures

Proposed synthetic cursor pages for [#128](https://github.com/luandev/sleeve-app/issues/128). These fixtures give [#55](https://github.com/luandev/sleeve-app/issues/55) invented paging examples after the [#86](https://github.com/luandev/sleeve-app/issues/86) search journey. They are not a production catalog, a live library query, or a device measurement. Search and selection stay in [library search journey](library-search-journey.md).

Five albums share the title `Amber Ledger`. The table sorts by the selected key plus stable id and recovers all five exactly once across three pages of two. Insert one row between requests and expire the cursor. An expired or invalid cursor requires an explicit restart. A stable snapshot keeps the original five with no silent loss. A cancelled query returns no page.

```mermaid
flowchart TD
  A["Five albums with equal titles, two per page"] --> B{"Cursor belongs to current snapshot?"}
  B -->|Yes| C["Return stable page"]
  B -->|No| D["Require explicit restart"]
```

## Scope

The fixture file is `tests/fixtures/cursor-pages.json`. The check is `node --test tests/cursor-pages.test.mjs`. A small local pager in the test reads invented rows. Snapshots stay in memory. The check hashes the invented inputs before and after each replay and requires those hashes to stay unchanged. Production paging is [library pages](library-pages.md).

The five ids are `album-amber-a` through `album-amber-e`. Equal titles sort by stable id. Page one returns `album-amber-a` and `album-amber-b`. Page two returns `album-amber-c` and `album-amber-d`. Page three returns `album-amber-e`. The recovered set is those five ids, each once.

An insert of `album-amber-aa` after page one expires the live cursor. The next request with that cursor requires an explicit restart and returns no silent partial page. A stable snapshot taken before the insert still returns the original remaining rows. An invalid cursor requires restart. A cancelled query returns no albums.

## Limits

These fixtures do not prove a live library query, pagination against Plex, or physical-device browsing. Parent acceptance stays with #55.

The local check is `node --test tests/cursor-pages.test.mjs`. A full checkout reads this document. The browser-image verify stage omits `docs/`, so that reduced tree skips the owning-document check. The fixture rows still run.
