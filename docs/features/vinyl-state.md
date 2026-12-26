# Vinyl state transitions

Pure visual model for [#210](https://github.com/luandev/sleeve-app/issues/210).
The player supplies confirmed snapshots. The model never controls playback.

```mermaid
flowchart LR
  Player[Confirmed playback snapshot] --> Match{Same displayed album?}
  Match -->|Yes| Intent[Extend, spin or coast from current position]
  Match -->|No| Return[Retract outgoing artwork]
  Return --> Latest[Reveal only latest confirmed album]
  Timer[Animation completion] --> Guard{Current token and deadline reached?}
  Guard -->|Yes| Latest
  Guard -->|No| Ignore[Ignore completion]
```

Snapshots carry increasing revisions and a confirmed album and artwork, or no
disc for Stop. Same-album track changes preserve extension. Pause coasts for
450 ms, and resume cancels that timer. A fresh playing disc extends for 360 ms.
A replacement or Stop retracts for 280 ms, keeping outgoing artwork until the
deadline and then applying the latest snapshot.

The caller supplies monotonic milliseconds. Each scheduled transition has a
token and deadline. Early or obsolete completion events and old playback
revisions leave the state unchanged. Reduced motion cancels scheduled motion
and immediately selects the current still disc or hidden state.

Run `node --experimental-strip-types --test apps/listener/tests/vinyl-state.test.mjs`.
The fake clock covers transport transitions, rapid replacement, stale events
and reduced motion. This change adds no rendered UI; renderer and device
verification remain part of the subsequent integration.
