# Infinite Driving integration — proposed low-priority milestone

Status: P2 follow-on exploration, not implemented and not a v1.0 blocker. Integrate Sleeve with the owner's Infinite Driving project as an optional background visual experience. Its repository, runtime, renderer and control surface are not yet verified; inspect them before selecting an embedding or transport mechanism.

```mermaid
flowchart LR
  P[Sleeve persistent player and optional Radio Mode] --> B[Versioned read-only experience bridge]
  B --> T[Track identity and transition timing]
  B --> C[Curated artwork palette and genre material]
  B --> E[Bounded beat, energy and tempo-confidence features]
  T --> D[Infinite Driving background scene]
  C --> D
  E --> D
  U[Listener enable, intensity and reduced-motion settings] --> D
  D -->|Unavailable or disconnected| F[Keep music playing and use existing background]
```

## Proposed boundaries and acceptance

- First identify the actual project/repository and document supported platforms, process ownership, existing APIs and rendering budget. Choose iframe, local process, native view or network bridge only after evidence; do not assume a new engine or duplicate either project.
- Sleeve remains the sole audio/OS-session owner. The driving scene consumes bounded versioned events with track/session IDs, playback timestamps, palette, beat/energy and confidence; reconnect discards stale events. Do not expose Plex credentials or raw library exports.
- Translate reliable music features into subtle scene motion/lighting/material changes with smoothing and genre-aware limits. Preserve the curated track identity, reduced motion and manual intensity; no fake beat/BPM when analysis is unavailable.
- Let listeners enable/disable the scene, switch back to fluid, and retain visible accessible transport. Support album mode and, when available, Radio Mode through the same bridge rather than coupling integration to radio delivery.
- Pause background rendering when hidden, cap messages/quality and verify physical mobile performance with concurrent audio. Scene failures or renderer restarts must not stop music. Disconnect and recover to the existing background.

Deliver a measured prototype and updated architecture/interaction diagram before committing to full product support. Public deployment, a new game, and modifying the driving project's code are outside this planning task. Relevant implementation work will follow that repository's own agent rules.

[Delivery plan](../../plan.md) owns priority; [Radio Mode](radio-mode.md) describes an optional compatible source.
