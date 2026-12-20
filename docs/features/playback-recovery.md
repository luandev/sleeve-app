# Playback recovery

Production recovery for [#52](https://github.com/luandev/sleeve-app/issues/52). Parent [#7](https://github.com/luandev/sleeve-app/issues/7) stays open. Measurement stays in [playback measurement](playback-measure.md). Queue identity stays in [queue cancellation](queue-cancellation.md). Browser media ownership stays in [browser playback continuity](browser-playback.md).

```mermaid
flowchart TD
  Intent[Play intent] --> Detect[Detect interrupted progress]
  Detect --> Classify{Classify cause}
  Classify -->|Transient and play intent current| Retry[Bounded retry at 1 s then 3 s]
  Classify -->|Codec, permission or missing source| Terminal[Failed with Retry and Next]
  Classify -->|Playhead still advancing| Keep[Keep playback]
  Retry --> Eligible{Same generation and play intent?}
  Eligible -->|Yes| Resume[Resume the same part near the saved playhead]
  Eligible -->|No| Cancel[Cancel recovery]
  Pause[Pause, skip, stop or interruption] --> Cancel
  Retry -->|Limit or deadline| Terminal
  Terminal --> Choice[Explicit Retry or Next]
```

## Policy

The shared modules are `public/playback-recovery.js` and `apps/listener/src/playback-recovery.mjs`. Transient failures may retry twice, after 1 second and then 3 seconds, with up to 200 ms of jitter and a 12 second deadline. Codec, permission and missing-source failures never retry. A stalled network event with an advancing playhead does not restart. Pause, skip, stop and interruption cancel timers. A retry resumes only when the same generation still has play intent, and only near the saved playhead when the source is seekable.

| Class | Retry | Play intent | Result |
| --- | --- | --- | --- |
| transient network or dropped body | up to 2 | required | resume once near the saved position |
| slow data that recovers naturally | none | unchanged | keep playback |
| advancing playhead during a stall | none | unchanged | keep playback |
| codec or unsupported format | none | unchanged | failed, Retry and Next |
| permission | none | unchanged | failed, Retry and Next |
| pause, skip, stop or interruption | cancelled | off or replaced | no restart |

After the retry limit, the room stays paused at the saved position and offers Retry and Next. Explicit Retry starts a new bounded cycle. It does not loop on a codec or permission error.

## Limits

These checks are synthetic unit and adapter evidence. They do not prove audible continuity, lock-screen behavior, Android install or iOS distribution. Native compilation is not device proof. Native first-byte remains unknown. Parent #7 still owns recovery after a failed track.
