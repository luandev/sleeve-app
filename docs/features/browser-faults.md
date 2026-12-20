# Browser fault fixtures

Synthetic stream-fault examples for [#135](https://github.com/luandev/sleeve-app/issues/135). These fixtures give [#51](https://github.com/luandev/sleeve-app/issues/51) invented timeout, missing-stream and pause-during-retry cases. The live journey check is [browser listening journeys](browser-journeys.md). They use the existing journey names `browse`, `playback`, `settings`, `context` and `reference`. They do not change production playback or workflow permissions.

```mermaid
flowchart TD
  Fault[A retryable timeout, a permanent 404 and explicit pause during retry] --> Retry{Retry allowed and play intent active?}
  Retry -->|Yes| Request[Request bounded retry]
  Retry -->|No| Stop[Remain stopped with reason]
  Late[Late success after Pause] --> Stop
  Secret[Planted secret in a failure result] --> Redact[Redact the secret]
```

## Cases

Each case names a journey, a fault, play intent and an expected visible error, retry eligibility, request count and playback intent.

| Case | Journey | Retry | Requests | Play intent | Visible error |
| --- | --- | --- | --- | --- | --- |
| retryable-timeout | playback | yes | 2 | remains playing after retry | The stream timed out. Retrying. |
| permanent-404 | playback | no | 1 | stopped | This stream is missing. |
| pause-during-retry | playback | started, then cancelled | 2 | stopped | Playback paused. |
| late-success-after-pause | playback | no resume | 2 | stopped | Playback paused. |

A late success after Pause must not resume. The example failure result contains the planted secret `amber-fixture-secret`, and the recorded result must show `[redacted]` instead.

## Reproduction

1. Run `node --test tests/browser-faults.test.mjs`.
2. Confirm a timeout retries once while play intent stays active.
3. Confirm a 404 stays stopped after one request.
4. Confirm Pause during retry ignores a late success.
5. Confirm the planted secret is absent from the redacted failure result.

The fixture is `tests/fixtures/browser-faults.json`.

## Limits

These fixtures are an offline event table. They do not run a browser journey, inject a live stream fault or prove native playback. Duplicate names and one locally corrupted expected result fail in the negative test. Parent #51 stays open.
