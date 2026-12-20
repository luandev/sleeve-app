# Reduced-motion policy fixtures

Proposed synthetic motion traces for [#114](https://github.com/luandev/sleeve-app/issues/114). These fixtures give [#80](https://github.com/luandev/sleeve-app/issues/80) invented startup and sheet examples. They are not a production motion policy, a player, or a device measurement. Shared live policy is recorded in [live reduced-motion policy](live-motion-policy.md).

The corpus starts with an unresolved preference. Readable content appears immediately. A reduced motion change during a sheet transition leaves one final state and zero pending animation callbacks. Repeated notifications do not restart playback and keep the same player identity. A stale animation callback cannot reopen a dismissed panel.

```mermaid
flowchart TD
  A["An unresolved preference followed by reduced motion during a sheet transition"] --> B{"Motion explicitly permitted?"}
  B -->|Yes| C["Run cancellable transition"]
  B -->|No| D["Show final state immediately"]
  S[Stale animation callback] --> K[Keep the dismissed panel closed]
```

## Scope

The fixture file is `tests/fixtures/motion-policy.json`. The check is `node --test tests/motion-policy.test.mjs`. Each case uses invented millisecond times, a fake scheduler and the player identity `player-amber`. Snapshots stay in memory. The check hashes the invented inputs before and after each replay and requires those hashes to stay unchanged. Production policy is recorded in [live reduced-motion policy](live-motion-policy.md).

A permitted sheet transition schedules one callback after 220 ms. Reduced motion or a repeated preference notification cancels that callback and commits the final readable state. Dismissing the panel cancels the callback; a later stale animation callback cannot reopen it.

## Limits

These fixtures do not prove a live reduced-motion preference, native sheet animation, or physical-device playback. Parent acceptance stays with #80.
