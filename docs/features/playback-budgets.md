# Playback budgets

Decision record for [#112](https://github.com/luandev/sleeve-app/issues/112). Measurement stays in [playback measurement](playback-measure.md). The album plan in [album cards](album-cards.md) owns the proposed healthy-profile tolerance that this baseline decides. Parent [#71](https://github.com/luandev/sleeve-app/issues/71) stays open. Delivery tuning lives in [stream delivery](stream-delivery.md).

```mermaid
flowchart TD
  A["Matched cold and warm baselines under healthy and impaired profiles"] --> B{"Enough matched samples within approved limits?"}
  B -->|Yes| C["Accept measured profile"]
  B -->|No| D["Hold regression or incomplete profile"]
  Device["Missing device measurement"] --> D
  Clock["Clock progress without captured output"] --> Pending["Audible gap stays pending"]
```

## Method

Quantile method is nearest-rank. Each supported surface records 30 cold and 30 warm starts under healthy and impaired profiles, with enrichment off and on. Cold starts use a fresh browser context. Warm starts pause, seek to the start and play again in the same context. Impaired streams delay 400 ms. Enrichment-on delays non-stream API responses by 40 ms. The 30-minute queue uses the browser reference, healthy profile and enrichment off, polling the media clock once per second.

Clock is `performance.now`. Captured output was not recorded, so audible gap evidence stays pending. Device class is linux-x64-headless-chromium. The measured revision is `56c44c76c1397a904651e7048b4ee73a1291d406`. Reproduce with Playwright Chromium and `node e2e/measure-budgets.mjs`. The recorded run is `tests/fixtures/playback-budget-run.json`. The decision check is `node --test tests/playback-budgets.test.mjs`.

## Recorded starts

Times are milliseconds. Stall count is the post-handoff readyState sample from each start run.

| Profile | Cold n / median / p95 | Warm n / median / p95 | Seek p95 | Handoff p95 | Start stalls |
| --- | --- | --- | --- | --- | --- |
| reference healthy, enrichment off | 30 / 75 / 136 | 30 / 24 / 41 | 6 | 82 | 0 |
| reference healthy, enrichment on | 30 / 116 / 165 | 30 / 22 / 36 | 7 | 87 | 0 |
| reference impaired, enrichment off | 30 / 513 / 554 | 30 / 21 / 43 | 7 | 491 | 0 |
| reference impaired, enrichment on | 30 / 514 / 619 | 30 / 23 / 42 | 12 | 531 | 0 |
| Expo web healthy, enrichment off | 30 / 115 / 127 | 30 / 26 / 31 | 6 | 48 | 0 |
| Expo web healthy, enrichment on | 30 / 131 / 166 | 30 / 32 / 33 | 14 | 59 | 0 |
| Expo web impaired, enrichment off | 30 / 504 / 538 | 30 / 28 / 32 | 8 | 52 | 0 |
| Expo web impaired, enrichment on | 30 / 543 / 579 | 30 / 32 / 39 | 17 | 56 | 0 |

Healthy enrichment-on cold p95 added 29 ms on the browser reference and 39 ms on Expo web. Both stay within the proposed 100 ms delta, so that healthy-profile tolerance is accepted for these clock measurements.

The reference queue ran 1807558 ms with 0 clock stalls, no lost queue position and no duplicate playback.

## Limits

| Surface | Seek clock p95 | Unexpected stalls | Audible gap | Status |
| --- | --- | --- | --- | --- |
| Browser reference | 50 ms | 0 on the healthy profile | 50 ms proposed | clock measured; audible gap pending |
| Expo web | 50 ms | 0 on the healthy profile | 50 ms proposed | clock measured; audible gap pending |
| Android | pending | pending | pending | missing device measurement |
| iOS | pending | pending | pending | missing device measurement |

Impaired profiles compare recovery and stalls. They do not promise zero outage. Clock progress cannot prove audible gaplessness.

## Failing trace

One failing trace is included. The fixture case `failing-startup-trace` keeps 30 cold and warm samples, then raises two cold starts to 420 ms and 430 ms. Nearest-rank p95 exceeds the 200 ms startup limit, and the decision holds.

## Limits of this record

These runs are synthetic browser clock measurements. They do not prove captured audible output, native compilation, Android install or iOS distribution. A missing device measurement or a sample below 30 starts stays pending. Feeds [#71](https://github.com/luandev/sleeve-app/issues/71), [#61](https://github.com/luandev/sleeve-app/issues/61) and [#78](https://github.com/luandev/sleeve-app/issues/78).
