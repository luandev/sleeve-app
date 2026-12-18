# Historical beta research

Archived on 2026-12-16. This preserves the earlier browser/Expo exploration; the [v1.0 plan](../../plan.md) owns current scope and release gates. Historical proposals are not shipped behavior.

# Expo migration plan

React Native with Expo is the accepted application direction. [Expo architecture and implementation status](../../docs/expo.md) is authoritative for platform decisions; [design system](../../docs/design-system.md) defines the listening UI. The existing browser release stays live until parity is verified. Do not interpret the earlier browser transport fallback below as the selected implementation.

## Delivery order

The music-to-fluid relationship is a release invariant: measured stereo features, approved A mappings, detected beats, genre/tempo motion and cover-derived track identities must survive platform changes. An ambient-only visual surface does not satisfy parity. Native sample delivery is an explicit blocker until it is implemented and device-tested.

Current local web increment adds selectable album tracks beside artist-diverse suggestions, an artwork grid with genre/mood/release-year/decade and smart filters, an accessible transport, persistent PoC settings, actual audio overlaps and interpolated fluid appearances. The web playback adapter uses HTML media elements with an independent captured-stream analysis branch; native retains the Expo Audio playlist pending sample/mixing parity. See the status table in the Expo document.

1. **Foundation — implemented, verification in progress:** SDK 58 TypeScript app, persistent Expo Audio playlist provider, album listening screen, sheet navigation, mobile targets, isolated original fluid engine, web export and EAS profiles. Keep Plex secrets in the API. Preserve A-current in the reference; do not claim native sonic parity yet.
2. **Native playback acceptance:** bounded native queue, background successor replenishment, persisted album trail, recovery/backoff, explicit user stop, native lock-screen artwork/title updates and interruption policy. Prove codec/order/silence preservation and gapless behavior where supported. Test real iOS and Android devices locked for 90 minutes across album transitions. JS foreground effects alone cannot satisfy endless playback.
3. **Experience parity:** port source-cover curator editing, approved A feature mappings, stereo analysis or cached feature timelines, material interpolation and beat bridge. No audio graph in the visual surface. Port genre-space interaction with accessible chip/list alternatives, reduced motion and touch/remote navigation. Keep loaded artwork bounded by bytes.
4. **Rich sleeve:** edition identity and provider adapters for additional artwork, Wikipedia facts/credits and permitted lyrics. Cache server-side with provenance. Metadata outages never block music. Sparse optional radio follows only after playback gates pass.

The following research remains useful for product behavior, sources, performance and release design. Its browser-specific implementation proposals are historical, superseded by the Expo architecture above. Items are proposals unless explicitly listed as implemented in the status table.

---

# Sleeve: first beta implementation plan

Status: **proposed implementation plan**, incorporating the owner's accepted product principles. Reviewed 16 December 2026 against bootstrap commit `c8bdc0b`. This document does not describe features as shipped unless explicitly identified as current.

**Outcome:** choose an album, settle into it, explore its sleeve when curious, and follow a continuous trail into the next record—on a phone, with the screen locked, without managing the application.

## Navigation

