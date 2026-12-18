# Themeable token and motion system — proposed implementation

Build components selected by [interface discovery](design-discovery.md), rather than starting with a catalogue of generic controls. Status: planned; existing initial tokens and reveal animations are a baseline, not completion.

## Token contract

Maintain one typed, validated source: primitive values, semantic roles, then component aliases. Themes resolve surface/ink/accent/focus, type, spacing, shape and elevation. Motion resolves durations, delays, easing, spring stiffness/damping/mass, travel, scale/squash, opacity, stagger and gesture thresholds. Define units, ranges, inheritance and version/migration policy. Token overrides are bounded; invalid values fall back predictably. Runtime theme changes preserve component state and never recreate the audio service. Artwork pigments affect atmosphere within readable contrast constraints.

## Purposeful interaction recipes

| Recipe | Intended use and behavior |
|---|---|
| Toggle squash | Brief compress/rebound on actual toggle change; selected state remains clear without animation |
| Tap pill glide | Shared selection indicator moves between tabs/filter options without moving hit targets |
| Button to progress | Async action becomes pending/progress/success/error with stable geometry, truthful progress and retry/cancel where appropriate |
| Search expand | Search affordance expands with explicit focus, predictable clear/cancel and restored focus on collapse |
| Skeleton handoff | Stable reserved content geometry transitions from loading to real content; no invented data, needless flashing or endless shimmer |
| Panel open/close | Interruptible sheets/panels preserve focus, scroll and selection; dismissal restores focus and never interrupts playback |

Every recipe has touch, keyboard and remote equivalents, semantic selected/busy/expanded states, disabled/error/cancel handling, rapid-input cancellation and reduced-motion alternatives. Tune timing and spring feel in a live gallery, not per-screen constants. Interaction motion should feel immediate and satisfying, never delay access or completion. Progress uses real completion signals; indeterminate states are explicit.

```mermaid
flowchart LR
  I[Discovered component and state contracts] --> T[Validated semantic and component tokens]
  H[Theme and motion preferences] --> T
  T --> R[Shared interruptible motion recipes]
  R --> C[Purpose-built components and panels]
  C --> G[Live gallery with tuning and all states]
  G --> V[Accessibility, visual and performance evidence]
  V --> I
  A[Persistent audio service] -. independent of theme and animation .-> C
```

## Delivery gates

Prove at least two contrasting readable themes, runtime switching, token override/reset and invalid-value handling. Gallery scenarios cover long text, missing art, large text, loading/error/offline, reduced motion and interrupted/reversed transitions. Profile animation and layout on supported physical mobile devices alongside playing music; prefer compositor/native-driven transforms and avoid unbounded layout or JS-frame dependencies. Choose animation dependencies only after checking installed Expo/RN compatibility. Screen-reader state announcements do not repeat per frame. Document recipe semantics and token ownership in the [design-system authority](../design-system.md), linking this proposal rather than copying it.
