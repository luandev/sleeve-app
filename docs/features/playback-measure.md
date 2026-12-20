# Playback measurement

Production stall, startup and handoff measurement for [#70](https://github.com/luandev/sleeve-app/issues/70). The accountant replays the [playback event fixtures](playback-event-fixtures.md) and uses the [playback ratio fixtures](playback-ratio.md) for stall duration and ratio. It records monotonic request, first-byte, first-advance, seek, stall and handoff events. Missing signals stay unknown. Pause and seek stay excluded from stall counts.

The local diagnostic ring keeps 200 redacted events and a Clear action. Export stays with #59. Events never store raw URLs, file paths, tokens, audio, stable IDs or song names.

```mermaid
flowchart TD
  A["A fake timeline and real adapter observations"] --> B{"Can the incident be correlated without recording identity?"}
  B -->|Yes| C["Define monotonic request, first-byte, first-advance, seek, stall and handoff events"]
  B -->|No| D["Keep missing signals unknown"]
  Play[Play intent] --> Wait[Waiting for first progress]
  Wait --> Playing[Playing]
  Playing --> Stall[Unplanned wait]
  Stall --> Resume[Resumed or cancelled]
  Pause[Pause or seek] --> Exclude[Exclude from stall counts]
  Ring[200-event ring] --> Clear[Clear local diagnostics]
```

## Accounting

Count only waits after playback began with play intent and no seek. End a stall on advancing media time, or mark it cancelled. Repeated waiting during one gap is one incident. Startup, pause and seek contribute zero stalls. A zero playing-plus-stalled denominator returns unknown.

The stream boundary in `server.mjs` adds a monotonic timestamp and an ephemeral request generation. The browser reference, Expo web queue and native playlist observe those signals where the adapter exposes them. Web media `loadeddata` records first-byte when the element exposes it. Native first-byte remains unknown. Contiguous buffered seconds stay unknown unless the media element reports a buffered range.

## Verification

Replay `tests/fixtures/playback-events.json` and compare incident counts and durations. Run `node --test tests/playback-measure.test.mjs`. Delayed headers, body starvation, repeated waiting, seek and pause use a fake clock. Synthetic cold and warm replay of the same traces is the local baseline. Live library runs, native compilation and physical-device playback are separate evidence.

## Limits

These measurements do not prove audible continuity, a healthy-stream threshold or physical-device readiness. Budget decisions stay in [playback budgets](playback-budgets.md). The synthetic cold and warm replay is the recorded local baseline. Native first-byte and live library timings remain unknown. Byte-range and slow-read contract cases stay in [stream range fixtures](stream-ranges.md). Production delivery lives in [stream delivery](stream-delivery.md). Parent #69 stays open.
