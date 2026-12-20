# Audio route fixtures

Proposed synthetic interruption and route traces for [#110](https://github.com/luandev/sleeve-app/issues/110). These fixtures give [#54](https://github.com/luandev/sleeve-app/issues/54) invented transitions after the [platform matrix](platform-matrix.md) from [#106](https://github.com/luandev/sleeve-app/issues/106). They are not production playback, a native audio session, or device evidence. Parent acceptance stays with [#54](https://github.com/luandev/sleeve-app/issues/54).

Headphones disconnect, an interruption ends and the listener presses Pause. Every transition lists previous intent, route, expected output and reason. A permitted resume on headphones may continue. An unknown route stays paused. Explicit pause must win. The table does not infer speaker playback.

```mermaid
flowchart TD
  A["Headphones disconnect, an interruption ends and the user presses Pause"] --> B{"Intent and route still permit playback?"}
  B -->|Yes| C["Resume on allowed route"]
  B -->|No| D["Stay paused"]
```

## Scope

The fixture file is `tests/fixtures/audio-routes.json`. The check is `node --test tests/audio-routes.test.mjs`. The check uses Node built-ins, invented inputs, named cases and explicit expected results. It hashes the invented inputs before and after each replay and requires those hashes to stay unchanged. Production listening stays unchanged.

Each transition records:

| Field | Rule |
| --- | --- |
| Previous intent | `playing` or `paused` before the event. |
| Route | `headphones` or `unknown`. |
| Expected output | `playing` or `paused`. |
| Reason | Named cause such as `route-lost`, `permitted-resume`, `unknown-route` or `explicit-pause`. |

## Cases

A headphones disconnect pauses and leaves the route unknown. An interruption end on headphones with playing intent is a permitted resume. An interruption end on an unknown route stays paused. Explicit pause wins after that interruption. A claimed speaker output or device evidence is rejected.

## Verification

Run `node --test tests/audio-routes.test.mjs`. Mutate one expected field to prove the assertion fails, then restore it. A full checkout reads this document. The browser-image verify stage omits `docs/`, so that reduced tree skips the owning-document check. The fixture rows still run.

## Limits

These fixtures do not observe a physical headset, infer speaker playback, or prove locked-screen continuity. Surface holds stay with the [platform matrix](platform-matrix.md).
