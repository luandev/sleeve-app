# Playback event fixtures

Proposed synthetic timelines for [#89](https://github.com/luandev/sleeve-app/issues/89). These fixtures give [#70](https://github.com/luandev/sleeve-app/issues/70) invented event traces for stall accounting. They are not production measurements, a stall detector, or device evidence.

Each case lists monotonic event times in milliseconds, play intent, and an advancing playhead. A test-only fake clock replays the trace. Repeated `waiting` signals during one gap count as one incident. Pause and seek traces count zero incidents. An interrupted wait ends as cancelled.

```mermaid
flowchart LR
  A[Invented inputs] --> B[Validate case structure and invariants]
  B -->|Valid| C[Examples for parent #70]
  B -->|Invalid| D[Fail with case name]
  C --> E[Fake clock replay]
  E -->|Repeated waiting then progress| F[One resumed incident]
  E -->|Pause or seek| G[Zero incidents]
  E -->|Skip during wait| H[Cancelled incident]
```

## Scope

The fixture file is `tests/fixtures/playback-events.json`. The check is `node --test tests/playback-events-fixtures.test.mjs`. The check validates names, units, monotonic times, expected incidents and the negative cases. It does not import playback runtime code.

Startup waits before the first advancing playhead stay outside stall counts. Pause, seek and skip remain separate from a recovered rebuffer. These traces do not prove audible continuity, native buffering or a healthy-stream tolerance.
