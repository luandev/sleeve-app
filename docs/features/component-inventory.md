# Component and state inventory

Inventory for [#40](https://github.com/luandev/sleeve-app/issues/40). This consolidates the merged journey maps for library, cards and controls into one component and state inventory. Inputs are [listening return paths](listening-return-paths.md), [album card states](album-card-states.md), [library search journey](library-search-journey.md), [volume and recovery wireframes](volume-recovery-wireframes.md) and [first intentional Play fixtures](first-play.md). The machine-readable rows are `tests/fixtures/component-inventory.json`. Production listening stays unchanged. Prototype assembly stays with [#62](https://github.com/luandev/sleeve-app/issues/62). Validation stays with [#41](https://github.com/luandev/sleeve-app/issues/41).

This is a source review of `main` at `6e2a5b9`. No browser journey, native compilation, listener test or physical-device measurement is claimed here.

```mermaid
flowchart TD
  A["Merged journey maps for library, cards and controls"] --> B{"Does each transition have one owner and a recovery?"}
  B -->|Yes| C["Consolidate the maps into one inventory with event, owner, state, focus, accessible label, playback side effect and failure exit"]
  B -->|No| D["Resolve inconsistent control names and ambiguous Back behavior before prototype handoff"]
```

## Resolved control names

Observed labels stay recorded. The inventory uses one canonical accessible label per control.

| Observed now | Canonical accessible label | Rule |
| --- | --- | --- |
| Header `Library` below width 600, `Browse records` otherwise | Browse records | Compact may keep the short visible label `Library`. The accessible label stays Browse records. |
| Empty-room primary `Explore your albums` | Browse records | One unmistakable primary action. The header Browse records entry stays reachable after a record is chosen. |
| Transport empty copy `Choose a record` | Choose a record | Status copy, not a second library opener. |
| Transport `‹ Previous` and `Next ›` | Previous song and Next song | Card and gallery use Previous card, Next card, Previous image and Next image. |
| `Open sleeve` / `Close sleeve` | Open album details / Close album details | Observed sleeve labels remain until the six-card region lands. |
| Recommendation `After album` | Queue after this album | Explicit queue. It does not replace the current record. |
| Recommendation `Play now` | Play now | Explicit play of that album id. |

## Back behavior

Back, Close, Escape and the platform back request close only the top layer.

| Top layer | Back result | Focus destination | Playback side effect |
| --- | --- | --- | --- |
| Library sheet | Close the sheet. Query, filters, sort and view stay. | The opener, Browse records or the empty-room Browse records action. If that opener is gone, the header Browse records action. | None. |
| Settings sheet | Close Settings. | The Settings opener. | None. Pause stays pause. |
| Enlarged gallery | Close gallery. Stay on Artwork. | The thumbnail or Open image control that opened the gallery. | None. |
| Immersive | Show playlist. | Show playlist. | None. Same record and transport. |
| Inspect edition | Return to the prior item in the same view, query and filters. | The prior album id or artist key. If that key is gone, the nearest remaining result, with the gap visible. | None. |
| Nested album controls | Close the nested control first. | The control that opened it. | None. |

A missing library row restores the nearest stable artist or album key. It does not jump to Play.

## First connection

A fresh profile starts with delayed discovery and no selected album. Loading, connected, empty, denied, offline and retry each keep one primary action, one focus target and a play count of zero. Retry twice and deliver the first reply last. The stale result is rejected. Playback stays in silence until an explicit selection. Named traces stay in [first intentional Play fixtures](first-play.md).

| State | Owner | Primary action | Focus | Playback side effect | Failure exit |
| --- | --- | --- | --- | --- | --- |
| loading | Connection status | Close | library-loading | none | Close returns to the empty room |
| connected | Connection status | Browse records | explore-albums | none until explicit selection | Stay silent |
| empty | Library | Clear filters | clear-filters | none | Keep the query and offer Clear filters |
| denied | Connection status | Close | connection-denied | none | Close. Do not invent a record |
| offline | Connection status | Retry | connection-offline | none | Retry stays available and silent |
| retry | Connection status | Retry | retry | none | A late first reply cannot replace the catalog |

## Journey inventory

Every primary journey maps to an owner, transitions, keyboard alternative, empty state and recovery.

| Journey | Owner | Transitions | Keyboard alternative | Empty state | Recovery |
| --- | --- | --- | --- | --- | --- |
| First connection | Connection status | loading, connected, empty, denied, offline, retry, then explicit selection | Retry, Close, Clear filters, Browse records | No selected album. Play stays unavailable. | Retry or Close. Silence until explicit Play. |
| Album listening | RecordStage and Album | Load a record, inspect Album, keep transport reachable | Browse records, Play or Pause, seek | Choose a record. Previous, Play and Next stay disabled. | Keep the room and transport. Missing art uses a quiet fallback. |
| Track changes | Transport and TrackRow | Previous song, Next song, track row, seek | Previous song, Play or Pause, Next song, seek | No queue. Transport shows Choose a record. | Hold position. Never auto-retry after explicit pause. |
| After-album selection | Suggestions | After ten seconds, offer Queue after this album or Play now | Named Queue after this album and Play now | Fewer than three eligible results are valid. | Keep a stable region. Preserve the explicit next choice. No forced navigation. |
| Library exploration | Library, ArtistCard, AlbumGrid, FilterBar | Search, filter, expand artist, inspect, Play now | Search your music, artist expand, album choice, Clear filters | No records match these filters. Try clearing one. Gathering your records while loading. | Clear filters or Retry. Partial loads stay labelled loaded/total. |
| Facts and cards | Album, Artwork, Info, Lyrics, Files, Summary | Open card, pin, inspect, gallery zoom | Previous card, Next card, Choose card, Pin, Close gallery | Unavailable destination keeps its heading and explains the gap. | Discard a late response after album change. Restricted assets keep a permitted source. |
| Studio | Settings Studio | Open Settings, edit analysis mapping, save or reset | Settings, named Studio controls, Close | Unsupported capability stays labelled unsupported. | Close returns to the same record. Studio routes are not output devices. |
| Quick level and recovery | Transport and Settings Listening | Reach Volume, change while buffering, Retry then Pause | Volume, Mute when supported, Play, Pause | Compact observed path has no inline Volume. | Pause wins over a late retry. Keep listener intent. |

## Component contracts

Reuse follows behavior, not visual resemblance. Loading, empty, error, selected and disabled stay distinct.

| Component | Job | Reads / emits | States | Playback side effect |
| --- | --- | --- | --- | --- |
| RecordStage | Show the current record | Current album, current track, card type / inspect or pin | loading, empty, error, selected | Opening a card does not play, pause or seek. |
| Album | First card and overview | Cover, album, artist, year, current song | loading, empty, error, selected | None. |
| Transport | Own playback | Player generation, position / Play, Pause, seek, Previous song, Next song | loading, buffering, paused, interrupted, unsupported, failed, disabled | Explicit Play, Pause, seek or song change only. |
| TrackRow | Choose a song on the current record | Queue identity / inspect or explicit Play | selected, disabled | Inspecting a row does not play it. Explicit Play uses the queue identity. |
| ArtistCard | Group albums by artist | Artist key, expansion / expand or collapse | empty, selected | Expand does not start playback. |
| AlbumGrid | Show filtered albums | Album id, year, genre / inspect or Play now | loading, empty, error | Inspect does not play. Play now uses the chosen album id. |
| FilterBar | Keep one query across views | Query, genre, mood, decade, sort, smart filter, view | empty, selected | None. |
| GenreMap | Optional later map of the same query | Genre chips, equivalent list / zoom, reset | empty, unavailable | None. Expo has no map yet. |
| Connection status | First connection and retry | Connection state / Close, Retry, Browse records | loading, empty, error | Silence until explicit selection. |
| Suggestions | After-album choice | Candidate and explanation / Queue after this album or Play now | empty, selected | Queue after this album keeps the current record. Play now replaces it only after that explicit action. |
| Listening controls | Application gain and precise values | Preferences volume / Volume, Mute, reset | unsupported, disabled | Volume does not start playback. |
| Studio | Fluid analysis mapping | Studio routes / save, reset | selected, disabled | Studio changes do not change the song. |
| ContextSheet | Optional detail overlay | Source or credit detail / dismiss | error, selected | Dismiss does not change playback. The six-card region remains the default. |

Observed now: choosing a library tile or expanded album row closes the sheet and loads that album, which starts playback. There is no inspect action. Proposed: Inspect opens edition clues without playing. Play now stays explicit.

## Composition maps

Phone, tablet, desktop and TV share the same named actions. Input equivalence covers touch, mouse, keyboard and remote.

| Context | Always reachable | Secondary access | Failure or return path |
| --- | --- | --- | --- |
| Phone | Current record, one card, card picker, bottom transport. Proposed compact Volume sits beside transport when application gain is supported. | Track list and next record by scroll or named action. | Back closes zoom, then detail, then sheet. Preserve card and scroll. |
| Tablet | Record and cards beside the track list when width allows, with persistent transport. | Search and filters stay visible while browsing. | Escape closes only the top layer. Restore the invoker or closest stable alternative. |
| Desktop | Same wide composition as tablet, with inline Volume at width 850 and above. | Recommendations in remaining space. | Escape closes only the top layer. |
| TV | Large focus indicator, named card arrows, predictable player row. | Explicit activation for seek. List or grid alternative to the map. | Back exits adjustment before leaving the panel. No wrap from Volume into a destructive action. |

Large text wraps labels and keeps Play, Pause and the current track name visible.

## State and input matrix

| Surface | Keyboard and remote | Touch and pointer | Failure |
| --- | --- | --- | --- |
| Browse records | Named header action and empty-room primary | Same named action | Close restores the opener. |
| Artist expand | Activate the artist card | Tap or pin. Hover may expand on web. | Expand does not play. |
| Album choice | Choose the album id | Tap the tile or expanded row | Two identical titles stay separate ids. |
| Transport | Previous song, Play or Pause, Next song, seek | Same named controls | Failed Play offers Play as retry. Pause cancels a late retry. |
| Cards | Previous card, Next card, Choose card, Pin | Named buttons. No nested swipe trap. | Unavailable card keeps its heading. |
| Gallery | Escape or Close gallery | Swipe only inside the enlarged gallery | Back returns to the opener. |
| Volume | Named Volume, arrows step `0.01` | Slider or later compact control | Unsupported gain stays labelled unavailable. |
| Studio | Named Studio controls | Same named controls | Unsupported mapping stays labelled. Close restores Settings. |

## Limits

This inventory does not implement the production carousel, compact Volume or GenreMap. RecordStage and TrackRow extraction is the [record stage](record-stage.md). The resettable walkthrough double is the [listening prototype](listening-prototype.md). Observed library choice still starts playback. Compact Volume is still reached through Settings. Focus is not restored on Close. Physical remote, large-text, TV and native focus checks remain unverified. Parent acceptance for the integrated prototype stays with #62 and #41.

The local check is `node --test tests/component-inventory.test.mjs`. A full checkout reads this document, the fixture and the listener sources named above. The browser-image verify stage omits `docs/` and listener TSX, so that reduced tree skips those source checks. The fixture rows still run.
