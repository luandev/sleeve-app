# Sleeve documentation

- [Sleeve emitter geometry](features/sleeve-emitters.md): bounded edge coordinates and outward normals for future renderer integration.

- [Session app logs](features/app-logs.md) describes global error handling and the local Settings timeline.
- [Listener regressions](features/listener-regressions.md) covers playback switching, track rows and library session state.

- [Listening room redesign](features/listening-room-redesign.md) maps hardware components, responsive navigation, audio and immersive mode to v1.0.

- [Delivery plan](../plan.md): album-first vision, sequencing and release gates.
- [Listening room delivery sequence](features/listening-delivery.md) links the milestone audit, album research, playback, design system and UI/UX reviews.
- [v1.0 release gates and ordered issue queue](v1-release.md) maps direct prerequisites and junior task selection.
- [Expo application](expo.md): setup, runtime boundaries, migration status and verification limits.
- [Design system](design-system.md): purpose-built mobile components and motion.
- [Architecture](architecture.md): current browser reference and read-only API.

Update the owning document instead of repeating its rules elsewhere. Runtime code and verification evidence decide what is shipped; plans describe future work.

- [Agent development standards](development.md): mandatory feature diagrams, issues, pull requests and release records.

- [Library Explorer proposal](features/library-explorer.md): 2D genre graph/cloud, album navigation and interaction diagram; tracked in its own v1.0 milestone.

- [Automated delivery proposal](features/automated-delivery.md): P0 solo/agent lifecycle, exact-head merge dry run, test strategy and gated release/image publication diagram.
- [Solo-developer and agent rules](features/solo-agent-rules.md): protected-main merge gate, self-review limits and agent stop conditions.
- [Radio Mode proposal](features/radio-mode.md): shared stream, adaptive LLM programme and expressive host inserts.
- [Infinite Driving proposal](features/infinite-driving.md): P2 background integration discovery and read-only bridge diagram.

- [Semantic role contrast](features/semantic-role-contrast.md): current Action, panel, note and focus pairs with a contrast fixture.
- [Style inventory fixtures](features/style-inventory.md): Action, TrackRow and Settings colors mapped to role ids or unmapped reasons.
- [Semantic alias and fallback fixtures](features/role-fallback.md): invented alias, missing-value and cycle examples.
- [Versioned design tokens](features/design-tokens.md): approved dark and readable light themes with contrast evidence.
- [Static token resolution](features/token-resolution.md): immutable theme fallback, alias cycles and unknown versions.
- [Interface discovery](features/design-discovery.md): established decisions, purposeful component mapping and validation backlog.
- [Component and state inventory](features/component-inventory.md): one owner, focus, label and recovery for each primary journey.
- [Listening prototype](features/listening-prototype.md): resettable Play, sleeve inspection, level and Back walkthroughs.
- [Listener walkthrough preparation](features/listener-walkthrough.md): synthetic session setup, neutral prompts, observation sheet and pending interaction gaps.
- [RecordStage and TrackRow](features/record-stage.md): extracted record and track rows with inspect separate from Play.
- [Gallery case fixtures](features/gallery-cases.md): invented Action and TrackRow states for the later fixture gallery.
- [Fixture gallery](features/fixture-gallery.md): opt-in synthetic gallery for Action, RecordStage, TrackRow and status examples.
- [Visual scene fixtures](features/visual-scenes.md): deterministic compact and wide screenshot scenes and timestamp masks.
- [Visual regression checks](features/visual-regression.md): reviewed compact and wide gallery frames with clipped-label and focus diffs.
- [Hardware screenshot scenes](features/hardware-scenes.md): frozen component states, paired captures and a measured clipping rejection drill.
- [Themeable token/motion proposal](features/token-motion-system.md): theme resolution, tunable interaction recipes and panel choreography.
- [Reduced-motion policy fixtures](features/motion-policy.md): invented startup, sheet cancellation and stale callback examples.
- [Live reduced-motion policy](features/live-motion-policy.md): shared still startup, live cancel and readable content.

- [Manual installation](deployment.md): generic operator guidance, with no deployment targets or machine-specific evidence.

