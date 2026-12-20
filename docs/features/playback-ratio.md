# Playback ratio fixtures

Synthetic stall-duration and ratio examples for [#107](https://github.com/luandev/sleeve-app/issues/107). These fixtures give [#70](https://github.com/luandev/sleeve-app/issues/70) invented arithmetic from the merged [playback event fixtures](playback-event-fixtures.md). They are not production measurements, a stall detector, or device evidence.

Rebuffer ratio is unintended stall duration divided by playing plus stalled time, excluding startup, pauses and seeks. A zero denominator returns unknown.

```mermaid
flowchart TD
  A["The merged playback timelines plus a zero-duration session"] --> B{"Positive playing plus stalled time?"}
  B -->|Yes| C["Compute one stall and ratio"]
  B -->|No| D["Return unknown"]
  Startup[Startup, pause or seek] --> Exclude[Exclude from stall and playing time]
  Exclude --> B
  Recover[Changed recovery time] --> Fail[Expected ratio fails]
```

## Cases

The fixture file is `tests/fixtures/playback-ratio.json`. The check is `node --test tests/playback-ratio.test.mjs`. The check reuses `tests/fixtures/playback-events.json`. Two waits and one recovery stall 750 ms. With 2250 ms playing, the ratio is 25%. Startup, pause and seek contribute zero stall. A zero-duration session returns unknown. A changed recovery time must fail the expected ratio. A deliberately mutated expected field must fail, then the original fixture is restored.

| Case | Input | Expected |
| --- | --- | --- |
| repeated-waiting-ratio | `repeated-waiting` timeline, 2250 ms playing | 750 ms stalled, 25% |
| startup-excluded | `initial-load` timeline | 0 ms stalled |
| pause-excluded | `pause` timeline | 0 ms stalled |
| seek-excluded | `seek` timeline | 0 ms stalled |
| zero-duration | empty session | unknown |

## Limits

These checks are fixture evidence only. Parent #70 stays open and still owns production measurement, redaction and platform baselines. These traces do not prove audible continuity, native buffering or a healthy-stream tolerance.
