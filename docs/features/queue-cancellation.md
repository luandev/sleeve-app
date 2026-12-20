# Queue cancellation

Production cancellation for [#53](https://github.com/luandev/sleeve-app/issues/53). Parent [#7](https://github.com/luandev/sleeve-app/issues/7) stays open. Invented generation traces stay in [queue generation fixtures](queue-generations.md). Browser media ownership stays in [browser playback continuity](browser-playback.md).

```mermaid
flowchart TD
  Delayed["Delayed load, append and ended events"] --> Current{"Is the generation current and still wanted?"}
  Current -->|Yes| Table["Apply the current state: idle, preparing, playing, paused, seeking, overlap, retry or stopped"]
  Current -->|No| Drop["Reject stale completions after Stop and keep one owner, one successor and no cancelled work"]
  Stop[Stop or a new selection] --> Drop
  Cancel[Cancel a planned successor] --> Drop
```

## State table

The session modules are `apps/listener/src/queue-session.mjs` and `public/queue-session.js`. Select, append, successor cancel and Stop each keep one generation. A late load, append or ended callback applies only when that generation is still current and the session is not stopped. The Expo player takes that generation before the album fetch, and the browser reference does the same in `loadRecord`. Both adapters expose Stop, ignore a completion whose generation has changed, and drop an in-flight successor append when that successor is cancelled. Pause during preparation keeps the later commit paused. Queue advancement stays on media ended events, not on a UI render loop.

| State | Play intent | Queue | Late completion |
| --- | --- | --- | --- |
| idle | off | empty | ignored |
| preparing | on | previous owner until the current load commits | ignored if generation changed |
| playing | on | current owner, at most one successor album | ignored if generation changed |
| paused | off | retained | ignored; pause does not resume |
| seeking | unchanged | retained | seek cancels overlap |
| overlap | on | current and incoming sources | stale ended events cannot advance |
| retry | on until pause or Stop | retained | a late Play cannot override pause or Stop |
| stopped | off | empty | no item, autoplay or successor survives |

A planned successor is one album after the current owner. Cancelling that successor bumps the generation so its in-flight append cannot return. Retained entries stay bounded to the current album plus one successor.

## Limits

These checks are synthetic unit and adapter evidence. They do not prove audible continuity, lock-screen behavior, Android install or iOS distribution. Native compilation is not device proof. Recovery after a stream failure lives in [playback recovery](playback-recovery.md). Parent #7 still owns recovery after a failed track. Invented overlap offsets stay in the [overlap clock fixtures](overlap-clock.md).
