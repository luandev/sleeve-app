# Listening room delivery sequence

Planning snapshot, 19 December 2026. [Release tracker [#26](https://github.com/luandev/sleeve-app/issues/26)](https://github.com/luandev/sleeve-app/issues/26) owns scope. The three linked reviews separate proposed behavior, inspection findings and acceptance evidence.

## Start here

| Workstream | First task | Deliverable before moving on |
| --- | --- | --- |
| [Audio and album cards](album-cards.md) | [#70](https://github.com/luandev/sleeve-app/issues/70) alongside [#8](https://github.com/luandev/sleeve-app/issues/8) | Reproducible stall timeline, subject model and intentionally ambiguous fixtures. Stall traces: [playback event fixtures](playback-event-fixtures.md). Stall ratio: [playback ratio fixtures](playback-ratio.md). Measurement: [playback measurement](playback-measure.md). Diagnostic canaries: [diagnostic canary fixtures](diagnostic-canaries.md). Budgets: [playback budgets](playback-budgets.md). Stream ranges: [stream range fixtures](stream-ranges.md). Stream delivery: [stream delivery](stream-delivery.md). Queue generations: [queue generation fixtures](queue-generations.md). Production cancellation: [queue cancellation](queue-cancellation.md). Playback recovery: [playback recovery](playback-recovery.md). Edition cases: [edition case fixtures](edition-case-fixtures.md). Edition conflicts: [edition conflict fixtures](edition-conflicts.md). Edition identity: [edition identity](edition-identity.md). Provider rights: [provider rights](provider-rights.md). Cache traces: [cache event fixtures](cache-event-fixtures.md). Schema recovery: [schema recovery fixtures](schema-recovery.md). Research contract: [research contract](research-contract.md). Evidence store: [evidence store](evidence-store.md). Card status: [card status fixtures](card-status-fixtures.md). Lyrics cues: [lyrics cue fixtures](lyrics-cues-fixtures.md). File facts: [file facts fixtures](file-facts-fixtures.md) |
| [UI and UX](listening-ux-review.md) | [#84](https://github.com/luandev/sleeve-app/issues/84) and [#85](https://github.com/luandev/sleeve-app/issues/85) | Listening and card journeys with focus paths, empty states and interruption behavior. Return paths: [listening return paths](listening-return-paths.md). First Play: [first intentional Play fixtures](first-play.md). Card states: [album card states](album-card-states.md). Search journey: [library search journey](library-search-journey.md). Volume wireframes: [volume and recovery wireframes](volume-recovery-wireframes.md). Inventory: [component and state inventory](component-inventory.md) |
| [Design system](design-implementation-review.md) | [#79](https://github.com/luandev/sleeve-app/issues/79) and [#83](https://github.com/luandev/sleeve-app/issues/83) | Contrast-tested role pairs and a fixture gallery with no live dependencies. Role mapping: [semantic role contrast](semantic-role-contrast.md). Alias fixtures: [semantic alias and fallback fixtures](role-fallback.md). Tokens: [versioned design tokens](design-tokens.md). Resolution: [static token resolution](token-resolution.md). Motion policy: [reduced-motion policy fixtures](motion-policy.md). Live policy: [live reduced-motion policy](live-motion-policy.md) |

These are parallel starting points. The first integration uses one real listening room with Album and Info, a reachable transport and an asynchronous status indicator. Verify the active player survives interaction. Introduce remaining destinations as their data contracts and empty states are ready. Global rollout waits for the six-card experience and playback checks.

```mermaid
flowchart TD
  UX[9 Discovery and prototype] --> DS[3 Semantic controls and motion]
  UX --> Album[2 Album information]
  Audio[1 Reliability and diagnostics] --> Album
  Continuity[4 Preferences and change detection] --> Album
  DS --> Album
  DS --> Listening[11 Advanced audio controls]
  DS --> Browse[7 Library Explorer]
  Album --> Verify[5 Device and performance evidence]
  Listening --> Verify
  Browse --> Verify
  CI[10 Portable test infrastructure] --> Verify
```

## Milestone audit

Reviewed all 11 open milestones. After adding six junior fixture tasks, 89 open issues have milestone assignments. The [release queue](../v1-release.md) includes 83 for v1.0 and six follow-ons. PRs are excluded from this count. The milestone numbers identify owners, not the order developers must wait for entire milestones to close.

| GitHub milestone | Responsibility and handoff |
| --- | --- |
| 1 Reliable listening | [#70](https://github.com/luandev/sleeve-app/issues/70) and [#71](https://github.com/luandev/sleeve-app/issues/71) extend [#7](https://github.com/luandev/sleeve-app/issues/7) and [#52](https://github.com/luandev/sleeve-app/issues/52)–[#54](https://github.com/luandev/sleeve-app/issues/54). Establish metrics before tuning. Stream-range fixtures: [stream range fixtures](stream-ranges.md). Stream delivery: [stream delivery](stream-delivery.md). [#1](https://github.com/luandev/sleeve-app/issues/1)–[#4](https://github.com/luandev/sleeve-app/issues/4) retain platform, clock and transition duties. Proposed native owner: [native audio architecture](native-audio-architecture.md). The old milestone description references 12 for advanced controls. Use 11. |
| 2 The digital sleeve | [#8](https://github.com/luandev/sleeve-app/issues/8)–[#12](https://github.com/luandev/sleeve-app/issues/12) retain identity, providers, credits, images and lyrics. [#72](https://github.com/luandev/sleeve-app/issues/72)–[#77](https://github.com/luandev/sleeve-app/issues/77) add storage, workers, status, carousel, files and editorial projection. [#69](https://github.com/luandev/sleeve-app/issues/69) coordinates discovery. |
| 3 Themeable tokens and integrated motion | [#13](https://github.com/luandev/sleeve-app/issues/13)–[#15](https://github.com/luandev/sleeve-app/issues/15) are acceptance owners. [#79](https://github.com/luandev/sleeve-app/issues/79)–[#83](https://github.com/luandev/sleeve-app/issues/83) are narrow implementation tasks. [#42](https://github.com/luandev/sleeve-app/issues/42)–[#45](https://github.com/luandev/sleeve-app/issues/45) own runtime themes, controls, loading transitions and panel choreography. |
| 4 Listener continuity | [#20](https://github.com/luandev/sleeve-app/issues/20) owns pin and preference migrations. [#56](https://github.com/luandev/sleeve-app/issues/56) supplies the new-addition cursor. [#17](https://github.com/luandev/sleeve-app/issues/17)–[#19](https://github.com/luandev/sleeve-app/issues/19), [#55](https://github.com/luandev/sleeve-app/issues/55) and [#57](https://github.com/luandev/sleeve-app/issues/57) inform resume, browsing and recommendation states. |
| 5 Release confidence | [#78](https://github.com/luandev/sleeve-app/issues/78) joins player and enrichment evidence. Coordinate [#59](https://github.com/luandev/sleeve-app/issues/59)–[#61](https://github.com/luandev/sleeve-app/issues/61) and [#26](https://github.com/luandev/sleeve-app/issues/26). No private traces in CI. Artwork budget: [artwork memory budget](artwork-memory-budget.md). |
| 6 Radio Mode | No new dependency. Narration and shared-programme controls are outside the card work. |
| 7 Library Explorer | [#16](https://github.com/luandev/sleeve-app/issues/16) and [#27](https://github.com/luandev/sleeve-app/issues/27)–[#29](https://github.com/luandev/sleeve-app/issues/29) implement the selected search, artist and map journey after [#86](https://github.com/luandev/sleeve-app/issues/86). Keep the album grid. |
| 8 Infinite Driving | Remains optional. Never block the listening room on an external visual integration. |
| 9 Interface discovery | [#40](https://github.com/luandev/sleeve-app/issues/40) inventory → [#62](https://github.com/luandev/sleeve-app/issues/62) prototype → [#41](https://github.com/luandev/sleeve-app/issues/41) validation. [#84](https://github.com/luandev/sleeve-app/issues/84)–[#88](https://github.com/luandev/sleeve-app/issues/88) supply journeys and evidence. [#69](https://github.com/luandev/sleeve-app/issues/69) adds album-card discovery. Preserve [#38](https://github.com/luandev/sleeve-app/issues/38) and [#39](https://github.com/luandev/sleeve-app/issues/39) as decisions. |
| 10 Portable tests and releases | [#49](https://github.com/luandev/sleeve-app/issues/49)–[#51](https://github.com/luandev/sleeve-app/issues/51) supply build identity, evidence separation and browser regression infrastructure. Platform status: [platform matrix](platform-matrix.md). Channel evidence fixtures: [channel proof fixtures](channel-proof.md). Channel gates: [channel evidence gates](channel-gates.md). Browser faults: [browser fault fixtures](browser-faults.md). Browser journeys: [browser listening journeys](browser-journeys.md). No release automation changes required. |
| 11 Advanced audio controls | [#46](https://github.com/luandev/sleeve-app/issues/46) governs capabilities. [#47](https://github.com/luandev/sleeve-app/issues/47) owns the production panel after [#87](https://github.com/luandev/sleeve-app/issues/87). [#6](https://github.com/luandev/sleeve-app/issues/6) and [#76](https://github.com/luandev/sleeve-app/issues/76) share file-quality semantics. Leave equalization and sleep behavior with [#5](https://github.com/luandev/sleeve-app/issues/5), [#63](https://github.com/luandev/sleeve-app/issues/63) and [#64](https://github.com/luandev/sleeve-app/issues/64). |

## Junior developer handoff

Open the corresponding issue, check its parent and check the current base. Begin with a synthetic failure case. Keep the first change to one component or one service contract and its tests. Update the owning diagram before implementation. Include a working example, a missing-data example and an interruption example. Record which tests ran and which device claims remain open. Keep the change record and PR diagram consistent with the final code. Do not make provider or playback behavior depend on the gallery.
