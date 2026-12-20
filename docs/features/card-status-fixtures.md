# Card status fixtures

Proposed synthetic fetching-status examples for [#92](https://github.com/luandev/sleeve-app/issues/92). These fixtures give [#74](https://github.com/luandev/sleeve-app/issues/74) invented visible and spoken copy. They are not a status API, a provider lookup, or a card UI.

Each case names idle, queued, fresh, partial refreshing, restricted, offline, unknown total or retry. Five eligible cards with three ready show `3 of 5`. An unknown denominator emits no percentage. A refresh does not erase previous content. Visible and spoken values agree.

```mermaid
flowchart LR
  A[Invented inputs] --> B[Validate case structure and invariants]
  B -->|Valid| C[Examples for parent #74]
  B -->|Invalid| D[Fail with case name]
  C --> E[Fixture-only status check]
  E -->|Three ready of five| F[3 of 5 ready]
  E -->|Unknown denominator| G[Text only, no percentage]
  E -->|Stale refresh| H[Keep previous content]
```

## Scope

The fixture file is `tests/fixtures/card-status.json`. The check is `node --test tests/card-status-fixtures.test.mjs`. The check validates names, card units, expected copy and the negative cases. It counts ready cards from the fixture input and does not import a production status API. Album itself stays local and outside the five eligible cards: Artwork, Info, Lyrics, Files and Summary. Only ready eligible cards count. Restricted stays distinct from missing. These fixtures do not prove a production status surface, polling, or a screen-reader measurement.

## Cases

| Case | Input | Expected visible and spoken copy |
| --- | --- | --- |
| idle | Three eligible cards ready, no active fetch | `3 of 5 ready` |
| queued | Info waiting, two cards ready | `2 of 5 ready · Credits check queued` |
| fresh | All five eligible cards ready | `5 of 5 ready` |
| partial-refreshing | Info partial and refreshing; previous `Label and year` | `3 of 5 ready · Checking credits · Label and year` |
| restricted | Artwork restricted; local cover remains | `3 of 5 ready · Artwork restricted · Local cover` |
| offline | Info refresh failed; last permitted credits remain | `3 of 5 ready · Offline · Last permitted credits` |
| unknown-total | Three cards ready, eligible total unknown | `3 ready · Total unknown` |
| retry | Lyrics retry scheduled, three cards ready | `3 of 5 ready · Lyrics retry scheduled` |
| three-ready-of-five | Three ready, Info refreshing | `3 of 5 ready · Checking credits` |
| stale-refresh | Summary refreshing; previous `Release-era note` | `5 of 5 ready · Checking credits · Release-era note` |

## Evidence

Synthetic album `Amber Ledger`. Ready count is the number of eligible cards whose availability is `ready`. Partial, missing and restricted cards do not count. Visible and spoken strings are identical in every case.

Edge case: `unknown-total` has three ready cards and a missing denominator. The copy is text only. It contains neither `%` nor ` of `.

A refresh or offline failure keeps the previous successful content in the same line. `stale-refresh` still shows `Release-era note` while Summary is refreshing.

## Limits

These fixtures do not implement the album status API, ETag polling, card UI or a measured screen-reader announcement. Production status lives in [card status](card-status.md). Parent acceptance stays with [#69](https://github.com/luandev/sleeve-app/issues/69), [#75](https://github.com/luandev/sleeve-app/issues/75) and [#78](https://github.com/luandev/sleeve-app/issues/78). Unresolved platform limits are native announcement timing, compact layout wrapping and physical-device speech.
