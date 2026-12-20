# Queue generation fixtures

Synthetic late-load and cancellation examples for [#108](https://github.com/luandev/sleeve-app/issues/108). These fixtures give [#53](https://github.com/luandev/sleeve-app/issues/53) invented generation traces. Production cancellation lives in [queue cancellation](queue-cancellation.md). They are not a production queue, a native adapter, or device evidence. Stall timelines stay in [playback event fixtures](playback-event-fixtures.md).

```mermaid
flowchart TD
  A["A loads slowly, B replaces it, Stop precedes both callbacks"] --> B{"Callback belongs to active generation?"}
  B -->|Yes| C[Apply current queue event]
  B -->|No| D[Discard late event]
  Stop[Stop before both callbacks] --> Empty[No item, autoplay or successor survives]
  Replace[Replay without Stop] --> Keep[Retain only B]
  LateEnd[Late ended event from A] --> Keep
```

## Cases

Each case uses symbolic ids `A`, `B` and `C`, fake time in milliseconds, and an explicit generation on every callback. Select and Stop each start a new generation. A callback applies only when its generation is still current. After Stop, no item, autoplay or successor remains. Without Stop, a late load or ended event from A leaves only B.

| Case | Replay | Expected |
| --- | --- | --- |
| current-load | A loads and completes on the current generation | A is active and play intent stays on |
| replace-retain-b | A loads slowly, B replaces it, A then B complete | Only B remains |
| late-ended-from-a | A ends after B is current | B stays; the queue does not advance |
| stop-a-then-b | Stop precedes A then B callbacks | Empty queue, no autoplay, no successor |
| stop-b-then-a | Stop precedes B then A callbacks | Empty queue, no autoplay, no successor |
| stale-generation | A callback carries a deliberately stale generation | Discard the late event |

## Scope

The fixture file is `tests/fixtures/queue-generations.json`. The check is `node --test tests/queue-generations.test.mjs`. The check validates names, units, monotonic times, generations and expected results. A deliberately mutated expected field must fail, then the original fixture is restored. The check does not import playback runtime code.

These traces do not prove audible continuity, lock-screen behavior, Android install or iOS distribution. Parent #53 still owns cancellation on both adapters.