- [Facts-first album context API](features/album-facts-api.md): immediate concise-data scope, contract and implementation boundaries.
- [Edition case fixtures](features/edition-case-fixtures.md): invented identity cases with explicit abstentions.
- [Edition conflict fixtures](features/edition-conflicts.md): invented contradictory release and recording evidence.
- [Edition identity](features/edition-identity.md): local release matching, withheld links, correction and undo.
- [Edition correction](features/edition-correction.md): listener inspect, choose, reset and local overlay persistence.
- [Provider rights](features/provider-rights.md): permitted use, unknown-rights defaults and withdrawal for each source.
- [Provider expiry fixtures](features/provider-expiry.md): Retry-After, dedupe, no-match and revoked stale refusal.
- [Metadata provider layer](features/metadata-provider.md): cached attributed lookups, rate limits and stale refusal.
- [Cache event fixtures](features/cache-event-fixtures.md): invented lease, revision and restart examples.
- [Schema recovery fixtures](features/schema-recovery.md): invented interrupted copy, replay and backup examples.
- [Research contract](features/research-contract.md): job ownership, live priority and stale-write refusal.
- [Research order fixtures](features/research-order.md): invented overnight and live research order with skip, restart and preload.
- [Credit subject fixtures](features/credit-subject.md): invented album and track credit scopes with a matched guest and a mismatched edition.
- [Resume case fixtures](features/resume-cases.md): invented paused offsets, invalid positions and missing queue items.
- [Finite trail fixtures](features/finite-trails.md): invented tiny-library recommendations with missing tags and honest empty results.
- [Accessible path fixtures](features/accessible-paths.md): invented keyboard and screen-reader cases with pending observed results.
- [Evidence store](features/evidence-store.md): versioned card evidence, crash recovery and backup refusal.
- [Channel proof fixtures](features/channel-proof.md): invented digests and channel decisions for web, native preview and stable.
- [Channel evidence gates](features/channel-gates.md): versioned web, native-preview and stable checks tied to one artifact.
- [Browser fault fixtures](features/browser-faults.md): invented timeout, missing-stream and pause-during-retry examples.
- [Browser listening journeys](features/browser-journeys.md): synthetic double-run journeys, stream recovery and sanitized failure evidence.
- [Release journey evidence](features/journey-evidence.md) records browser outcomes against the tested revision and web assets, with a deliberate failure drill.
- [Card status fixtures](features/card-status-fixtures.md): invented fetching-status copy for eligible album cards.
- [Card status](features/card-status.md): per-card availability, fetching status and late-reply refusal.
- [Lyrics cue fixtures](features/lyrics-cues-fixtures.md): invented timed syllables for seek and manual follow.
- [File facts fixtures](features/file-facts-fixtures.md): invented source, delivery and output facts for multi-part tracks.
- [Album biography vision](features/album-biography.md): long-term human-history direction, deferred while facts provide the design basis.
- [Source discovery register](research/music-data-sources.md) and [three-album pilot](research/pilots/album-biography-pilot-2026-12-18.md): provider/reuse research and measured lookup gaps.

- [Playback event fixtures](features/playback-event-fixtures.md): invented stall timelines for fake-clock accounting checks.
- [Playback ratio fixtures](features/playback-ratio.md): invented stall duration and ratio from fake time.
- [Playback measurement](features/playback-measure.md): local startup, stall and handoff diagnostics without listening identity.
- [Diagnostic canary fixtures](features/diagnostic-canaries.md): invented privacy markers, dropped fields and export ceilings.
- [Playback budgets](features/playback-budgets.md): matched startup, seek and handoff limits with pending device evidence.
- [Stream range fixtures](features/stream-ranges.md): invented byte-range, stalled-header and cancellation examples.
- [Stream delivery](features/stream-delivery.md): audio priority, slow-read timeouts and bounded successor prefetch.
- [Queue generation fixtures](features/queue-generations.md): invented late-load, Stop and stale-callback examples.
- [Queue cancellation](features/queue-cancellation.md): generation identity, Stop and bounded successor retention on both adapters.
- [Playback recovery](features/playback-recovery.md): bounded retry, pause cancellation and Retry or Next after a stream failure.
- [Browser playback continuity](features/browser-playback.md): direct media output, optional analysis, hidden-page transitions and local synthetic evidence.
- [Listening return paths](features/listening-return-paths.md): first record, room and Back paths across screen sizes.
- [Focus return fixtures](features/focus-return.md): nested Back, named opener focus and a stable Library fallback.
- [First intentional Play fixtures](features/first-play.md): invented connection states and silence until explicit selection.
- [Volume and recovery wireframes](features/volume-recovery-wireframes.md): compact and wide volume paths plus retry-then-pause.
- [First listen](features/first-listen.md) connects album context to the playing record.
- [Album card states](features/album-card-states.md): six-card destinations, pin, gallery and fetching matrix.
- [PR video evidence](features/pr-video-evidence.md) covers targeted browser journeys, capture and review for #51.
- [Library search journey](features/library-search-journey.md): one filtered query across grid, artists and map.
- [Cursor page fixtures](features/cursor-pages.md): equal titles, stable ids and expired cursors.
- [Library pages](features/library-pages.md): bounded search, stable order and load-more paging.
- [Missing album fixtures](features/missing-album.md): removed pressings, retained query and focus fallback.
- [Library refresh](features/library-refresh.md): refresh generation, bounded rescan and missing-row recovery.
- [Artwork memory budget](features/artwork-memory-budget.md): shared decoded-artwork accounting and eviction across grid, sleeve and visual extraction.
- [Platform and device evidence matrix](features/platform-matrix.md): supported, experimental and held surfaces for web, Android and iOS.
- [Audio route fixtures](features/audio-routes.md): invented interruption and route transitions where explicit pause wins.
- [Overlap clock fixtures](features/overlap-clock.md): invented crossfade offsets at overlap start, midpoint and end.
- [Native audio architecture](features/native-audio-architecture.md): proposed playlist-owner decision and blocked physical iOS/Android proof.
- [Immersive room chrome](features/immersive-chrome.md): hidden controls, one-shot focus restoration and synthetic exit/playback evidence.
