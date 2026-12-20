# Edition correction

Listener correction and undo for [#126](https://github.com/luandev/sleeve-app/issues/126). Matching rules from [#8](https://github.com/luandev/sleeve-app/issues/8) stay in [edition identity](edition-identity.md). Versioned evidence from [#72](https://github.com/luandev/sleeve-app/issues/72) stays in the [evidence store](evidence-store.md). This overlay is local. It does not mutate Plex, add a write route, or change the current queue.

A listener can inspect two pressings, choose one local edition, see attribution, and reset. The original library title, artist, year and album id stay as tagged. After a restart, and after a late old response, only the corrected edition is shown. Reset restores uncertainty when the remaining evidence is ambiguous. Offline recovery uses the saved overlay. Keyboard return goes back to Inspect editions.

```mermaid
flowchart TD
  A["Two pressings and an active local override"] --> B{"Local correction still active?"}
  B -->|Yes| C["Show selected edition"]
  B -->|No| D["Return to resolution evidence"]
  Inspect["Inspect pressings"] --> Choose["Choose one local edition"]
  Choose --> Persist["Persist local overlay with scope and version"]
  Persist --> C
  Reset["Reset"] --> D
  Late["Late old response"] --> E{"Revision older than the overlay?"}
  E -->|Yes| C
  E -->|No| B
  Restart["Restart"] --> B
  Offline["Offline recovery"] --> B
  Keyboard["Keyboard return"] --> Inspect
```

## Scope

The overlay lives in `apps/listener/src/edition-correction.mjs`, with an identical copy in `context/edition-correction.mjs` and a browser copy in `public/edition-correction.js`. Persistence uses a local snapshot. Expo stores that snapshot in AsyncStorage. The browser reference stores it in local storage. Existing read-only routes stay unchanged.

Local scope is the library album id. Each correction writes a new version. The snapshot keeps the original Plex metadata and the queue identities that were current when the overlay was bound. Choosing or resetting an edition does not rewrite those fields and does not change playback.

## Implemented behavior

Inspect lists the bound pressings. Choose accepts one candidate whose tracks agree, records visible attribution, and persists the overlay. A late response with an older revision is ignored. Reopening the saved snapshot after a restart shows only the corrected edition. Reset clears the local override. When the automatic evidence still cannot distinguish the pressings, the visible state returns to uncertainty. Keyboard return after inspect, choose or reset names Inspect editions.

If fewer than two pressings are bound, inspect still shows the library copy and the edition stays unconfirmed. The listener cannot invent a second pressing.

## Verification

Run `node --test tests/edition-correction.test.mjs`. The checks use an invented Amber Ledger album with two same-year pressings. They cover inspect, choose, reset, attribution, persistence, restart, a late old response, offline recovery, keyboard return, unchanged Plex metadata and an unchanged queue. A full checkout reads this document and the listener sources. The browser-image verify stage omits `docs/` and listener TSX, so that reduced tree skips those source checks.

## Limits

These checks do not prove a live provider lookup, a physical keyboard, or a physical-device review. Parent acceptance for later cards stays with [#10](https://github.com/luandev/sleeve-app/issues/10) and [#74](https://github.com/luandev/sleeve-app/issues/74).
