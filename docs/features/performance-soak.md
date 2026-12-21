# Listening performance and long sessions

Browser-reference measurement for [#61](https://github.com/luandev/sleeve-app/issues/61). It extends the [clock baseline](playback-budgets.md) and supplies the [listening room comparison](listening-room-redesign.md). [#22](https://github.com/luandev/sleeve-app/issues/22) owns the performance release decision.

```mermaid
flowchart TD
  A[Generated albums on loopback] --> B[Switch records, inspect sleeves and replay page transitions]
  B --> C[Sample media, frames, memory, queue, cache and workers]
  C --> D{Complete traces from one clean build and browser?}
  D -->|No| E[Reject comparison]
  D -->|Yes| F{Clock, queue or memory failure?}
  F -->|Yes| G[Block and isolate against the effects-off run]
  F -->|No| H[Report timing, frame limits and growth signals]
  H --> I[Hold physical and audible claims for device measurements]
```

## Reproduce

Run from a clean repository checkout with Node 22 or newer and Chromium. Set `SLEEVE_TEST_BROWSER` to the browser executable if automatic discovery fails. The runner starts a disposable loopback fixture and blocks third-party requests. No library configuration is needed.

```sh
npm --prefix e2e ci --ignore-scripts --no-audit --no-fund
node --test e2e/soak.test.mjs
node e2e/soak.mjs --duration smoke
node e2e/soak.mjs
node e2e/soak.mjs --effects visuals
node e2e/soak.mjs --effects enrichment
node e2e/soak.mjs --effects both
node e2e/soak.mjs --duration warm
node e2e/soak-report.mjs dist/soak/desktop-healthy-off-baseline.json dist/soak/desktop-healthy-visuals-baseline.json dist/soak/desktop-healthy-enrichment-baseline.json dist/soak/desktop-healthy-both-baseline.json dist/soak/desktop-healthy-off-warm.json
```

The default is a 60-second desktop run. Use `--duration warm` for 600 seconds, including one minute of warmup. Repeat the full sequence with `--viewport phone` (390 × 844) or `--viewport tablet` (768 × 1024) instead of desktop (1280 × 800). These are viewport simulations on the same headless desktop browser. The ten-second smoke checks the harness only. Repeating a profile replaces its local trace in `dist/soak/`.

- **Control.** Reduced motion keeps the fluid paused. Optional credit and card-status requests stop at a synthetic 503. Library and playback requests proceed normally.
- **Visuals.** Run the reference WebGL2 fluid with its existing configuration. The harness uses the repository's software-rendering browser configuration. The fluid status and motion button identify availability and selection.
- **Enrichment.** Let the local card and credit APIs answer. Apply the existing 40 ms delay to non-stream API requests. This includes catalog requests. The combined profile also enables visuals.
- **Network.** Use `--network impaired` to add a 400 ms stream delay. Compare to an impaired control with the same effect selection. See [playback budgets](playback-budgets.md) for 30-start statistics and the longer queue protocol.

Every 45 seconds the script cycles through five generated albums in library order. Each cycle opens and closes the sleeve, dispatches preserved-page hide/show events, and allows a 30-second WAV track to end naturally. A handoff requires another play and positive media time before the next selection. Album changes use explicit selection and Play. This exercises the page lifecycle handlers. Browser background throttling, unattended album replenishment and real OS suspensions require separate tests.

## Interpret a run

- The runner samples once a second. The review file retains checkpoints every 15 seconds for baselines and every minute for warm sessions. It compares the Git revision and SHA-256 digest of sorted public asset paths and hashes, browser version and environment. A dirty source, duplicate profile, truncated trace or mismatched identity invalidates comparison. The digest identifies web assets only.
- The startup interval starts at Play. Switch latency runs from selecting a library card through Play to the first observed positive media time. Both include browser automation time. A one-switch p95 is that one observation. Frame p95 uses nearest rank at 0.1 ms resolution with a 1,000 ms overflow bucket. Misses estimate skipped 60 Hz intervals between animation callbacks. The tier target is at most 16.7 ms p95 and under 1% missed frames. This is a scheduling proxy. GPU presentation and physical display pacing remain unmeasured.
- The [stall accountant](playback-measure.md) resets per load. Count positive-duration waits separately from zero-duration events. The runner also flags clock freezes, pauses across samples or at the end, an unresolved final wait, failed tracks, missing handoffs and incomplete timelines. A disruption produces a nonzero exit and blocks the result regardless of frame rate. A frame warning holds the visual tier. No synthetic result can approve stable playback.
- Queue depth counts visible **and hidden** track buttons in the current record list. Three tracks per fixture album are expected. The trace includes decoded artwork accounting against the [16 MiB budget](artwork-memory-budget.md), dedicated page worker counts and JavaScript heap usage from Chromium. These measurements exclude the native queue, audio worklets, server workers, native heap and GPU memory.
- Compare the minimum bytes in each successive three-minute window after warmup. Three increasing minima flag growth for investigation. Rerun the control, then one effect at a time. Avoid attributing a leak from heap deltas alone. The local review command rebuilds decisions from raw samples and writes only allowlisted comparison fields to `dist/soak/review.json`.

## Recorded synthetic evidence

[Compact traces](../../e2e/soak-reference.json) from clean revision `154a3f3b001cc0259909aafe3950491473e315ce` cover the healthy desktop profile. Thermal state, energy and audible output are unknown. These traces predate the additional terminal-wait field, which stays null. The review checks for sustained pauses and confirms advancing media after each ended event.

| Effects | Duration | Frame p95 | Missed | Switch p95 | Positive-duration waits |
| --- | --- | --- | --- | --- | --- |
| Off | 60 s | 16.7 ms | 0.139% | 229 ms | 0 |
| Visuals | 60 s | 83.3 ms | 60.733% | 602 ms | 0 |
| Enrichment | 60 s | 16.8 ms | 0.194% | 256 ms | 0 |
| Both | 60 s | 66.7 ms | 55.966% | 687 ms | 0 |
| Off | 600 s | 16.8 ms | 1.047% | 350 ms | 0 |

The warm run confirmed 13 automatic track handoffs and 13 manual switches. Decoded artwork peaked at 2,139,136 bytes and three track rows stayed mounted. Heap minima rose in three successive windows, warranting an isolated repeat. Only the short control met both frame targets. Software rendering and concurrent local builds and browser jobs limit attribution. Repeat on isolated hardware before changing quality settings.

## Device work still required

For the [platform matrix](platform-matrix.md), the minimum comparison set is a 60 Hz desktop, a lower-powered physical Android phone and a physical tablet. Record a non-identifying device class, OS version, build digest, quality tier, codec and display rate. Repeat each 60-second profile and the warm session with fixed brightness, power mode and network conditions on the same hardware. Test actual background and foreground transitions and verify controls across album boundaries.

Use an OS profiler to capture frame presentation, process memory, retained media and queue depth, worker concurrency, initial and final thermal state, charging state, elapsed time and energy use. Record independent output observations for interruptions and the timestamp of each audible failure. Missing readings stay unknown. Any audible dropout, duplicated stream, lost position or resource-budget failure blocks the affected release gate. Physical comparisons must establish energy and native memory limits before tier approval. New vinyl, glass, meter and panel effects require separate isolated comparisons when available.
