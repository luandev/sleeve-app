# Interface discovery and component strategy

Discovery decisions established in this conversation are recorded below as completed decisions, not shipped features or validated user research.

## Established decisions

- Album listening is primary; persistent transport owns audio independently of navigation and visuals.
- The expressive fluid uses music, genre materials and artwork-derived track palettes while readable controls stay on stable surfaces.
- A minimal mobile-first listening surface reveals powerful controls progressively; touch, mouse, keyboard and remote need equivalent actions.
- Discovery includes artist-grouped album cards, a 2D genre explorer and artist-diverse suggestions; Radio Mode and Infinite Driving are separate future experiences.

## Remaining discovery

Inventory actual journeys and decide which components deserve to exist before building a generic kit. Candidate families are RecordStage/Transport/TrackRow; ArtistCard/AlbumGrid/GenreMap/FilterBar; ConnectionCard/ContextSheet; and Studio controls. Confirm their responsibilities, frequency, hierarchy, state transitions and responsive composition. Decide which interactions reduce effort versus merely add spectacle. Produce annotated screen flows, state matrices and component contracts, with actual usability evidence distinguished from design judgement.

The consolidated inventory is [component and state inventory](component-inventory.md). Journey maps stay in [listening return paths](listening-return-paths.md), [album card states](album-card-states.md), [library search journey](library-search-journey.md), [volume and recovery wireframes](volume-recovery-wireframes.md) and [first intentional Play fixtures](first-play.md). Prototype findings stay with #62 and #41.

```mermaid
flowchart LR
  V[Established listening vision] --> J[Inventory real listener journeys]
  J --> C[Purpose-built component map]
  C --> S[State and interaction contracts]
  S --> P[Prototype key flows across inputs]
  P --> E[Usability evidence and revisions]
  E --> D[Token and motion implementation backlog]
```

Exit: a traceable component inventory linked to listener jobs, diagrams for core journeys, a state/input matrix, and measured prototype findings. The inventory and state/input matrix are recorded. Measured prototype findings remain later work. Existing discussion is discovery input, not a substitute for usability testing. [Design-system authority](../design-system.md) owns implementation standards.
