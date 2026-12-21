# Listening return paths

Flow map for [#84](https://github.com/luandev/sleeve-app/issues/84). This records the first record, listening room and return paths across screen sizes for [#40](https://github.com/luandev/sleeve-app/issues/40). It follows the closed decisions in [#38](https://github.com/luandev/sleeve-app/issues/38) and [#39](https://github.com/luandev/sleeve-app/issues/39). The inventory inputs are `apps/listener/src/ListeningRoom.tsx` and `apps/listener/src/Transport.tsx`. Navigation and production components stay unchanged.

Observed notes come from that source on `main` at `9fa2633`. Proposed notes are the return-path contract for later prototype work. No browser journey, native compilation or physical-device measurement is claimed here.

```mermaid
flowchart LR
  A[Empty room] --> B[Open library]
  B --> C[Choose album]
  C --> D[Listen and inspect]
  D --> E[Return to previous place]
  C -->|Unavailable| F[Preserve access and listener intent]
  D -->|Leave immersive| D
  E -->|Opener missing| G[Fall back to Library]
```

## What stays mounted

The listening room, atmosphere and transport stay mounted. The room `ScrollView` stays mounted in immersive mode. Library mounts only while the library sheet is open and unmounts on Close. Query, genre, mood, decade, sort, smart filter and view stay in the listening room, so Close restores those filters. The closed modal branch renders Settings. Player state lives in the root player provider, so leaving a sheet does not by itself stop playback.

Focus and navigation do not start playback. Focusing or expanding an artist card does not start playback. Choosing an album, pressing a track row, or pressing Play does start playback. That choice is explicit. Invented connection and first-Play traces are in [first intentional Play fixtures](first-play.md). Invented paused-offset and missing-queue traces are in [resume case fixtures](resume-cases.md).

## States

| State | Observed now | Play / Back |
| --- | --- | --- |
| First use, no selection | Empty room copy, primary `Explore your albums`, track list asks for a record. Transport shows `Choose a record`. Previous, Play and Next stay disabled. | Open library from the header or the primary action. Play stays unavailable until a record is chosen. |
| Connection pending | Library header shows `loading library…`. Empty list shows `Gathering your records…`. | Stay in the sheet. Close returns to the empty or current room. |
| Empty library | No sections sets `No music library found.` Filters with no matches show `No records match these filters. Try clearing one.` | Clear filters or Close. Do not invent a record. |
| Failed connection | Catalog or player error is shown as an alert. The room and transport stay reachable. | Close the sheet. The catalog request belongs to the room, so reopening the library does not by itself retry. Play stays disabled if no record loaded. |
| Active playback | Record, track list, next choice after ten seconds, and transport Pause. Volume is inline at width 850 and above. | Pause, seek, previous and next stay on the transport. Library can open while music continues. Compact and wide volume paths are in [volume and recovery wireframes](volume-recovery-wireframes.md). |
| Returning with a prior session | Preferences and listening history restore from local storage. The player queue starts empty. | The room opens with no selection. History can inform library filters. The previous record is not resumed automatically. |

## Phone path

Compact layout is a single column. Header actions wrap. The library label is `Library` below width 600 and `Browse records` otherwise. Track list and next choice stack until width 650. Transport stacks until width 850 and keeps Play reachable.

1. Empty room, no selection.
2. Open library. Mark connection pending, empty library or failed connection if those states appear.
3. Focus or expand an artist card. Focus and navigation do not start playback.
4. Choose an album. The sheet closes and the record loads. Observed load starts playback.
5. Inspect Album, then the track list and next choice by scrolling.
6. Use persistent transport for Play, Pause and seek.
7. Back from the library uses Close or the platform back request. Observed close does not restore focus to the opener.

Annotated compact frame:

```text
[sleeve / listening room]  Library  Immersive  Settings
Album cover, title, artist, current track
On this record
Follow the thread
error, if any
Previous   Play/Pause   Next
elapsed -------- seek -------- duration
```

## Wide path

At width 1000 and above, the record sits beside the detail column. At width 650 and above, the track list and next choice sit in a row. Transport stays at the bottom. The same Play and Back rules apply.

Annotated wide frame:

```text
[sleeve / listening room]           Browse records  Immersive  Settings
Album                         On this record     Follow the thread
Previous   Play/Pause   Next   Volume
elapsed -------- seek -------- duration
```

## Immersive return

The implemented [immersive chrome wrapper](immersive-chrome.md) keeps the record, inspected card, scroll and transport mounted while hiding controls. Tap, Escape, Back or the nonvisual Exit immersive mode action returns to the invoking control; a removed opener uses the room heading. Observed synthetic browser results and native platform limits are recorded in that owning document.

## Keyboard and remote

Keyboard and remote use the same named actions: Library or Browse records, Explore your albums, artist expand, album choice, track row, Previous, Play or Pause, Next, seek, Immersive or Exit immersive mode, Settings, Close.

Remote sequence for the first record: focus Library, open the sheet, move to an artist card, expand without playing, choose an album, land in the room, then Play or Pause on the transport. Back closes the sheet first. Hover can expand an artist card on web, but tap or pin is the equivalent action.

## Large text and landscape

Large text uses the platform font scale. Labels wrap in the header and transport. Compact landscape still follows width breakpoints, so a wide phone may pick up the 650, 850 or 1000 layouts. There is no separate landscape tree. Proposed rule: keep Play, Pause and the current track name visible, and scroll secondary metadata.

## Restored focus and missing row

Observed: closing the library restores search, filters and view from the listening room. Expanded artist and list offset still reset. Focus is not restored to the opener. If the originating row is gone, there is no missing-row fallback.

Proposed restored focus: Close returns to the control that opened the sheet, either `Library` / `Browse records` or `Explore your albums`. If that opener is gone, the fallback is the header Library action. Invented nested Back examples are in [focus return fixtures](focus-return.md). If a library row disappears, that missing row restores the nearest stable artist or album key and keeps a visible fallback on the list, not a silent jump to Play.

## Limits

This map does not change navigation, restore code or production components. Native Action has no dedicated focus ring. If `autoTrail` is on, the room can append a later record while playback is already running; that is separate from focus or navigation. Physical remote, large-text and landscape checks remain unverified. Parent [#40](https://github.com/luandev/sleeve-app/issues/40) stays open. Handoff is to [#62](https://github.com/luandev/sleeve-app/issues/62) and [#82](https://github.com/luandev/sleeve-app/issues/82).

The local check is `node --test tests/listening-return-paths.test.mjs`. A full checkout reads this document plus `ListeningRoom.tsx` and `Transport.tsx`. The browser-image verify stage omits `docs/` and listener TSX, so that reduced tree skips those source checks.
