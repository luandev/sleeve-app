# Sleeve • The listening room

**Approved design direction · Planned for v1.0**

Keep the record in view. Let the listener browse the next album without interrupting this one, turn over an information card without losing the track list, and disappear into the music with a single tap.

## 01  The room at a glance

The first two references establish the layout. The third sets the ambition for fluid and lighting. The fourth defines the parts we will reuse. The written brief decides two details where the pictures differ. Audio Control has **two working meters**. Immersive mode leaves **only the artwork, record and fluid**.

```mermaid
flowchart TB
  H[Header · Browse / Playlist / Settings / Immersive] --> R
  subgraph R[Listening room]
    direction LR
    A[Album art carousel · sleeve + vinyl + overview]
    S[Information stack · Tracks / Queue / Info / Files / Summary]
    L[Liner notes carousel · Artwork / Notes / Lyrics]
    Q[Audio Control · EQ / visual settings / two meters]
  end
  R --> T[Persistent transport · current song / seek / volume]
  H -->|Immersive| I[Playing artwork + record + edge fluid]
  I -->|Tap / Escape / Back| H
```

| Space available | Reading and interaction order |
|---|---|
| Wide desktop | Slim header. Give the sleeve roughly two thirds of the width. Align the stack, notes and Audio Control in a right-hand rail. Keep a full-width transport below. Allow the rail to scroll on short screens. |
| Portrait or tablet | Album stage, title, seek and transport, then a full-width stack. Place notes and Audio Control side by side when both fit. Keep Browse, Playlist, EQ/Vis and Settings within thumb reach. |
| Narrow phone or large text | Use one column. Collapse secondary actions into a named menu. Keep a compact playing bar in reach and reserve its height plus safe insets. Use a full-width meter pair above the EQ. |
| Short landscape | Reduce the stage before shrinking controls. Let content scroll past the dock. Never crop a control to simulate a fixed hardware panel. |

Choose layouts by measured content width. Start with a 340 px minimum for the rail and 320 px per lower panel. Validate on the existing supported widths, including 320, 390, 430, 768, 1024, 1280 and the reported 1311 px layout. Test zoom and large text before fixing breakpoints.

## 02  The parts and finishes

Use the component board as a starting palette. Confirm colors against real covers and check contrast on the actual composited background. Preserve the existing Sleeve name and room labels.

| Finish | Proposed token | Placement |
|---|---|---|
| Dark obsidian | `#0E0D0C` | Room and recessed wells |
| Vinyl black | `#181818` | Disc base, dock and control surround |
| Creamy froth | `#EFEAE2` | Headings, primary text and printed labels |
| Toasted amber | `#C45E35` | Warm accent and lamp surrounds |
| Muted gold | `#9C784E` | Bezel reflections and scale ticks |
| Steel gray | `#8E8887` | Brushed hardware and secondary lines |

- **Enclosure.** Matte graphite panels with fine grain, an 8 px corner radius, a thin top-left highlight and a short lower-right contact shadow. Use soft leather texture sparingly on the rail backing. Keep text on an opaque, quiet layer.
- **Mechanical controls.** Silver transport keys get a brushed face, bright bevel and dark socket. Navigation uses the same shape in charcoal. A press lowers the face 1–2 px and shortens the shadow for about 90 ms. Hover brightens the lip. Keyboard focus adds a high-contrast outline. Selected, disabled, pending and unavailable each have distinct text or icon cues.
- **Displays.** Recess the quality strip and seek rail. Place a fixed glass reflection above each warm, backlit meter. Keep reflections off labels. Use an illuminated dot plus “Playing” and a tinted row for the current song.
- **Type and icons.** Serif wordmark and album title, clean sans-serif body and controls, tabular times and small uppercase equipment labels. Start with 28–40 px titles, 16 px body and 13–14 px metadata with scalable equivalents. Use one icon family with named actions. Keep every touch area at least 44 px and normal text contrast at least 4.5 to 1.
- **Shared parts.** Build one panel, push button, dial, fader, meter face, status lamp, quality badge, mini album and track row. Verify resting, hover, pressed, focus, disabled, loading and error states on the component board before composing screens.

## 03  Proposed card inventory

Today the Expo room has a record stage, tracks, suggestions, expanded RecordNotes, settings and transport. The six destinations in the [album card contract](album-card-states.md) are planned to different degrees. This proposal changes how they open while preserving their content, data rules and pinning.

