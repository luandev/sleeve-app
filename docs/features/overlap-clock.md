# Overlap clock fixtures

Proposed synthetic crossfade clock traces for [#111](https://github.com/luandev/sleeve-app/issues/111). These fixtures give [#4](https://github.com/luandev/sleeve-app/issues/4) invented overlap offsets after the [#89](https://github.com/luandev/sleeve-app/issues/89) playback event fixtures. They are not production playback, a measured fade, or device evidence. Parent acceptance stays with [#4](https://github.com/luandev/sleeve-app/issues/4). Seek cancellation of an active overlap stays with [queue cancellation](queue-cancellation.md).

Two ten-second synthetic tracks share a two-second overlap. The check uses integer milliseconds and samples both sides of overlap start, midpoint and end. Each sample records the outgoing offset, incoming offset and active subject. A seek outside the overlap cancels the other clock. Late callbacks cannot switch the subject back.

```mermaid
flowchart TD
  A["Two ten-second synthetic tracks with a two-second overlap"] --> B{"Time within overlap?"}
  B -->|Yes| C["Calculate both playheads"]
  B -->|No| D["Keep only active track"]
```

## Scope

The fixture file is `tests/fixtures/overlap-clock.json`. The check is `node --test tests/overlap-clock.test.mjs`. The check uses Node built-ins, invented inputs, named cases and explicit expected results. It hashes the invented inputs before and after each sample and requires those hashes to stay unchanged. Production listening stays unchanged.

| Instant | Outgoing offset | Incoming offset | Active subject |
| --- | --- | --- | --- |
| Overlap start, 8000 ms | 8000 | 0 | outgoing `amber-a` |
| Midpoint, 9000 ms | 9000 | 1000 | incoming `amber-b` |
| Overlap end, 10000 ms | ended | 2000 | incoming `amber-b` |

## Cases

Both sides of each boundary keep the expected offsets. A seek outside the overlap cancels the incoming clock. A late incoming callback cannot switch the subject back. A non-integer millisecond sample is rejected.

## Verification

Run `node --test tests/overlap-clock.test.mjs`. Mutate one expected field to prove the assertion fails, then restore it. A full checkout reads this document. The browser-image verify stage omits `docs/`, so that reduced tree skips the owning-document check. The fixture rows still run.

## Limits

These fixtures do not measure an audible crossfade, native overlap, or physical-device timing. Parent [#4](https://github.com/luandev/sleeve-app/issues/4) stays open.
