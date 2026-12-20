# Album cards and uninterrupted listening

> **Navigation update.** The [listening room redesign](listening-room-redesign.md) and [#75](https://github.com/luandev/sleeve-app/issues/75) supersede earlier card rotation and carousel placement below. Retain the data, accessibility and stale-response cases. Album art browses records, information uses a manual stack and liner notes page horizontally.

**Discovery in progress · 19 December 2026 · [#69](https://github.com/luandev/sleeve-app/issues/69)**

Target the actual listening room and selected library record. On main at 0458057, the context API serves a small curated corpus. PR [#68](https://github.com/luandev/sleeve-app/issues/68) adds an on-demand preview. The following design supersedes the button when ready. It does not assume the PR has merged, that a production provider exists or that buffering has a known cause. The junior interaction matrix for destinations, pin, gallery and fetching is [album card states](album-card-states.md).

## Listener experience

Replace Open sleeve and the static record area with one six-card carousel. Keep transport, track identity, queue access and album fetch status stable outside rotating content. Album opens first. Show a labelled card picker, Previous, Next, position, Pin and Pause/Resume. Use 48 logical pixel hit areas. The track list stays reachable even in immersive mode.

| Card | Primary view | Reveal and failure state |
| --- | --- | --- |
| Album | Existing cover, album, artist, year as tagged, current song, brief sourced overview and duration | Fall back to track count and known durations. Never turn an uncertain match into a biography. |
| Artwork | Release-specific cover, back, inserts and booklet, then campaign promo and band photographs | Credit the photographer, artist and designer. Add a dated account of how the cover was made, with interviews or design news. Require evidence connecting each image to this release. Use local cover or a source link if rights are unresolved. |
| Info | Album or selected track, disc/order, recording dates, studios, label, catalogue, territory, format, producers, players, writing, engineering, mixing and mastering | Group by role. Show credited name, scope, date precision, conflicting sources and corrections. Inspecting another track does not play it. Invented album and track scopes: [credit subject fixtures](credit-subject.md). |
| Lyrics | Current recording, current line and nearby lines from permitted timed text | Seek recomputes from the player clock. Manual scrolling suspends follow. Resume, plain text, language, offset, instrumental, version mismatch and unavailable are distinct. |
| Files | Separate original file, delivered stream and known device output | Show container, codec, rate, bit depth, channels, size, duration, bitrate type and measured delivery where available. No claim of bit-perfect output from a source codec. Synthetic examples: [file facts fixtures](file-facts-fixtures.md). |
| Summary | Concise synthesis plus one rotating, attributed item about this album, song or artist at release | Separate event, publication and retrospective dates. Start with ±180 days around original release as a test setting. Require a direct connection. Skip recycled accounts and unrelated artist news. |

**Proposed behavior to test.** Start on Album with optional rotation every 15 seconds. Manual interaction, focus, hover, reading, follow mode, zoom, reduced motion and background stop automatic changes. Only explicit Resume restarts them. One timer owns either outer rotation or Summary trivia. A pin remembers a card type per local profile across tracks, albums and restarts. It never freezes an old record. A pinned empty card explains the gap. Unpin stays put. Inner artwork uses thumbnails and separate arrows, with swipe reserved for the enlarged gallery. See [WAI carousel guidance](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/).

```mermaid
stateDiagram-v2
  [*] --> Album
  Album --> Browse: Choose a card or enable rotation
  Browse --> Held: Focus, read, zoom or pause
  Held --> Browse: Resume
  Browse --> Pinned: Pin type
  Held --> Pinned: Pin type
  Pinned --> Pinned: Track changes, replace subject
  Pinned --> Held: Unpin
  Held --> Held: Late result for another subject discarded
```

## Implementation plan and owners

1. **Measure first.** [#70](https://github.com/luandev/sleeve-app/issues/70) establishes observability in M1. [#71](https://github.com/luandev/sleeve-app/issues/71) protects the stream. Delivery behavior is in [stream delivery](stream-delivery.md). [#52](https://github.com/luandev/sleeve-app/issues/52) owns recovery, [#53](https://github.com/luandev/sleeve-app/issues/53) stale operations and [#54](https://github.com/luandev/sleeve-app/issues/54) OS behavior. Keep [#7](https://github.com/luandev/sleeve-app/issues/7) as acceptance owner. Do not wait for metadata.
2. **Resolve and store.** [#8](https://github.com/luandev/sleeve-app/issues/8) separates local copies, release groups, editions, recordings and parts. [#9](https://github.com/luandev/sleeve-app/issues/9) governs providers. [#72](https://github.com/luandev/sleeve-app/issues/72) adds persistence and [#73](https://github.com/luandev/sleeve-app/issues/73) scheduling. Use fixture contracts to start [#74](https://github.com/luandev/sleeve-app/issues/74) and [#75](https://github.com/luandev/sleeve-app/issues/75) in parallel.
3. **First usable increment.** [#75](https://github.com/luandev/sleeve-app/issues/75) replaces the button with Album and Info over local data, with all six destinations in the prototype. [#10](https://github.com/luandev/sleeve-app/issues/10) owns scoped credits. [#74](https://github.com/luandev/sleeve-app/issues/74) shows work status. [#76](https://github.com/luandev/sleeve-app/issues/76) exposes real file facts, coordinating [#6](https://github.com/luandev/sleeve-app/issues/6) and [#46](https://github.com/luandev/sleeve-app/issues/46). Keep the previous presentation behind a rollback switch until parity.
4. **Editorial depth.** [#11](https://github.com/luandev/sleeve-app/issues/11) owns artwork, [#12](https://github.com/luandev/sleeve-app/issues/12) lyrics, [#77](https://github.com/luandev/sleeve-app/issues/77) summary. [#60](https://github.com/luandev/sleeve-app/issues/60) enforces shared decoded image limits. See [artwork memory budget](artwork-memory-budget.md). [#20](https://github.com/luandev/sleeve-app/issues/20) owns persisted preferences. [#56](https://github.com/luandev/sleeve-app/issues/56) supplies change detection. [#78](https://github.com/luandev/sleeve-app/issues/78) coordinates the M5 regression gate with [#51](https://github.com/luandev/sleeve-app/issues/51), [#59](https://github.com/luandev/sleeve-app/issues/59) and [#61](https://github.com/luandev/sleeve-app/issues/61).
5. **Validate.** Walk through 20 varied records with a smaller 8–12 record listener sample. Include compilations, alternate pressings, a live recording, non-English text, a sparse release, unavailable sources and mismatched lyrics. Count correct attributions, missing data and time to useful content. Reject incorrect joins.

## Research pipeline

```mermaid
flowchart LR
  Stream[Validated stream request] --> Hint[Low confidence demand hint]
  New[Recent additions cursor] --> Q[Durable deduplicated jobs]
  Night[Configured overnight window] --> Q
  Hint --> Q
  Q --> Budget{Audio pressure and provider budget}
  Budget -->|Busy| Wait[Defer with next eligible time]
  Wait --> Q
  Budget -->|Available| Match[Resolve subject and revision]
  Match -->|Ambiguous| Review[Keep local data and request review]
  Match -->|Resolved| Fetch[Allowlisted adapters]
  Fetch -->|Transient failure| Wait
  Fetch -->|Permitted evidence| DB[Atomic evidence and snapshot revision]
  DB --> API[Read-only card projections and status]
  API --> UI[Visible album only]
```

**Do not depend on a client remaining open.** The server scheduler owns durable work. Start with a local persistent SQLite database, one writer, short transactions and bounded readers. [SQLite WAL](https://www.sqlite.org/wal.html) supports simultaneous readers and a writer on one host. Verify the volume, checkpoint behavior, backup and recovery before adoption. Keep the JSON v1 API working as a fixture and fallback. An unavailable database must leave playback functional.

- **Scheduling defaults for evaluation.** Prefer playing track, playing album, newest additions by addedAt and stable ID, then overdue backlog. Start with a configurable 01:00–05:00 local window, one worker, 25 recent arrivals per pass and one aged job per ten dispatches. Test missed windows and daylight saving. Pause speculative jobs when stream delivery degrades. New additions are independent of release year.
- **Live demand.** The existing validated stream route can supply an internal ephemeral hint after delivery starts. Range requests, seeks and preloaded successors are not unique listens. Coalesce by subject and revision. A client can prioritize the active card read locally. Prove whether exact now-playing priority is possible with the existing read-only boundary. If not, label demand approximate and require separate review for an authenticated signal. Never queue public writes through arbitrary GET parameters. Job ownership, lease expiry and the allowed priority signals are in the [research contract](research-contract.md).
- **Persistence.** Store subject links and correction revision, claims and sources, permitted assets and expiry, job lease/attempt/next run, and immutable snapshot revisions. Uniqueness key includes library namespace, subject, provider, category, locale and revision. Crash recovery reclaims expired leases. A late worker cannot overwrite a corrected match. Skip demotes work, it does not erase completed results. On replay return cached data before refresh. Suppress revoked assets immediately.
- **Provider policy.** Respect the [MusicBrainz API](https://musicbrainz.org/doc/MusicBrainz_API) identification and shared one-call-per-second ceiling. Use [Cover Art Archive release entries](https://musicbrainz.org/doc/Cover_Art_Archive/API) for image roles. Assess permitted use separately. Follow the existing source register and the [provider rights](provider-rights.md) decision. Prefer official credits, liner notes, label campaigns and attributable dated interviews. Keep search snippets as leads. Local plain/LRC first. Do not archive lyrics, photos or articles without a permitted use.
- **Failure policy.** Honor Retry-After and bounded exponential backoff with jitter. Negative cache a confirmed absence separately from errors. Keep last permitted data through a transient failure. Provide enrichment opt-out, storage limits and eviction by cost. Keep audio, credentials, paths and listening history out of provider queries.

### Example read model

A proposed versioned read-only album snapshot returns a local subject key, revision, optional recording key and five independent card statuses. Validate identifiers and reuse the Host allowlist. No raw provider response reaches the UI.

```json
{"revision":17,"ready":3,"eligible":5,"cards":{"info":{"availability":"partial","work":"refreshing","updatedAt":"2026-12-19T02:15:00Z"},"lyrics":{"availability":"missing","work":"retry_wait","reason":"provider_busy","retryAt":"2026-12-19T02:25:00Z"}}}
```

Availability is ready, partial, missing, restricted or needs review. Work is idle, queued, fetching, refreshing, retry wait, failed or disabled. Only ready eligible cards count. Album itself is local. Example copy is “3 of 5 ready · Checking credits”. Show last successful check and retry timing on expansion. Avoid false percentages and repeated screen-reader announcements. Use ETag with visible-only polling at 3, 10 then 30 seconds, stop on terminal state and ignore mismatched generations. Prove A → B → A, replay after restart, and partial content during outages.

## Buffering investigation

The server resolves metadata before fetching the media part and clears its upstream timeout when response headers arrive. The body can still stall. Web preloads a successor. Native uses Expo playlist status. These are investigation points, not a diagnosis. Start at server.mjs, public/browser-playback.js and apps/listener/src/useTransport.web.ts and useTransport.ts.

```mermaid
flowchart TD
  Play[Play intent] --> First[Headers, first byte, first advancing media clock]
  First --> Playing[Playing]
  Playing --> Gap{No progress}
  Gap -->|Pause, seek or OS interruption| Separate[Record separately]
  Gap -->|Waiting with playback intent| Stall[Capture buffer, errors and concurrent load]
  Stall -->|Recovers naturally| Playing
  Stall -->|Transient failure| Retry[Back off with same generation and position]
  Retry -->|Still intended| Playing
  Retry -->|Pause or new selection| Cancel[Cancel pending work]
  Stall -->|Unsupported or exhausted| Choice[Retry or next with reason]
```

Use [waiting](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/waiting_event) and the [buffered range](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/buffered) containing the playhead, never the end of an unrelated range. [Android Media3 analytics](https://developer.android.com/media/media3/exoplayer/analytics) distinguishes startup, seek and rebuffering. Verify which [Expo Audio](https://docs.expo.dev/versions/latest/sdk/audio/) playlist fields are exposed on the installed SDK. Unavailable metrics remain unknown. Validate partial transfers against [HTTP range semantics](https://www.rfc-editor.org/rfc/rfc9110.html#section-14).

- Per run record anonymized build and platform, monotonic intent, headers, first byte, first clock advance, seek settlement, stall count and total, contiguous buffer, handoff gap, retries, media errors and enrichment activity. Keep 200 events locally with clear and opt-in redacted export via [#59](https://github.com/luandev/sleeve-app/issues/59).
- Compare audio alone, then visuals, then cards, then background workers. Use identical synthetic files and network traces. Run at least 30 cold and warm starts per profile plus a 30-minute queue. Include slow headers, mid-body gaps, 206/416, radio loss, skip during retry and hidden tabs. Report sample count, median and p95. Rebuffer ratio is unintended stall duration divided by playing plus stalled time, excluding startup, pauses and seeks.
- Proposed healthy-profile gate is zero unexpected stalls, duplicate playback or lost queue position, and no more than 100 ms added p95 startup versus the same player with enrichment disabled. Treat this as a proposed regression tolerance pending baseline data. For degraded runs compare recovery and stalls, not an impossible zero-outage promise. Clock progress alone cannot prove audible gaplessness. Require physical-device and output evidence separately. Measured budget decisions are in [playback budgets](playback-budgets.md).

## Discovery sign-off

Confirm pin lifetime, opt-in rotation speed, release window, provider retention and startup tolerance with a listener and measured runs. Preserve the option to disable workers, live hints and motion independently. No automatic changes to an installation are part of this plan.
