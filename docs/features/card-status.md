# Card availability and fetching status

Per-card availability and live fetching status for [#74](https://github.com/luandev/sleeve-app/issues/74). Invented visible and spoken copy stays in [card status fixtures](card-status-fixtures.md) from [#92](https://github.com/luandev/sleeve-app/issues/92). Job ownership stays in the [research contract](research-contract.md) from [#125](https://github.com/luandev/sleeve-app/issues/125). Versioned evidence stays in the [evidence store](evidence-store.md) from [#72](https://github.com/luandev/sleeve-app/issues/72). Identity matching stays in [edition identity](edition-identity.md) from [#8](https://github.com/luandev/sleeve-app/issues/8). Identity correction stays in [edition correction](edition-correction.md) from [#126](https://github.com/luandev/sleeve-app/issues/126). This slice adds a fixed read-only status projection. It does not add job controls, arbitrary URLs, or a public write route.

A partial refresh during A to B to A keeps current permitted data visible. Availability stays separate from job activity and freshness. A late reply is discarded even for the same album id. Status updates do not restart media or steal focus.

```mermaid
flowchart TD
  A["A partial refresh during A to B to A"] --> B{"Does the latest revision still match the selected subject?"}
  B -->|Yes| C["Represent availability separately from job activity and freshness"]
  B -->|No| D["Discard late replies even for the same album id and avoid announcing false completion"]
```

```mermaid
flowchart TD
  N0["Album selected"] --> N1["Read cached snapshot"] --> N2["Show partial content"] --> N3["Refresh visible status"] --> N4["Ignore stale revision"]
  N2 -->|Missing or interrupted| F["Keep playback independent and expose a safe state"]
```

## Scope

The projection lives in `context/card-status.mjs`, with an identical copy in `apps/listener/src/card-status.mjs` and a browser copy in `public/card-status.js`. `GET /api/card-status` is a fixed read-only route. It accepts a library album id and an optional track id. It returns revision, ETag, per-card availability, work, freshness, last successful check, safe failure code and next retry. Completed and eligible counts are included only when the eligible total is known. The snapshot joins the library album id from edition identity. An unconfirmed edition withholds timed lyrics and edition credits. Stored evidence for that album id can fill a card without changing the library album id.

Album itself stays local and outside the five eligible cards: Artwork, Info, Lyrics, Files and Summary. Restricted stays distinct from missing. Unknown totals use text only. A denominator is shown only when the eligible total is known.

Visible polling uses ETag and the delays 3, 10 then 30 seconds. Polling stops on a terminal state, background, disposal and selection change. Out-of-order responses are discarded by album, track and generation.

## Implemented behavior

The listener and the browser reference show copy such as `3 of 5 ready · Checking credits` and keep downloaded facts while refreshing. A matching ETag returns 304. The client sends If-None-Match and keeps the current line on 304. Offline keeps the last permitted content. A wrong schema version is refused. Disabled providers stay distinct from missing cards. Zero eligible jobs stay idle. Partial success keeps the ready count. A late A reply after A to B to A is ignored.

Announcements happen once per distinct visible line. Status updates do not call play, pause, seek or focus.

## Verification

Run `node --test tests/card-status.test.mjs tests/card-status-fixtures.test.mjs tests/server.test.mjs`. The checks cover 304, offline, wrong version, disabled providers, zero eligible jobs, partial success and late responses after A to B to A. A full checkout reads this document and the listener sources. The browser-image verify stage omits `docs/` and listener TSX, so that reduced tree skips those source checks.

## Limits

These checks do not prove a live provider lookup, a measured screen-reader announcement, or a physical-device review. Parent acceptance stays with [#69](https://github.com/luandev/sleeve-app/issues/69), [#75](https://github.com/luandev/sleeve-app/issues/75) and [#78](https://github.com/luandev/sleeve-app/issues/78).