| Destination | Treatment | What the listener gets |
|---|---|---|
| Album | Rebuild RecordStage | Cover carousel, sleeve, vinyl, title, artist, release facts, short summary and active song. A compact version in the transport always identifies the playing record. |
| Tracks | Restyle On this record as the front card | Number, flexible title, duration, compact play target. Inspect and Play stay separate. Long titles wrap at words or truncate with full accessible text. |
| Queue and discovery | Restyle Follow the thread behind Tracks | Show the queued successor, explain recommendations and preserve After album and Play now. Playlist brings this card forward. |
| Info | Organize existing credits and planned details | Album and selected-track facts, producer, personnel, technical credits, sources and edition correction. |
| Files | Build a measured readout | Separate source file facts from delivered stream data. Link the quality badge here. Label unknown values and preserve diagnostics. |
| Summary | Build a stack card | Attributed release-era stories, news and trivia. Offer previous, next and pause for story rotation. A story change never moves the stack. |
| Artwork | Extend the cover view into a liner page | Edition-specific sleeve scans, promo and band photos, art credits and creation stories. Open an image to zoom or browse that release only. |
| Notes | Restyle RecordNotes as a gatefold | Paper-like, readable notes with provenance, fetch state, corrections and hide actions. Jump to Info for complete credits using the same data. |
| Lyrics | Add a liner page when permitted | Follow the active line, suspend following on manual scroll and offer Resume. Explain missing rights, timing or text. |
| Audio Control | New independent panel | Five-band EQ, quick visual settings and separate live audio and visualization gauges. Keep full Settings accessible. |

**Pinning.** Replace Open sleeve with a named card selector. A pin turns that entry into a direct shortcut, for example “Pinned · Lyrics”. Pinning remembers a destination across records. It refreshes its subject and never keeps a prior song’s text. Unpin leaves the current page open. Expose all destinations by name even when data is pending.

**Data continuity.** Reuse the album, edition, track and artwork revision keys. Keep overnight, newest-first and on-play work independent of the visible card. Returning to a record reads cached results first. Show queued, fetching, partial, ready, stale, unavailable and retryable failure states at album and card level. A late result may fill its own cache only. Never combine a new title with the previous cover. Preserve provider opt-outs and source attribution.

## 04  How the controls behave

| Gesture starts here | Result | Equivalent control |
|---|---|---|
| Album stage | Horizontal drag previews adjacent records from the current collection. Play commits the selected album. A preview is named and offers Return to playing. | Side arrows, focused arrow keys, Play album |
| Information stack | Tap an exposed named edge or flick vertically from its handle to bring a card forward. Offset two backing plates by roughly 6 and 12 px. The printed edges may be thin, their named hit areas stay large. | Card picker, previous and next buttons |
| Liner notes | Horizontal swipe turns one page within the release. Keep the title, position and arrows visible. Inside an enlarged gallery, arrows change photos. | Page buttons, keyboard arrows, Escape to close zoom |
| Transport | Previous and Next change tracks in the playing queue even when previewing another album. A deliberate Play now or track play switches immediately. | Existing shortcuts, accessible controls and media commands |

Only the focused region consumes arrows. Preserve vertical page scrolling outside the stack handle. Sliders, text selection, scrolling lyrics and image zoom take precedence over surrounding gestures. Keep scroll position per card and focus on the selected heading. Background cards stay out of the focus order. No automatic cycling between records or panels.

### Vinyl choreography

```mermaid
stateDiagram-v2
  [*] --> Sleeved
  Sleeved --> Emerging: playback confirmed
  Emerging --> Spinning: disc extended
  Spinning --> Extended: pause or sustained stall, coast down
  Extended --> Spinning: playback resumes
  Spinning --> Returning: stop or album replacement
  Emerging --> Returning: stop or replacement
  Extended --> Returning: stop or replacement
  Returning --> Sleeved: outgoing art released
  Returning --> Emerging: next album playing
```

Start with a 360 ms slide, a gentle spin-up, a 450 ms coast and a 280 ms return. Rotate the grooved disc and label behind the sleeve, with the light reflection fixed in the room. Keep the disc extended between tracks on the same album. On replacement retain a snapshot of the outgoing sleeve until retraction, cancel obsolete transitions and reconcile with the latest player event. Never wait for animation to switch audio. A failed start returns to a stable state with a retry action. Reduced motion uses immediate still states.

The board’s lock, cue arm, speed switch, output selector and profile icon need corresponding real states or actions before inclusion. Keep Stop semantics. A decorative rotation speed must never change playback rate. Render a waveform only when real amplitude data exists, otherwise keep the elapsed-time rail.

## 05  Audio Control

**Signal proof comes first.** Verify a flat, uninterrupted playback path, seeking, crossfades and track replacement on each platform. The current web analysis branch only observes audio. EQ requires an audible processing path with exactly one output. Keep native audio in the root Expo provider, browser playback local and the visual WebView silent.

```mermaid
flowchart LR
  P[Single playback owner] --> M[Active mix]
  M --> E[EQ or bypass]
  E --> V[Volume and single output]
  E --> D[PCM RMS in dBFS]
  M --> A[Existing analysis and mapping]
  A --> F[Final visual drive]
  F --> G[Intensity gauge]
  F --> B[Fluid renderer]
```

