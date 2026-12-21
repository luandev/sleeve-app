# RecordStage and TrackRow

> **Navigation update.** The [listening room redesign](listening-room-redesign.md) and [#75](https://github.com/luandev/sleeve-app/issues/75) supersede earlier card rotation and carousel placement below. Retain the data, accessibility and stale-response cases. Album art browses records, information uses a manual stack and liner notes page horizontally.

Extraction record for [#82](https://github.com/luandev/sleeve-app/issues/82). The [#40](https://github.com/luandev/sleeve-app/issues/40) inventory and [#62](https://github.com/luandev/sleeve-app/issues/62) prototype define the states. The root player still owns playback. Carousel navigation stays with [#75](https://github.com/luandev/sleeve-app/issues/75). Reuse stays with [#14](https://github.com/luandev/sleeve-app/issues/14).

RecordStage shows the current record. TrackRow inspects one queue identity. Inspecting a row does not play it. Explicit Play dispatches that queue identity once. A stale row callback after a queue change is rejected. Duplicate media owners are rejected.

```mermaid
flowchart TD
  A["RecordStage and TrackRow move into shared components"] --> B{"Does the root still own playback?"}
  B -->|Yes| C["Compare props, event callbacks and render counts before and after extraction"]
  B -->|No| D["Reject duplicate media owners and stale row callbacks after a queue change"]
  E["Inspect a row"] --> F["Keep playback unchanged"]
  G["Explicit Play"] --> H["Dispatch the queue identity once"]
```

## Scope

`apps/listener/src/RecordStage.tsx` and `apps/listener/src/TrackRow.tsx` are presentational. They receive album identity, current track, inspected identity, queue index, selected state, duration and explicit callbacks. They do not import the player, create a queue or fetch tracks. `ListeningRoom.tsx` still calls `p.select` after an explicit Play.

The shared identity helper is `apps/listener/src/record-stage.mjs`, with an identical `context/record-stage.mjs` copy for the reduced verify tree. Queue identity is `queueIndex:trackId:disc`. Two discs may share a song title and still stay distinct.

## Before and after

Before extraction, ListeningRoom rendered the cover, titles and track rows inline. A row press called `p.select(queueIndex)` and started playback.

After extraction, RecordStage and TrackRow receive props. Inspect updates the inspected identity only. Play is a separate named action. The player generation stays with the root. Duplicate titles stay distinct because Play and Inspect labels include the disc. A queue change drops a stale inspect by comparing the queue stamp. Render counts were not instrumented in a mounted listener; the helper snapshot records inspect without Play and one explicit playback request.

## Limits

This extraction does not add the six-card carousel, pin storage or gallery. Compact Volume, physical remote, large-text measurement and native focus checks remain unverified. Browser journeys still use the existing Play control on the transport.

The local check is `node --test tests/record-stage.test.mjs`. A full checkout reads this document and the listener sources. The browser-image verify stage omits `docs/` and listener TSX, so that reduced tree skips those source checks. The identity rows still run.
