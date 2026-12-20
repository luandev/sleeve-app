# Stream delivery

Delivery record for [#71](https://github.com/luandev/sleeve-app/issues/71). Range fixtures stay in [stream range fixtures](stream-ranges.md). Measurement stays in [playback measurement](playback-measure.md). Budgets stay in [playback budgets](playback-budgets.md). Parent [#69](https://github.com/luandev/sleeve-app/issues/69) stays open.

```mermaid
flowchart TD
  N0["Stream request"] --> N1["Verify range and part"]
  N1 --> N2["Observe delivery"]
  N2 --> N3["Prioritize current audio"]
  N3 --> N4["Prepared successor or safe transition"]
  N2 -->|Missing or interrupted| F["Keep playback independent and expose a safe state"]
  Pressure["Slow body or competing artwork"] --> N3
  Header["Header timeout"] --> F
  Idle["Body idle with no progress"] --> F
  Cancel["Client cancel or superseded read"] --> Abort["Abort upstream and drop the reader"]
```

## Implemented behavior

`server.mjs` still accepts only `bytes=` ranges, selects the first media part, and copies length, Content-Range and Accept-Ranges. Full responses, valid partial content, ignored upstream ranges and 416 stay intact. At most two audio readers run at once. A third request aborts the oldest reader. Client close, a superseded read and a body idle timeout abort the upstream fetch. A header timeout fails before any body byte. Artwork waits up to 250 ms while an audio reader is active, then continues so covers still load.

The Expo web queue prefetches at most one successor, and only after the current element can advance (`readyState >= 3`). Overlap still starts only when the successor has advanced far enough to play. Hidden pages keep the existing sequential handoff. Native playlist playback is unchanged.

## Measurements

Reproduce with `node scripts/measure-stream-delivery.mjs after`. The recorded run is `tests/fixtures/stream-delivery-run.json`. The synthetic source is `0123456789`. Headers wait 80 ms, the body pauses 40 ms after four bytes, and artwork waits 40 ms. Times are milliseconds on the local clock.

| Trace | Before first byte | After first byte | Before complete | After complete |
| --- | --- | --- | --- | --- |
| Healthy stream, no competitor | 108 | 108 | 142 | 143 |
| Stream with competing artwork | 86 | 89 | 126 | 129 |
| Competing artwork | 43 | 169 | — | — |

Healthy first-byte stayed 108 ms, so the change did not shift delay onto initial Play. Competing artwork first byte rose from 43 ms to 169 ms because artwork now waits while the audio reader is active. After the competing run, stale readers were 0.

The earlier matched browser budget run remains the playback baseline in [playback budgets](playback-budgets.md): healthy enrichment-on cold p95 stayed within 100 ms of enrichment-off. This delivery change does not retune those clock budgets.

## Verification

Run `node --test tests/stream-delivery.test.mjs` and `node --experimental-strip-types --test apps/listener/tests/web-queue.test.mjs`. The delivery check covers full, partial, ignored and 416 ranges, header timeout, body idle, cancel, superseded readers, deferred artwork and a missing track. The queue check keeps successor prefetch behind a current clock that can advance.

## Limits

These checks are synthetic HTTP and adapter evidence. They do not prove audible continuity, native compilation, Android install or physical-device playback. Captured output was not recorded. Enrichment workers beyond artwork deferral stay with #73. Continuity plus enrichment evidence stays with #78. Recovery stays with #52. Queue cancellation stays with #53.
