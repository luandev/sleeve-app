# RecordStage and TrackRow

> **Navigation update.** The [listening room redesign](listening-room-redesign.md) and [#75](https://github.com/luandev/sleeve-app/issues/75) supersede earlier card rotation and carousel placement below. Retain the data, accessibility and stale-response cases. Album art browses records, information uses a manual stack and liner notes page horizontally.

Extraction record for [#82](https://github.com/luandev/sleeve-app/issues/82). The [#40](https://github.com/luandev/sleeve-app/issues/40) inventory and [#62](https://github.com/luandev/sleeve-app/issues/62) prototype define the states. The root player still owns playback. Carousel navigation stays with [#75](https://github.com/luandev/sleeve-app/issues/75). Reuse stays with [#14](https://github.com/luandev/sleeve-app/issues/14).

## Stable columns (#203)

```mermaid
flowchart TD
  Row[Track identity and available width] --> Columns[Reserve number, duration and play target]
  Columns --> Title[Give remaining width to a two-line title]
  Title --> Inspect[Inspect updates detail only]
  Columns --> Play[Explicit named Play selects queue identity]
  Row -->|Playing| Status[Show amber lamp and Playing text]
  Art[Missing cover] --> Placeholder[Keep a labelled cover-shaped placeholder]
```

TrackRow reserves the number, tabular duration and 48-pixel Play target while its title uses the remaining space and truncates after two lines. The accessible Inspect and Play names retain the full title and disc. Playing uses an amber dot alongside a text label; inspection and explicit Play remain separate. RecordStage preserves the cover footprint with a labelled placeholder when artwork is missing. These changes do not replace the compact transport or alter queue ownership.

The synthetic browser check `node e2e/track-row.mjs` exercises the exported Expo web build at 320 and 1311 pixels. It checks row geometry, the duration, the Play target, missing artwork, a long title, silent inspection and explicit track selection. At 320 pixels the surrounding existing header and transport extend beyond the viewport; this row-focused change does not fix that separate layout. Physical Android, screen-reader output and enlarged system text remain unverified.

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
