# Live reduced-motion policy

Decision and implementation record for [#80](https://github.com/luandev/sleeve-app/issues/80). Fixture examples stay in [reduced-motion policy fixtures](motion-policy.md). Engine work stays with [#2](https://github.com/luandev/sleeve-app/issues/2). Parent accessibility sign-off stays with [#15](https://github.com/luandev/sleeve-app/issues/15).

One provider resolves the system preference and the listener motion setting. The room starts still while either value is unresolved. A failed or delayed preference read keeps content readable. A live reduced-motion change cancels an in-flight sheet transition, commits the final readable state, and leaves the same player and queue. Unmount releases the subscription and any pending timer.

```mermaid
flowchart TD
  A["System preference and listener motion setting"] --> B{"Motion explicitly permitted?"}
  B -->|No, unresolved, failed or reduced| C["Stay still and keep content readable"]
  B -->|Yes| D["Allow a cancellable transition"]
  D --> E["Live reduced-motion change"]
  E --> C
  C --> F["Same player, same queue, no orphan timer"]
  G["Stale preference read"] --> H["Ignore the late result"]
```

## Policy

The truth table lives in `apps/listener/src/motion-policy.mjs`. The same module is copied to `context/motion-policy.mjs` so the reduced verify tree can run the policy check. Motion is permitted only when preferences have loaded, the listener motion setting is on, and the system preference is explicitly permitted. Unresolved, unavailable, failed and reduced reads stay still. Device reduced motion takes priority over the listener setting.

| Input | Result |
| --- | --- |
| Preferences still loading | Still |
| System preference unresolved | Still |
| System preference failed or unavailable | Still |
| System reduced motion | Still |
| Listener motion setting off | Still |
| Preferences loaded, listener motion on, system permitted | Motion allowed |

`MotionPolicyProvider` exposes that resolved policy. Reveal starts visible. Action keeps press scaling only when motion is allowed. Sheets use `animationType` `none` while reduced. Atmosphere stays hidden while reduced. Selected, pressed, focus and pending states stay legible through opacity and accessibility state.

## Replay

The check is `node --test tests/live-motion-policy.test.mjs`. It uses a fake scheduler, invented player identity `player-amber` and a delayed preference read. It flips reduced motion halfway through a 220 ms sheet transition, retries a failed initial read, toggles rapidly, drops a stale async response, and unmounts with a pending timer.

Expected: readable content, zero pending callbacks, the same player, an unchanged queue, and a user pause left in place. Observed results from this Linux host are unit and listener compilation only. Physical iOS and Android motion settings are unverified here.

## Limits

This policy does not prove native sheet animation, physical-device reduced-motion switches, or engine atmosphere. Browser reference motion in `public/` stays independent. Children [#81](https://github.com/luandev/sleeve-app/issues/81), [#15](https://github.com/luandev/sleeve-app/issues/15), [#75](https://github.com/luandev/sleeve-app/issues/75) and [#141](https://github.com/luandev/sleeve-app/issues/141) stay open.