- [Principles and beta scope](#1-principles-and-beta-scope)
- [Review of the bootstrap](#2-review-of-the-bootstrap)
- [Research-led decisions](#3-research-led-decisions)
- [Playback and OS integration](#4-playback-and-os-integration)
- [Continuous album trails](#5-continuous-album-trails)
- [Mobile performance](#6-mobile-performance)
- [Design system and listening UI](#7-design-system-and-listening-ui)
- [The digital sleeve](#8-the-digital-sleeve)
- [Repository and agent workflow](#9-repository-and-agent-workflow)
- [Testing and release infrastructure](#10-testing-and-release-infrastructure)
- [Implementation sequence](#12-implementation-sequence)
- [Beta acceptance and open decisions](#13-beta-acceptance-and-open-decisions)

Current implementation references: [README](../../README.md), [architecture](../../docs/architecture.md), [deployment](../../docs/deployment.md), [agent rules](../../AGENTS.md), [CI](../../.github/workflows/ci.yml). Those documents describe the bootstrap; this plan defines the next change. Superseding decisions belong in short architectural decision records, with links rather than copied rules.

## 1. Principles and beta scope

### Accepted product principles

1. **Albums are the unit of listening and discovery.** Preserve disc/track order, intended silence, dynamics and transitions. Track-specific colour identities support the record's shared visual world.
2. **The journey continues.** Choose the next album explicitly or let a thoughtful trail choose it. A finished album should not normally end the session.
3. **Playback has priority.** Rendering, analysis, browsing, enrichment and deployment must yield to audible continuity.
4. **Mobile first; listening first.** Purpose-built components expose the essential action immediately. Advanced controls live in Settings → Studio.
5. **Motion is an interaction contract.** Feedback, orientation and atmosphere have different timescales. Motion is interruptible, accessible and subordinate to reading and listening.
6. **The digital sleeve rewards curiosity.** Real artwork, sourced facts, credits and permitted lyrics are available without forcing attention or interrupting audio.
7. **A small, agent-friendly repository.** One owner for each rule, interface and decision; concise linked Markdown and diagrams; meaningful verification rather than repetitive scaffolding.

Preserve the approved [A preset](../../public/defaults.js): intensity 0.87, smoothing 60 ms, sensitivity 1.2 and the five existing mappings. Preserve its identity while adapting rendering quality to the device. Benchmark with this preset, rather than making it look performant by silently weakening it.

### First-beta scope

- Independent player/session service, interruption recovery and OS media controls.
- Continuous album queue, prepared next-track playback and explainable next-album trails.
- Minimal listening room, sleeve and stack; touch/mouse/keyboard genre-space discovery with a grid alternative.
- Design-system tokens, purposeful components and component-state/motion gallery.
- Multi-source artwork and sourced album context, with correct edition matching and graceful gaps.
- Lyric-provider interface and local/embedded lyrics where available; external full/synchronized lyrics only after provider terms and access are verified.

Radio/TTS remains part of the vision: optional, sparse, source-grounded narration with repetition memory and no talking over songs. Implement it after the playback and sleeve foundations are proven. Native mobile playback is a contingency if web playback fails the physical-device gate, not a capability a PWA icon can supply by itself.

## 2. Review of the bootstrap

The current project is a useful executable reference. Keep its working stereo analysis, palette extraction, curator, Plex proxy, A defaults and deployment isolation. Refactor around proven behavior rather than replacing everything at once.

| Priority | Observation in the current source | Beta implication |
| --- | --- | --- |
| P0 | [Player wiring](../../public/app.js) routes audible output through `AudioContext` and its gain node. The analysis branch is separate, but playback still depends on Web Audio. | Audio-thread analysis independence does not establish background-playback independence. Resolve the mobile transport strategy first. |
| P0 | Next-choice preparation and tempo persistence are called inside `requestAnimationFrame` in [app.js](../../public/app.js). | Scheduling and continuation must survive hidden/frozen rendering. UI frames cannot own the listening session. |
| P0 | The current `ended` handler stops at album end unless a detour was selected. | Add album-level automatic continuation and bounded failure fallback. |
| P0 | [Recommendations](../../public/next-room.js) are individual tracks, and the default fade applies to tracks. | Superseded by album-first direction: next-album choices; preserve intra-album transitions and default fades off inside albums. |
| P0 | [Current audio element](../../public/index.html) uses metadata preload; the next source is loaded when changing tracks. | No proven next-track buffer or gapless handoff exists. Build and measure it. |
| P0 | [CI](../../.github/workflows/ci.yml) runs tests and builds, but has no browser/container playback smoke gate, registry publication or release promotion. | Establish a complete tested-artifact pipeline. |
| P1 | No Media Session integration is present; `pagehide` disposes the player context without a restoration contract. | Add OS actions, explicit lifecycle handling and resumable session snapshots. |
| P1 | [Genre space](../../public/genre-atlas.js) has a drawing budget but retains an animation callback while idle; [analysis](../../public/analysis-core.js) allocates during recurring work. | Measure and bound CPU, allocations, decoded images and hidden-tab work on actual phones. |
| P1 | [app.js](../../public/app.js) owns playback, navigation, material updates, DOM construction and recommendations. | Extract ownership boundaries and explicit state machines before expanding features. |
| P1 | Most powerful controls remain on the main screen. | Move Studio out of the listening path; retain progressive disclosure. |
| P1 | Current content is principally Plex metadata and its cover image. | Add identity resolution, source adapters, provenance and edition-aware sleeve content. |
| P1 | [Compose](../../compose.yaml) builds locally; updater participation could recreate Sleeve during listening. | Consume tested registry digests and define an active-session update policy. |

The existing 37-test bootstrap suite is a starting point. Its previous passing result is not evidence of physical mobile background playback, real gapless output, or a future beta release. This review is source/documentation work; it does not claim a new device certification.

## 3. Research-led decisions

| Finding | Decision for Sleeve |
| --- | --- |
| [Media Session](https://developer.mozilla.org/en-US/docs/Web/API/Media_Session_API) exposes metadata and platform playback actions, with varying support. | Add an OS adapter with feature detection. Treat controls and background execution as separate capabilities. |
| [`AudioContext` can be interrupted on iOS](https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/state), including when leaving the page or locking the screen. | Validate transport on physical iOS hardware before choosing a Web Audio-dependent output path. Handle interruption states explicitly. |
| [`preload` is a hint](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/preload), not a readiness guarantee. | Observe actual buffered ranges and playable state; preloading alone cannot satisfy the continuity gate. |
| [MSE audio gapless playback](https://developer.chrome.com/blog/media-source-extensions-for-audio) requires codec/padding and buffering work. | Capability-test a supported codec/container path. Two alternating elements or an `ended` callback are not proof of gapless playback. |
| Browsers can [freeze or discard pages](https://developer.chrome.com/docs/web-platform/page-lifecycle-api). | Stop optional work while hidden; persist session state; never use screen wake locks or silent-audio tricks as a background-playback solution. |
| [Playwright emulates device properties](https://playwright.dev/docs/emulation). | Use it for layout and interaction regression, supplemented by actual iOS/Android lock-screen and audio-route testing. |
| [GitHub artifact attestations have private-repository plan restrictions](https://docs.github.com/en/actions/how-tos/secure-your-work/use-artifact-attestations/use-artifact-attestations). | Verify account eligibility. Use OCI-compatible BuildKit provenance/SBOM as the baseline; do not assume Enterprise-only features are available. |

The Audio Session API is a progressive enhancement: feature-detect `navigator.audioSession`, request `playback` when available, and handle its states. Its [experimental/limited support](https://developer.mozilla.org/en-US/docs/Web/API/AudioSession/type) means it cannot be the sole continuity mechanism.

## 4. Playback and OS integration

### 4.1 First milestone: choose the transport with evidence

Run the same album-transition fixtures through these candidates on physical iPhone/iPad and Android hardware:

| Candidate | Strength | Risk / decision gate |
| --- | --- | --- |
| Persistent native `HTMLAudioElement` output | Small baseline; browser-managed media playback and OS integration | Source swaps are not inherently gapless. Direct analysis attachment changes the output dependency. |
| Current Web Audio output plus isolated worklet | Existing fades and responsive live features | Context interruption, power cost and background behavior must pass the device matrix. |
| Persistent media element with supported MSE/segmented audio | Explicit buffering and a possible codec-specific gapless path | More packaging/proxy complexity; support varies by browser/codec. Validate encoded padding and timestamp behavior. |

**Preferred starting direction:** browser-managed media-element playback, with optional visual analysis. If attachment to Web Audio compromises continuity, use versioned server-prepared feature timelines for the fluid rather than forcing all sound through the analysis graph. Such timelines are a new low-priority cached capability, not something implemented today. Do not fetch/decode a duplicate full track on every phone simply to animate the background.

Record the selected approach, tested devices/codecs and tradeoffs in an ADR. If none meets required iOS lock-screen transitions, introduce a native playback adapter (iOS audio-session/background mode; Android native media service) before claiming universal mobile continuity. A thin web-view wrapper alone is not the solution. Native audio-session behavior has its own [Apple configuration requirements](https://developer.apple.com/documentation/avfaudio/avaudiosession).

### 4.2 Ownership and dependency boundaries

```mermaid
flowchart LR
    OS[OS media controls] --> Session[Playback session]
    UI[Listening UI / sleeve / stack] -->|commands| Session
    Session --> Queue[Album queue and trail]
    Session --> Buffer[Preparation and buffer policy]
    Buffer --> Transport[Platform transport adapter]
    Transport --> Output[Audible output]
    Transport -->|events / clock| Session
    Session -->|read-only snapshots| UI
    Features[Optional live analysis or cached features] --> Fluid[Adaptive fluid renderer]
    Session -->|position / track identity| Features
    Sleeve[Low-priority enrichment] --> UI
```

- One long-lived session owns transport, queue, current position and preparation. Opening/closing UI never reconstructs the player.
- Commands are explicit and serialized: play album, pause, resume, seek, next track, queue album, change album now, stop, set continuation.
- Each async request carries a session/queue generation. Late artwork, suggestions and preparations cannot overwrite a newer choice.
- Use platform media events/clock for transport truth. Render loops only display snapshots. Hidden-tab timers are best-effort helpers, never the sole continuation mechanism.
- Optional analysis/render failures fall back to quieter/static presentation; they must not tear down transport.

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Preparing: choose album
    Preparing --> Playing: playable + play allowed
    Playing --> Paused: user pause
    Paused --> Playing: user resume
    Playing --> Interrupted: OS / route interruption
    Interrupted --> Playing: policy permits recovery
    Interrupted --> Paused: user action required
    Playing --> Recovering: stream failure
    Recovering --> Playing: bounded retry succeeds
    Recovering --> Unavailable: exhausted candidates
    Playing --> Playing: prepared track / next album
    Playing --> Idle: explicit stop
```

Paused, interrupted and buffering are distinct. Never show “playing” merely because `play()` was requested. Do not blindly resume after a call or override an intentional pause.

### 4.3 Preparation, buffering and recovery

- Prepare ordered track metadata and the next album decision early. Keep a ready successor, with a bounded fallback trail prepared before the album ends.
- Begin next-track media preparation with an initial 20–30 second lead, adapting to measured throughput, bitrate and buffer health. This is a proposed starting policy, not an established optimum.
- Give the current stream first admission to resources, then next-track preparation. Defer/cancel thumbnails, discovery enrichment and narration generation when audio buffer health is low. Browser networking offers no hard real-time priority guarantee.
- Bound preparation to current media plus one successor. Do not decode or download a whole lossless album into mobile RAM.
- Preserve HTTP [byte-range semantics](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Range_requests), including 206, 416, Content-Range and validator behavior. Test cancellation, seeking and reconnection. An entire-track download deadline must not kill a healthy long stream.
- Retry transient failures with bounded backoff and jitter; cancel on user changes. If successors are unavailable, try a bounded alternative set, then show a truthful recovering/unavailable state. “Continuous” cannot mean infinite failing requests.
- Persist album/release identity, disc/track cursor, position, queue, continuation setting and played-history on meaningful changes, with throttled position writes. Reconcile after process loss; do not auto-start after a fresh launch without platform/user permission.
- Handle visibility, interruption, page restoration and route changes separately. The existing blanket `pagehide` teardown needs replacement. A service worker cannot be relied on as a permanent audio daemon.

### 4.4 OS listening experience

- Populate album, artist, track and correctly sized artwork in Media Session.
- Feature-detect play/pause, seek, previous/next track and stop handlers; keep OS playback/position state synchronized after seek, buffer recovery and album handoff.
- OS “next” advances the track; next-album selection remains an explicit app action unless a platform has a suitable supported action.
- Test lock screen, notifications, wired/Bluetooth headset buttons, calls/voice assistant interruption, output changes and disconnected headphones. Choose conservative pause/recovery behavior where browser route events are insufficient.
- Test AirPlay/remote routes where exposed. Do not advertise Cast or full remote-device control without implementing and verifying it.
- Support home-screen installation and safe-area/orientation handling over trusted HTTPS. PWA installation does not elevate background privileges.
- Prefer one active player per origin. Investigate same-device tab coordination with a supported lock/channel mechanism; provide an explicit “Play here” action rather than silently creating two players. Multi-device synchronization is outside this beta.

## 5. Continuous album trails

### Session behavior

- Queue entries are complete albums, identified by release/edition and ordered disc/track lists. Track skipping is available without converting the journey to shuffled radio.
- Unlock **Next albums** after the current track reaches ten seconds. Keep the three suggestions stable for that album; do not repeatedly animate or replace them at every track change.
- Primary action: **Play after this album**. Secondary action: **Change now**, explicitly leaving the current album. Keep the existing ten-second discovery affordance while changing the unit from tracks to albums.
- If the user selects nothing, commit a related playable album automatically. Once selected, prepare its first track before the current record ends.
- Preserve intentional intra-album silence; disable automatic intra-album fades by default. Optional inter-album fades must preserve the musical ending and remain separate from true gapless transitions.
- Stop, pause and continuation-off always take precedence. Never restart a stopped session because enrichment, preparation or an updater completes.

### Selection policy

Use a transparent weighted policy: shared people/artist/label, genre/style/mood tags, reliable tempo/energy summaries and progressively adventurous connections. Album-level tempo can be a range/profile; a single guessed BPM must not label an entire album. Explain the leading connection; do not present tag matching as trained sonic similarity.

Maintain recent albums, recordings and artist frequency. Start with a proposed six-album repetition window, relax constraints for small libraries, and persist the trail seed/history so reloads do not repeat the same “random” choice. Keep edition duplicates from dominating recommendations. User-queued albums outrank automatic choices.

If the best match is unavailable, broaden to other playable local records. Do not request downloads, search external indexers or mutate Plex to keep the trail alive. If nothing is playable, report the limitation and offer recovery.

## 6. Mobile performance

### Work budget and degradation

1. Audible playback and OS actions.
2. Next-track/album preparation and state persistence.
3. Essential UI feedback.
4. Optional analysis and fluid.
5. Discovery imagery and enrichment.

Make this an admission/cancellation policy rather than an assertion that JavaScript can reserve CPU or network priority.

- Lazy-load Studio, genre space and enrichment views. Hash/version release assets; avoid large UI dependencies without measured benefit.
- Render fluid at adaptive quality, with a proposed 30 FPS mobile ceiling and capped device-pixel ratio. Reduce simulation resolution/detail before affecting input responsiveness. Offer static artwork mode.
- Stop fluid and genre-space loops when hidden; stop idle spatial redraw scheduling rather than retaining a perpetual frame callback. Resume visuals without reseeding the listening session.
- Suspend optional analysis in background when the selected output architecture allows it safely. Never suspend a shared context that still carries audible output.
- Preallocate recurring analysis buffers; measure worklet execution time and GC. Avoid heavy allocation, logging and model inference on the audio thread.
- Deliver thumbnails sized for their rendered use, reserve image dimensions and release off-screen decoded images. A count-limited cache of full-size covers is not a memory budget.
- Virtualize/recycle long album lists; keep canvas labels legible and uncluttered. Scope gesture capture to the spatial canvas, not the whole document.
- Avoid broad `backdrop-filter` layers and continuously animated blur on low-end devices. Prefer measured compositor-friendly motion.

### Initial budgets to validate, not claims of current performance

| Measure | Proposed beta target / method |
| --- | --- |
| Core Web Vitals | LCP ≤2.5 s, INP ≤200 ms, CLS ≤0.1 at the 75th percentile where enough sessions exist; use controlled lab regressions until then |
| Initial application JavaScript | ≤150 KiB compressed for the essential shell; optional fluid/Studio/discovery chunks accounted for separately |
| Fluid | Mobile ceiling 30 FPS; immediate quality reduction when sustained rendering cost competes with interaction |
| App-owned decoded artwork | Start at approximately 16 MiB for hero plus thumbnails; measure GPU/browser overhead separately |
| Retained JS | Start with a 64 MiB investigation threshold for app-owned retained heap, excluding opaque media/GPU allocations; compare tools per browser |
| Audio continuity | Zero unintentional skips/stalls in a 60–90 minute healthy-LAN device run spanning multiple album boundaries |
| Gapless claim | No inserted samples beyond the reference fixture's defined boundary/tolerance; record captured output and supported codec/device combinations |
| Thermal/battery | Compare visual and static modes over repeatable device runs; establish a baseline before setting a numerical regression threshold |

The Web Vitals thresholds come from [web.dev](https://web.dev/articles/vitals); the other numbers are initial engineering budgets that may change after profiling. Measure mid-range and older supported phones, not only a development workstation. Use [transform/opacity-focused animation](https://web.dev/articles/animations-guide) where practical, and profile compositing instead of assuming a CSS property is always cheap.

## 7. Design system and listening UI

### Layout contract

- **Now playing:** artwork, album/track identity and dependable thumb-reachable transport; the fluid is atmosphere around stable readable surfaces.
- **Inside the sleeve:** a mobile sheet that expands to a panel on larger screens; artwork, credits, facts and lyrics preserve reading position and audio.
- **Your stack:** album order and automatic successor clearly distinguished; preparation state explained only when useful.
- **Discover:** genre space with touch orbit, pinch/wheel zoom and keyboard controls; a fully usable grid and genre-chip alternative remains available.
- **Settings → Studio:** mappings, meters, A/B controls, material overrides and palette curator. Hidden from the default listening path without removing their power.

Recommendations occupy a stable region/entry point. No surprise modal, layout jump or urgent countdown when ten seconds elapse. New facts, lyrics and colours never move playback controls.

### Small component family

| Component | Purpose and essential contract |
| --- | --- |
| Record | Artwork identity, edition and track palette; graceful missing-image state |
| Transport | Immediate command acknowledgement, real loading/buffering states, scrubbing and OS parity |
| Sleeve sheet | Direct manipulation, reversible opening, focus/scroll restoration |
| Stack | Album-level ordering and clear queued/prepared/automatic distinctions |
| Connection card | Specific reason plus after-album/change-now actions |
| Genre space and chips | Spatial exploration with equivalent accessible choices |
| Context/lyrics card | Source, language, availability and attribution; no forced auto-scroll |
| Settings/Studio sheet | Advanced tools isolated from the primary listening experience |

Start with shared tokens and semantic primitives; introduce a composite only when its listening purpose is clear. Use incremental TypeScript/type contracts and a small build tool for hashed assets/lazy chunks if justified; no framework rewrite is a prerequisite. Keep one package manager and a lockfile when adding development dependencies.

### Motion contract

For each component document anatomy, state transitions, gesture arbitration, cancellation, keyboard behavior, focus, reduced motion and performance cost. Proposed timing families: quick feedback around 80–140 ms; orientation around 180–260 ms; atmospheric changes around 600–2400 ms. These are tunable tokens, not fixed delays before playback.

Prefer direct finger-following motion for sheets, interruptible transitions and restrained inertia. The fluid owns musical energy; text and transport stay visually stable. Provide reduced-motion equivalents that retain orientation and feedback.

Maintain a component gallery covering loading, empty, error, disabled, selected, buffering and interrupted states. Adopt at least 44×44 CSS-pixel touch targets as Sleeve's standard, larger primary transport controls, clear focus/contrast and screen-reader semantics. This is a product standard stronger than WCAG 2.2 AA's general [24-pixel minimum and exceptions](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum).

## 8. The digital sleeve

### Identity before enrichment

Model album/release group, specific edition, recording and local Plex item separately. Match through available stable identifiers, then artist/title/year/track-list evidence. Preserve confidence, conflicts and an explicit user correction. An uncertain match should show fewer facts rather than confidently attach another edition's booklet or lyrics.

### Source adapters

| Material | Initial sources / policy |
| --- | --- |
| Library and embedded assets | Plex and locally available metadata/artwork first |
| Release identity, credits, relationships | MusicBrainz; cache centrally, identify the client and respect its [shared rate limit](https://musicbrainz.org/doc/MusicBrainz_API/Rate_Limiting) |
| Covers, back covers, booklets | Cover Art Archive [release/release-group API](https://musicbrainz.org/doc/Cover_Art_Archive/API), retaining edition and image type |
| Album/band background | Wikipedia/Wikidata via supported Wikimedia APIs; cache, retain links/revisions and observe [access/attribution policies](https://www.mediawiki.org/wiki/Wikimedia_APIs/Access_policy) |
| Lyrics | Embedded/local permitted lyrics and a licensed provider adapter; external full/synchronized coverage is conditional on verified access, terms and attribution |

Use an adapter contract with source ID/URL, release/recording match, retrieval time, revision, confidence, attribution, rights/cache policy and availability/error state. MediaWiki API migrations and lyric-provider terms should be checked again during implementation; no exact provider endpoint or commercial entitlement is assumed here. Musixmatch's developer portal could not be inspected in this research pass, so no claims about its current pricing, access or display limits are made.

Fetch server-side with bounded concurrency, request deduplication, provider rate limits, timeouts, negative caching and stale-while-revalidate where permitted. Optional providers never block playback. Keep API keys out of browsers. Use provider-specific URL rules instead of a generic external proxy.

Cache thumbnails independently from original artwork and load booklet pages on demand. Public API accessibility is not blanket image-reuse permission; retain attribution/rights metadata. External lyrics should not be scraped or invented when unavailable. User-controlled lyric following must not seize scrolling.

Facts should be specific, concise and sourced. Store facts separately from rewritten presentation/narration, with a record of what has already been shown or spoken. Future radio mode can use that foundation for short optional album-boundary contributions, with a skip control and silence as the default when nothing worthwhile is available.

## 9. Repository and agent workflow

Keep the application a small modular system, not a collection of services or a large monorepo. Separate a module when it has independent ownership or a platform boundary, not merely to create more folders.

Proposed documentation ownership (create as its milestone needs it):

```text
AGENTS.md                   Shared development invariants and required checks
README.md                   Product, quick start and entry links
plan.md                     This implementation sequence; retire/update as delivered
docs/index.md               Context map: which document owns which concern
docs/vision.md              Accepted product principles and scope
docs/architecture.md        Module boundaries and system diagrams
docs/design-system.md       Component and motion contracts
docs/testing.md             Fixtures, automated gates and device evidence
docs/decisions/              Short ADRs with status, alternatives and consequences
src/player/AGENTS.md         Only additional playback-specific rules
src/ui/AGENTS.md             Only additional interaction/accessibility rules
src/enrichment/AGENTS.md     Only additional matching/provider rules
```

The `src/` paths are a proposed organization, not existing files. Migrate incrementally with compatibility adapters and focused PRs. Existing `public/vendor/` stays immutable with its license and checksum manifest.

An agent should find the relevant owning doc, inspect current code, make a bounded change, update affected contracts and run meaningful checks. Shared rules are linked, never repeated across scoped files. Keep code comments for local reasoning; docs explain interfaces and tradeoffs. Use diagrams for playback ownership, session states and release flow. Check Markdown links and diagram syntax. Do not generate empty documentation stubs for hypothetical subsystems.

Initial ADRs: transport/background policy; album queue/continuation; design-system implementation; enrichment identity/provenance; exact-artifact publication; active-listener deployment policy. Each labels proposal, accepted decision and measured evidence distinctly.

## 10. Testing and release infrastructure

### Test layers

| Layer | Evidence required |
| --- | --- |
| Unit/domain | Album ordering, automatic continuation, repeat avoidance, generation cancellation, session restore, identity matching, palette and signal math |
| Proxy/contract | Range/seek behavior, cancellation, correct Host scope, absent credentials, provider fixtures and failures |
| Component/accessibility | Purposeful states, keyboard/focus, reduced motion, touch sizes and stable layout |
| Browser journeys | Choose/play album, browse/open sleeve, queue successor, leave choices untouched, change now, seek/recover, auto-handoff and Studio isolation |
| Container smoke | The exact built image serves assets, reaches fixture Plex, plays supported audio, handles ranges and survives a dependency failure |
| Physical devices | Lock-screen controls, background track and album handoffs, interruption/route recovery, thermal/memory behavior and output continuity |

Use owned/generated audio and artwork fixtures, including a known continuous waveform split into tracks, intended silence, short tracks, multi-disc order, compressed padding cases, missing tags, duplicate editions and unavailable successors. Check actual decoded/output continuity against references; event ordering alone cannot prove gapless output. Fixtures must not require personal Plex credentials or copyrighted album copies in CI.

Playwright Chromium/Firefox/WebKit projects cover representative mobile/tablet/desktop layouts, touch interactions, accessibility and regressions. WebKit in CI is not a substitute for iPhone Safari audio hardware/OS behavior. Fix flakes rather than masking them with retries or fixed sleeps. Retain traces and screenshots on failure; log transport transitions with redacted IDs and no tokens/lyrics.

Physical release matrix: at least one supported iPhone Safari and installed-web-app case; Android Chrome/browser and installed case; an older or mid-range supported phone; tablet; desktop; and a representative actual TV browser before claiming TV-browser support. Record OS/browser versions. Each mobile release candidate needs a 60–90 minute locked-screen/foreground session spanning multiple album handoffs, plus interruption and Bluetooth/headphone checks. A failing continuity gate blocks the affected platform's support claim.

### CI/CD flow

```mermaid
flowchart TD
    PR[Pull request] --> Checks[Types / lint / unit / contract / doc checks]
    Checks --> Source[Source browser journeys + performance budgets]
    Source --> Build[Build one candidate OCI image]
    Build --> Smoke[Run exact candidate + fixture services]
    Smoke --> Publish[Publish tested artifact to configured registry by digest]
    Publish --> RC[Release evidence + physical-device qualification]
    RC --> Promote[Promote approved digest to beta channel]
    Pull --> LAN[Isolated LAN readiness / range / asset smoke]
    LAN --> Safe{Safe to replace active release?}
    Safe -->|yes| Deploy[Apply same digest + verify]
    Safe -->|no| Pending[Keep current playback; stage update]
    Deploy -->|failed| Rollback[Restore previous digest]
```

Source checks and source smoke tests precede image construction. Container smoke necessarily follows construction and precedes registry publication. A private immutable candidate can be published after those automated gates; physical-device signoff gates promotion to the beta channel and production rollout.

Replace the current independent CI jobs with explicit dependencies. Use GitHub-hosted builders; PR workflows have no package-write or LAN secrets. Keep actions pinned, add a dependency lockfile, and introduce update PRs with the same gates. Publish jobs run only for protected trusted commits and approved release workflows, with narrowly scoped permissions and deployment concurrency limits.


Include source revision/version OCI labels, SBOM, pinned base image and vulnerability findings with explicit dispositions for material issues. Use [BuildKit attestations](https://docs.docker.com/build/metadata/attestations/) and verify the actual GHCR/toolchain round-trip in a release spike. GitHub's native private-repository attestation feature is conditional on account eligibility; do not silently publish private project details to a public transparency log to work around that restriction.


- Recommend a small host-side pull updater with a fixed service/repository scope, rather than giving arbitrary CI jobs execution on the production media host. No incoming internet webhook or router forwarding is needed. Its implementation/schedule is future work, not created by this plan.
- The beta tag discovers an approved release; Compose stores `ghcr.io/luandev/sleeve-app@sha256:…`. A moving tag is not the deployed identity. Keep the previous digest and a last-known-good record.
- Pull and smoke a candidate in isolation before replacing the current service. Distinguish liveness, Plex readiness and useful playback/range tests; Docker health alone is insufficient. Compose [does not infer dependency readiness from “running”](https://docs.docker.com/compose/how-tos/startup-order/).

### Do not deploy through an album

The initial updater may download and test automatically, but it must stage rather than replace a release with active or uncertain playback sessions. Track streams and conservative session leases, and provide “Update when I stop” / an operator maintenance action. Background heartbeats can be suspended, so an expired JS heartbeat is not proof that the listener has stopped. Do not repeatedly defer to a track boundary: that can still interrupt the next prepared source.

If seamless updates during never-ending listening are required for this beta, add release-pinned/draining sessions as a separate milestone: existing clients and stream requests remain on their release while new clients use the candidate; retain old assets and upstreams until sessions finish. Plain single-service Compose recreation and an eight-second shutdown timeout cannot promise this. Cap retained releases and defer further promotions rather than killing an old listener to make space.

On failure, restore the previous image/configuration and keep compatible state. Prefer additive/backward-compatible cache schemas; snapshot persistent state before any destructive migration. Test rollback rather than documenting an untried command.


## 12. Implementation sequence

| Milestone | Work | Exit evidence |
| --- | --- | --- |
| M0 — Baseline and repository contracts | Context map, vision, scoped ownership, baseline profiling, fixture library and ADR templates; preserve A | Docs navigable; benchmark/device matrix recorded; no claimed unmeasured capabilities |
| M1 — Transport/OS decision | Physical-device spike; choose output/analysis path; define codec/HTTPS support and native contingency | Lock-screen track/album handoff evidence; interruption behavior; accepted transport ADR |
| M2 — Persistent album session | Extract player, state machine, album queue, prepare/buffer policy, Media Session, restoration and continuation | Complete albums and automatic next albums without UI/render dependence; fixture continuity and failure tests |
| M3 — Design-system foundation | Tokens, component gallery, touch/keyboard/motion contracts; slim now-playing shell and hidden Studio | Mobile/tablet/TV layout evidence, accessibility and visual regression gates; player instance unchanged across UI navigation |
| M4 — Discovery and performance | Stable three-album choices, ten-second entry point, source-sized imagery, genre-space budgets, cancellation | Explainable trails, no unwanted repeat/detour, profile targets met without weakening A |
| M5 — Digital sleeve | Edition identity, source adapters, artwork/credits/facts, attribution and lyric capability states | Correct-match fixtures, provider failures/rate limits, provenance in UI, zero playback dependency |
| M6 — Tested registry releases | Source/browser gates, exact-image smoke, SBOM/provenance, GHCR candidate and beta promotion | Failed tests cannot publish/promote; tested/published/deployed digests traceable |
| M8 — Beta qualification | Physical device runs, long session, fault injection, performance/accessibility review, known-limit report | Acceptance checklist below passes; release evidence attached to the beta digest |

Build test infrastructure incrementally from M0; M6 completes publication rather than postponing tests until the end. Small PRs should deliver one owned contract plus its evidence. Enrichment work can proceed once playback interfaces are stable, but it cannot delay or weaken M1/M2. Avoid calendar estimates until the transport spike and provider-access questions are resolved.

## 13. Beta acceptance and open decisions

### Release checklist

- [ ] A fresh client starts with the approved A baseline and a calm listening UI; Studio is optional.
- [ ] Albums keep their disc/track order and intended boundaries; supported gapless claims have output evidence.
- [ ] A playable next album is prepared automatically; explicit queue selections win; small libraries and failures behave predictably.
- [ ] Choices unlock after ten seconds without interrupting the current album; Change now is explicit and cancellable while preparing.
- [ ] Pause/stop wins over all background work. Opening context or hiding visuals does not reconstruct transport.
- [ ] Supported physical phones pass lock-screen, app-switch, OS controls, interruption and route tests across album boundaries.
- [ ] Render/analysis/enrichment failures do not stop audible output. Optional work backs off when playback is under pressure.
- [ ] Mobile performance budgets and accessibility checks have recorded evidence; TV claims include an actual target device.
- [ ] Sleeve information has edition confidence and source/rights attribution; unavailable lyrics are represented honestly.
- [ ] The repository has a concise linked context map, owned contracts and useful diagrams; proposed/shipped behavior is distinguishable.
- [ ] CI cannot publish a failed candidate; image smoke tests run before GHCR publication; the tested digest is promoted unchanged.

### Decisions to resolve with evidence

1. Which actual iOS/Android versions and devices define support, and which codecs must be gapless?
2. Can a web transport satisfy locked-screen album handoffs, or is native playback required for a supported platform?
3. Should mobile fluid use cached feature timelines by default, reserving live analysis for verified foreground/device modes?
4. Can the current GitHub plan support private native attestations; which OCI verification path works end to end?
5. Is staged-until-idle deployment enough for beta, or must release-draining sessions ship immediately?
6. Which lyric provider permits the intended private-LAN/full/synchronized display, and what local assets are available?
7. What catalogue metadata is reliable enough for edition matching, and how should corrections be persisted?

These questions do not block writing repository/design-system contracts. They do block unsupported continuity, rights, gapless and seamless-update claims.
