# Album card states

> **Navigation update.** The [listening room redesign](listening-room-redesign.md) and [#75](https://github.com/luandev/sleeve-app/issues/75) supersede earlier card rotation and carousel placement below. Retain the data, accessibility and stale-response cases. Album art browses records, information uses a manual stack and liner notes page horizontally.

State matrix for [#85](https://github.com/luandev/sleeve-app/issues/85). This specifies the album carousel, pinning, nested gallery and fetching states for [#40](https://github.com/luandev/sleeve-app/issues/40). Card names and content roles come from [#69](https://github.com/luandev/sleeve-app/issues/69) and [album cards](album-cards.md). The inventory inputs are `apps/listener/src/ListeningRoom.tsx`, `apps/listener/src/RecordNotes.tsx` and `apps/listener/src/Transport.tsx`. Navigation and production components stay unchanged.

Observed notes come from that source on `main` at `b294bfc`. Proposed notes are the later card contract for [#75](https://github.com/luandev/sleeve-app/issues/75), [#74](https://github.com/luandev/sleeve-app/issues/74) and [#11](https://github.com/luandev/sleeve-app/issues/11). Reduced-motion rules follow [#80](https://github.com/luandev/sleeve-app/issues/80). No browser journey, native compilation or physical-device measurement is claimed here.

```mermaid
flowchart LR
  A[Album overview] --> B[Browse card]
  B --> C[Inspect or pin]
  C --> D[New track refreshes subject]
  B -->|Unavailable| E[Preserve access and listener intent]
  C -->|Gallery zoom| G[Enlarged image]
  G -->|Keyboard-only gallery exit| C
  D -->|Late response after album change| F[Discard stale subject]
```

## Observed now

The listening room has no six-card carousel, named card picker, card pin, Lyrics destination or nested artwork gallery. After a record loads, the room shows the cover, album, artist, year, track count and current track. For a library record, `Open sleeve` expands local library notes and suggested album credits. `Close sleeve` collapses that panel. Local records skip `Open sleeve`. Transport `‹ Previous` and `Next ›` change the song. Pressing a track row plays that track. Choosing another album loads a new queue.

`RecordNotes` remounts when the album id changes. A late credit response for the previous album is ignored because the effect cleanup sets `active` to false. Player `load` also drops a stale album response when a newer generation starts. Sheet motion uses `animationType` `none` when reduced motion is on. The room starts with reduced motion assumed until the shared live policy resolves.

## Destinations and subjects

| Card | Follows | Proposed subject | Playback stays separate |
| --- | --- | --- | --- |
| Album | album and playing track | Cover, album, artist, year as tagged, current song and brief overview | Opening Album does not play, pause or seek. |
| Artwork | album | Release cover, back, inserts and booklet for the current album | Zooming art does not change the song. |
| Info | album or selected track | Album facts, or one inspected track's credits | Inspecting another track does not play it. |
| Lyrics | playing track | Current recording and nearby permitted lines | Manual reading does not seek. Seek stays on the transport. |
| Files | stream | Original file, delivered stream and known device output for the current track | File facts never claim bit-perfect output or start playback. Synthetic examples: [file facts fixtures](file-facts-fixtures.md). |
| Summary | album, playing track or artist at release | One attributed item tied to this album, song or artist | Summary rotation does not change the queue. |

Album opens first. A pin remembers the card type, not an old record. When the playing track or album changes, the pinned type stays and the subject refreshes.

## Previous means three named actions

Observed transport `‹ Previous` changes the song. Proposed card and gallery controls use distinct names:

| Control | Controlling gesture | Result | Focus destination |
| --- | --- | --- | --- |
| Previous song / Next song | Transport Previous or Next, or the equivalent remote key | Changes the playing track | Transport Play or Pause, with the new track name visible |
| Previous card / Next card | One-handed next, Previous card, or named picker | Changes the visible card | Heading of the card that just opened |
| Previous image / Next image | Gallery arrows, or swipe only inside the enlarged gallery | Changes the inspected image | The enlarged image, still inside the gallery |

A nested swipe trap is not allowed. Outer card changes use named buttons. Thumbnails use separate arrows. Swipe belongs to the enlarged gallery only.

## Step matrix

| Step | Controlling gesture | Focus destination | Proposed result |
| --- | --- | --- | --- |
| Open cards | Load or choose a record | Album heading | Album is the first card. Transport stays reachable. |
| One-handed next | Next card | Next card heading | The next of the six destinations opens. The song does not change. |
| Named picker | Choose card, then Album, Artwork, Info, Lyrics, Files or Summary | Chosen card heading | The named destination opens without rotation. |
| Pin | Pin | Pin control, card heading unchanged | The card type stays across tracks and albums. |
| Unpin | Unpin | Unpin control, same card heading | The current card stays put. Rotation does not restart by itself. |
| Pause rotation | Pause cards | Pause cards | Automatic card changes stop. Transport Pause remains a separate song action. |
| Explicit resume | Resume cards | Resume cards | Only this action restarts optional rotation. |
| Gallery zoom | Open image, then zoom | Enlarged image | The gallery overlay opens. Playback continues. |
| Keyboard-only gallery exit | Escape, Close gallery, or platform Back | The thumbnail or Open image control that opened the gallery | The gallery closes. Focus returns to the opener. The card stays Artwork. Nested examples: [focus return fixtures](focus-return.md). |
| New track | Song ends, Next song, or track row | Current card heading, with the new track named | The pinned or current card type refreshes its subject. |
| Album change | Choose another album | Album heading, or the pinned card heading with the new album named | Loading starts for the new subject. |
| Unavailable destination | Open a missing or restricted card | That card heading | Access stays. The heading remains. The gap is explained. Play is not started. |

## Pinned missing lyric

Synthetic input: album `Amber Ledger`, playing track `Night Signal`, pin Lyrics, no permitted lyric text.

Expected: the Lyrics heading stays visible. The card explains that no permitted lyric is available for `Night Signal`. Transport and the current track name stay reachable. The room does not jump to Play, Album or another song.

Observed now: there is no Lyrics card and no pin, so this state cannot occur. The proposed pinned unavailable destination retains its heading and explains the gap. Timed seek and follow examples are in [lyrics cue fixtures](lyrics-cues-fixtures.md).

## Late response after album change

Synthetic input: `Copper Window` Info is still loading. The listener chooses `Amber Ledger`. The late `Copper Window` Info response then arrives.

Expected: the late response is discarded. The visible subject is `Amber Ledger`. Playback stays on the `Amber Ledger` queue. Focus stays on the current card heading for `Amber Ledger`.

Observed now: `RecordNotes` ignores a late credit response after the album key changes, and player `load` drops a stale generation. There is no card subject to refresh.

Album switch during loading uses the same rule: the in-flight card request for the previous album cannot replace the new album's heading, facts or artwork.

## Fetching states

| State | Synthetic example | Visible result |
| --- | --- | --- |
| queued | Info for `Amber Ledger` is waiting behind other work | Heading stays Info. Copy says the credits check is queued. |
| partial | Info shows label and year, credits still missing | Known facts appear. Missing groups stay named as incomplete. |
| ready | Lyrics for `Night Signal` have permitted timed text | The Lyrics card shows the current line. Follow can start. |
| restricted | Artwork booklet rights are unresolved | Local cover or a source link remains. The heading stays Artwork. |
| stale | Summary last succeeded earlier and a refresh is pending | Last successful item stays, marked stale, with the last check named. |
| retrying | Lyrics lookup failed and a retry is scheduled | Heading stays Lyrics. Copy names the retry, not a silent empty card. |

These examples are invented. They are not provider results. Visible and spoken fetching copy is specified in [card status fixtures](card-status-fixtures.md).

## Reduced motion, keyboard and swipe

Reduced motion stops automatic card rotation and uses instant card changes. Named Previous card, Next card, picker, pin and gallery arrows remain. Music continues.

Keyboard-only gallery exit uses Escape or Close gallery and restores the opener. A remote Back does the same before leaving Artwork.

No nested swipe trap: a horizontal swipe on the card body does not change both the card and the image. Card change stays on named controls. Image swipe is reserved for the enlarged gallery.

## Limits

This matrix does not implement the carousel, pin storage, gallery or fetching UI. Compact one-handed reach, physical remote, large text and nested-gallery measurement remain unverified. Parent [#40](https://github.com/luandev/sleeve-app/issues/40) stays open. Handoff is to [#75](https://github.com/luandev/sleeve-app/issues/75), [#74](https://github.com/luandev/sleeve-app/issues/74) and [#11](https://github.com/luandev/sleeve-app/issues/11).

The local check is `node --test tests/album-card-states.test.mjs`. A full checkout reads this document plus `ListeningRoom.tsx`, `RecordNotes.tsx` and `Transport.tsx`. The browser-image verify stage omits `docs/` and listener TSX, so that reduced tree skips those source checks.
