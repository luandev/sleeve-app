# Library Explorer — proposed v1.0 feature

Status: planned, not implemented. A dedicated Library Explorer milestone owns this work. This 2D direction supersedes the earlier 3D/orbit genre-space proposal; the player and music-reactive fluid remain independent. The junior search and selection journey is [library search journey](library-search-journey.md).

## Experience

Open Explore to see a readable 2D cloud of genres in your collection. Pan and zoom the map; tap a genre to reveal subgenres, related genres and matching records. Genre size reflects unique matching album counts; proximity and edges express observed shared album tags, not an invented universal genre taxonomy. Explain the relationship on selection. Multi-tag albums can appear in multiple genres without being counted twice within a result set. Unknown genres stay discoverable in an Untagged group.

Selecting a genre opens an album panel: artist-grouped cards by default, with an all-albums grid, search and combined genre, mood, decade/release-date filters. Unknown metadata stays explicit. Switching genre replaces that selection; adding another filter is deliberate and its AND/OR rule is visible. Breadcrumbs, selected chips, result counts, Back and Reset make navigation reversible. Opening artwork or browsing never changes music. An explicit album Play or After this album action calls the existing transport boundary.

```mermaid
flowchart TD
  O[Open Explore] --> M[2D genre map with counts]
  M -->|Pan or zoom| M
  M -->|Select genre or subgenre| R[Album results and related genres]
  M -->|Search or accessible list| R
  R -->|Apply visible filters| F[Filtered artist cards or album grid]
  R -->|Select related genre| R
  F --> A[Inspect album and edition]
  A -->|Explicit Play or After this album| T[Persistent transport command]
  F -->|Back| R
  R -->|Reset or clear selection| M
  M -->|Reduced motion or renderer unavailable| L[Equivalent genre list and album grid]
  L --> R
  M -. independent lifecycle .-> P[Existing playback and music-reactive fluid continue]
```

## Interaction and delivery gates

- Touch: drag to pan, pinch to zoom, tap to select; suppress taps after drags. Provide visible zoom/reset buttons so pinch is optional. Mouse supports drag, wheel zoom and click. Hover previews have equivalent focus/tap access.
- Keyboard, screen reader and TV remote: deterministic navigation, named genre controls with counts/selection, obvious focus and an equivalent searchable list/grid. No graph-only action; use 48-logical-pixel targets and accommodate large text.
- Keep genre positions stable across selection and filter changes. Save viewport and selection when returning from an album. Labels avoid overlap through bounded detail; never require a continuously settling physics layout to select a node.
- Derive graph relationships from indexed tags with provenance. Normalize spelling/case through reversible mappings, preserve raw tags, and distinguish missing mood/BPM from measured values. Partial index/loading, empty results, errors and retry have explicit states.
- Bound visible nodes/edges, layout computation and artwork decoding. Cache layout by catalog revision, cancel stale requests, pause rendering offscreen and provide a low-power fallback. Reuse the v1 artwork budget and performance release gate; benchmark minimum supported physical devices without audio dropouts.
- Evidence: deterministic graph/count/filter fixtures; interaction tests for pan-versus-select and back/reset; touch, keyboard, screen-reader and remote journeys; large-catalog and concurrent-playback traces. Viewport emulation is not physical-device proof.

The [v1 plan](../../plan.md) links milestones and stories. [Design-system standards](../design-system.md) own shared input/motion tokens; [development standards](../development.md) own the diagram and review lifecycle. Choose a graph/rendering library only after the bounded mobile prototype is measured.
