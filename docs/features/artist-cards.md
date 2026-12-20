# Artist cards

The default library groups the currently loaded, filtered albums by normalized artist name. Existing sort order determines group and album order; distinct editions keep their individual album IDs. Missing artists stay separate rather than becoming one unrelated collection. This is name-based grouping, not authoritative artist-identity resolution.

```mermaid
flowchart TD
  L[Loaded library albums] --> F[Apply search, filters and sorting]
  F --> G[Group by normalized artist name]
  G --> C[Collapsed artist cover stack]
  C -->|Pointer hover or keyboard focus| E[Expanded album choices]
  C -->|Tap or activate header| P[Keep choices open]
  E -->|Pointer and focus leave| C
  P -->|Explicit close| C
  E --> S[Choose an album]
  P --> S
  S --> A[Existing album loading and player flow]
  F -->|Choose All albums view| V[Individual album grid]
```

Expanding a card never starts audio. The existing album selection callback starts listening only after an album is chosen. Touch users can pin choices open; keyboard focus exposes the same choices without relying on hover. The expanding list is bounded and scrollable. Motion uses the existing reduced-motion-aware reveal component.

Grouping covers the loaded catalog pages, not unseen server pages; further pages can add albums to an existing artist. Automated grouping checks and compilation do not establish physical-device interaction quality. The shared search journey across artist cards, the album grid and the map is [library search journey](library-search-journey.md).