- **EQ.** Start flat with 60 Hz, 250 Hz, 1 kHz, 4 kHz and 16 kHz faders, a proposed ±6 dB range, reset and bypass. Smooth changes and compensate positive gain for headroom. Verify with test tones, clipping checks and a bypass comparison. If processing is unavailable, explain and leave playback intact.
- **Quick settings.** Surface style, sensitivity and palette from the current settings store. Reflect edits in both places. Preserve the approved A defaults and separate audio and fluid transitions. Drag the volume dial vertically or use arrow keys and a semantic slider. Display the exact current value.
- **Audio gauge.** Measure post-EQ, pre-volume PCM RMS over a short window. Display dBFS with a −60 dB floor and 0 dBFS ceiling. Label the tap so users know it describes the signal before speaker volume. A full-scale sine should read about −3 dBFS.
- **Visual gauge.** Show the actual normalized drive sent to the renderer after sensitivity, gating and clamping, from 0 to 100%. Changing sensitivity should affect this gauge independently.
- **Needles.** Publish samples around 20–30 times per second. Interpolate locally between samples. Use fast attack, slower release and a tiny damped settle on the pointer only. Keep numerical values accurate. Silence rests at the floor. Missing samples show Unavailable. Test silence, impulses, sustained signals, pause, overlap and rapid switches.

## 06  Immersive mode

1. Capture the invoking control and the room’s browsing state. Center the playing sleeve and vinyl. Fade out every app control, label, badge, dock and navigation element in about 220 ms. Remove hidden controls from hit testing and accessibility traversal.
2. Sample a small permitted copy of the cover once per revision. Group edge strips by side, reject transparent pixels and cache a few representative colors per segment. Map each segment to the displayed sleeve bounds after resize or rotation.
3. Inject those colors just behind the matching edge with outward velocity. Modulate flow with the real visualization drive. Increase detail, contrast and simulation resolution gradually within the GPU budget. Preserve the sleeve silhouette and the album’s own colors.
4. Tap anywhere, press Escape or Back, or invoke an accessible exit action. Consume the exit gesture, restore focus, card, scroll and previous quality settings. Music continues throughout. Reduced motion offers a static composition with instant entry and exit.

Prove emitter control on the current adapter first. If the engine lacks it, make the change upstream and import a reviewed snapshot. Keep `public/vendor/` immutable. A failed image read uses the existing palette. A failed renderer uses a static cover and gradient. Neither failure touches playback.

## 07  Performance and release gates

**60 fps is a target to measure.** At 60 Hz the frame budget is 16.7 ms. Profile release builds on representative desktop, lower-powered phone and tablet hardware. Capture frame times, missed frames, memory, audio stalls and switch latency during 60-second runs and a ten-minute warm session. Compare with the current room on the same hardware. Require p95 frame time at or below budget, fewer than 1% missed frames and no added audio interruptions before claiming a tier meets the target.

| Risk | First implementation | If the budget slips |
|---|---|---|
| Fluid resolution and edge jets | Adaptive pixel cap, cached colors, bounded emitter count | Reduce resolution and emitters, then use a still background |
| Vinyl, glass and shadows | Pre-render grooves and highlights, animate transforms and opacity | Remove moving reflections, then use static disc states |
| Meter updates | Share analysis, update needles locally and suspend hidden gauges | Reduce sample cadence, then use measured bars or numbers |
| Card stack and gallery | Keep current content and lightweight peeks, bound decoded images | Drop large previews, simplify transitions and keep direct navigation |

Log the active quality tier with existing playback diagnostics. Recover quality slowly after sustained headroom. Render failure, backgrounding and battery saving must leave transport responsive.

## 08  Build order and acceptance

The [v1.0 delivery queue](../v1-release.md#listening-room-redesign) owns pickup order and issue dependencies. The stages below describe review milestones. Independent fixtures can start earlier.

1. **Confirm the handoff.** Review [#75](https://github.com/luandev/sleeve-app/issues/75) and [#85](https://github.com/luandev/sleeve-app/issues/85) against [#69](https://github.com/luandev/sleeve-app/issues/69). Keep all six named destinations, pin and fetching rules. Review the proposed split and preview-to-play behavior before building.
2. **Prove the high-risk paths.** Test the audio graph and native capability against [#1](https://github.com/luandev/sleeve-app/issues/1). Prototype one edge emitter and profile the fluid ceiling separately. Record supported and unavailable paths before styling the meters.
3. **Build the shared parts and still layout.** Wire the component board to real states in ListeningRoom, RecordStage, TrackRow and Transport. Pass phone, tablet, desktop, keyboard, contrast, zoom and long-title checks. No vertical letter columns or dock overlap.
4. **Connect navigation and content.** Move RecordNotes and discovery into their proposed homes. Test every destination, pin, pending data, late responses, gallery zoom and gesture conflicts. Browsing must leave the media clock running. Preserve library filters, selected artist and scroll for the open session.
5. **Add vinyl and Audio Control.** Test rapid album switches, Previous, Next, pause, Stop, seek, queue handoff and recovery without requiring Stop first. Verify sound and meter readings independently. Capture a reduced-motion run.
6. **Finish immersive and verify release.** Check no visible chrome, correct color origins, exit and focus restoration across orientation changes. Record the performance matrix and fallbacks. Keep the existing room available during rollout until parity passes.

Run `npm run check`, `npm test`, `npm run app:check` and `npm run app:web`. Extend browser journeys with deterministic media, edge-color fixtures and geometry assertions. Record short videos for each affected interaction. Keep synthetic browser evidence, real-library review and physical-device measurements separate. Use [Expo boundaries](../expo.md), the [design system](../design-system.md) and the [release roadmap](../v1-release.md) as implementation references.
