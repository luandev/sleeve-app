# Sleeve roadmap

Updated 18 December 2026. This document owns product scope and sequencing. Issues own implementation acceptance. Planned work is not shipped behavior. Builds and releases are independent of any installation: local web and Android tests drive development, and operators check releases and update their own servers manually.

```mermaid
flowchart LR
  S[Sleeve roadmap] --> FIRST[First: portable testing and releases]
  FIRST --> W[Local web and synthetic API journeys]
  FIRST --> A[Android build and platform evidence]
  FIRST --> R[Tested artifacts, notes and prereleases]
  R --> O[Independent manual operator installation]
  S --> AUDIO[Reliable listening and advanced controls]
  AUDIO --> T[Transport, cancellation and background continuity]
  AUDIO --> EQ[Volume, EQ, presets and sleep]
  S --> DISC[Discovery and digital sleeve]
  DISC --> L[Library search, refresh and recommendations]
  DISC --> M[Edition identity, sourced context, artwork and lyrics]
  S --> UI[Interface contracts, accessible themes and motion]
  UI --> EX[Library Explorer]
  S --> CONF[Performance, privacy and stable evidence]
  S --> LATER[Optional Radio Mode and driving visuals]
```

## Product principles

- Album order, edition identity, intended dynamics and explicit listener choices are first-class. Preserve approved A mappings and saved crossfade choices.
- Audible playback and OS integration belong to the persistent root audio provider. Navigation, enrichment, themes and visuals must not schedule or stop playback.
- Measured music features drive visuals. Do not fabricate beats, BPM, genres, facts or unavailable capability claims.
- Keep credentials server-side and preserve fixed read-only API routes and Host validation. Personal state stays local unless a separate authenticated-write design is accepted.
- Keep touch targets at least 44px, with keyboard/list/grid alternatives, large-text support and reduced motion.
- Local web is the primary development baseline. Android is the mobile evaluation target. Compilation, emulator behavior and physical-device evidence are distinct; other adapters may remain in source without a release-readiness claim.

## Milestone tree and ownership

| Milestone | Outcome and existing stories |
|---|---|
| 10 — Portable testing and automated releases | Channel gates #50, browser fixtures #51, generic exact-image publication #48/#23, build identity #49, prerelease preparation #65/#37; agent rules/review #35/#36 |
| 1 — Reliable listening | Architecture #1, music-to-visual bridge #2, OS/background behavior #3/#54, crossfade #4, failure recovery #7/#52/#53 |
| 11 — Advanced audio controls | Capability contract #46, Listening panel #47, EQ/headroom #5/#63, loudness/source/sleep #6/#64 |
| 4 — Listener continuity | Session recovery #17, finite-library discovery #18/#57, bounded query/refresh #19/#55/#56, preferences #20 |
| 2 — Digital sleeve | Identity #8, provider broker #9, sourced context #10, artwork #11, permitted lyrics #12 |
| 9 — Interface discovery | Component/state inventory #40/#62 and prototype validation #41; recorded principles #38/#39 remain design decisions, not shipped UI |
| 3 — Components, themes and motion | Tokens #13/#42, shared components #14, accessibility #15 and motion recipes #43–#45 |
| 7 — Library Explorer | Genre cloud #27, artist-grouped discovery #28, accessibility/performance #29 and umbrella #16 |
| 5 — Release confidence | Memory #22/#60, measured soak/device evidence #61, generic setup/privacy/diagnostics #24/#58/#59 and release tracker #26 |
| 6 — Radio Mode | Station architecture #30, validated curation #31, OS joining #32, recovery #33 and sourced inserts #25 |
| 8 — Optional driving visuals | Inspect and prototype the read-only feature bridge #34 |

Installation-target and remote update-request stories are withdrawn. They are not generic release acceptance and must not be reimplemented in this repository. Historical operational proof is not a product feature or test fixture; private operator runbooks remain external.

## Dependencies and priorities

P0 blocks the applicable next release channel, P1 is core product scope and P2 is optional. No dates or automatic contributor assignments are promised. Parent issues own acceptance and are not dependencies on their own children.

1. Establish synthetic browser/API fixtures and channel-specific evidence without requiring unfinished native features for every web test release.
2. Build a candidate once, smoke it in isolation and publish that same artifact with source identity. No machine is contacted after publication.
3. Prepare deterministic prerelease versions/curated notes, serialized idempotent publication and recovery from partial writes. Failed, missing, cancelled or stale evidence blocks the relevant channel.
4. Resolve audio architecture before native DSP/OS guarantees. Audio overlap does not wait for visual analysis; both integrate through a clocked bounded contract.
5. Separate basic library querying from measured-feature enrichment and ranking. Identity precedes edition-specific sourced context.
6. Component contracts precede runtime components and motion recipes. Measure performance early rather than making all UI completion a prerequisite to baseline measurement.

## Stable readiness

Stable 1.0 still requires accepted product scope, reliable playback, bounded memory/queues, accessible controls, privacy boundaries and the applicable device evidence. Android background/lock-screen/call/route behavior requires physical tests; an export is insufficient. Do not infer long-session, codec or gapless guarantees from container smoke. Signing, store submission, paid providers, new credentials and public exposure remain explicit separate decisions.

[Development standards](docs/development.md), [Expo boundaries](docs/expo.md), [portable release flow](docs/features/automated-delivery.md) and [generic manual installation](docs/deployment.md) own their respective detail.


## Facts-first design basis — 18 December 2026

The owner reduced immediate enrichment to [concise sourced facts through an API](docs/features/album-facts-api.md). The [album biography vision](docs/features/album-biography.md) remains long-term. First establish the response contract and evaluate design with explicitly curated public examples; automated provider collection, private-edition matching and narrative generation are separate later slices. No provider accounts or deployment are implied.

### Listening room refinement · 19 December 2026

The [cross-milestone sequence](docs/features/listening-delivery.md) maps the proposed album cards, uninterrupted playback investigation, interface validation and design system implementation to their GitHub acceptance owners.

The [v1.0 release plan](docs/v1-release.md) owns the ordered task graph, stage entry evidence and rollback gates. The new acceptance checks supplement the original issue requirements.
