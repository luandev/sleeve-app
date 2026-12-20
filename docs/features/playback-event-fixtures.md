# Playback event fixtures

Proposed synthetic timelines for [#89](https://github.com/luandev/sleeve-app/issues/89). These fixtures give [#70](https://github.com/luandev/sleeve-app/issues/70) invented event traces for stall accounting. They are not production measurements, a stall detector, or device evidence.

Each case lists monotonic event times in milliseconds, play intent, and an advancing playhead. A test-only fake clock replays the trace. Stall accounting starts and ends only when the playhead actually advances. Repeated `waiting` signals during one gap count as one incident. A `progress` event that keeps the same playhead leaves the open incident running. Pause and the seek window count zero incidents. Seek keeps the previous play or pause intent, so a later wait after playback resumes can still count, and a seek while paused stays paused. An interrupted wait ends as cancelled.

```mermaid
flowchart LR
  A[Invented inputs] --> B[Validate case structure and invariants]
  B -->|Valid| C[Examples for parent #70]
  B -->|Invalid| D[Fail with case name]
  C --> E[Fake clock replay]
  E -->|Repeated waiting then advancing progress| F[One resumed incident]
  E -->|Progress with the same playhead| F
  E -->|Pause or seek window| G[Zero incidents]
  E -->|Seek then later wait| I[Later stall counted]
  E -->|Seek while paused| G
  E -->|Skip during wait| H[Cancelled incident]
```

## Scope

The fixture file is `tests/fixtures/playback-events.json`. The check is `node --test tests/playback-events-fixtures.test.mjs`. The check validates names, units, monotonic times, expected incidents and the negative cases. It does not import playback runtime code.

Startup waits before the first advancing playhead stay outside stall counts, including a wait after `playing` while the playhead is still 0. A stall ends only when the playhead moves forward. Pause, the seek window and skip remain separate from a recovered rebuffer. Seek does not replace play or pause intent. These traces do not prove audible continuity, native buffering or a healthy-stream tolerance. Stall duration and ratio arithmetic lives in [playback ratio fixtures](playback-ratio.md). Production measurement lives in [playback measurement](playback-measure.md).
