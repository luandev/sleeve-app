# Reproducible browser listening journeys

Journey evidence for [#51](https://github.com/luandev/sleeve-app/issues/51). Parent [#21](https://github.com/luandev/sleeve-app/issues/21) stays open. Advisory clip capture stays in [PR video evidence](pr-video-evidence.md). Invented stream faults stay in [browser fault fixtures](browser-faults.md). Channel gates stay in [channel evidence gates](channel-gates.md).

```mermaid
flowchart TD
  Fresh[Fresh profile and synthetic Plex fixture] --> Twice[Run each selected journey twice from a clean context]
  Twice --> Assert{Required assertions pass?}
  Assert -->|Yes| Record[Optional recording and sanitized artifacts]
  Assert -->|No| Fail[Fail the designated journey check]
  Broken[Inject a missing synthetic stream] --> Recover[Show the error, restore the stream, resume]
  Secret[Planted secret in a fault body] --> Redact[Keep the secret out of failure artifacts]
  Record --> Separate[Label browser evidence separately from audible output and device proof]
```

## What the journeys cover

The existing five journeys stay named `browse`, `playback`, `settings`, `context` and `reference`. Each run uses a fresh browser context, a loopback synthetic Plex fixture, generated artwork and a 30-second 440 Hz WAV.

| Journey | Added observations |
| --- | --- |
| browse | Filter persistence: search `Magnetic` keeps matching artists and hides others while the sheet stays open. Closing and reopening the Expo library restores that search. |
| playback | Suggestions stay hidden before ten seconds and appear after ten seconds. A missing stream shows `Playback could not start. Press Play to try again.` Restoring the stream and pressing Play resumes. |
| settings | Volume still persists. Studio intensity can change, then `Reset active mapping` restores the approved A intensity. |
| context | Credits 503 still leaves playback running. |
| reference | Search persists after closing and reopening the library dialog. Reset restores the mapping. A missing stream leaves the reference player paused. Choosing the same track again reloads the restored stream. |

The Expo library keeps query, genre, mood, decade, sort, smart filter and view in the listening room so Close does not drop those filters. Artist-card expansion and list offset still reset. Suggestions remain hidden until ten seconds of the current track. Browser evidence does not prove audible continuity, Android install or physical-device playback.

## Fixture faults

The fixture serves deterministic audio for ordinary parts. A bounded missing-part fault returns 404 with a body that contains the planted secret `amber-fixture-secret`. Journeys must not copy that body into `results.json`, screenshots or logs. A timeout fault waits two seconds and then returns 504.

## Required check and optional recording

`node e2e/run.mjs` is the designated assertion check. It runs each selected journey twice from a fresh profile and exits nonzero when an assertion fails. `node e2e/record.mjs` still captures advisory WebM clips. An encoding or comment failure keeps the assertion result and the download path when an artifact exists.

## Reproduction

1. Install listener dependencies, export the web listener, and install Chrome or set `SLEEVE_TEST_BROWSER`.
2. Run `node --test e2e/preview.test.mjs tests/browser-journeys.test.mjs`.
3. Run `node e2e/run.mjs browse playback settings context reference`.
4. Confirm both passes succeed, a missing stream recovers, and failure artifacts omit the planted secret.

## Limits

These journeys are synthetic web evidence. They do not measure speakers, lock-screen behavior, Android install or iOS distribution. See the [release journey evidence handoff](release-journey-evidence.md) for the matrix and rejection drill.
