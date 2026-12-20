# Lyrics cue fixtures

Proposed synthetic timed-lyrics examples for [#93](https://github.com/luandev/sleeve-app/issues/93). These fixtures give [#12](https://github.com/luandev/sleeve-app/issues/12) invented syllables and cue times. They are not a lyrics provider, a player, or copyrighted song text.

Each case names duplicate cues, silence before the first cue, offset, backward seek, manual scroll or a new recording without lyrics. At 2500 ms with cues at 1000 and 3000 the first cue stays selected. Seeking before 1000 clears it. A new recording never inherits the previous line.

```mermaid
flowchart LR
  A[Invented inputs] --> B[Validate case structure and invariants]
  B -->|Valid| C[Examples for parent #12]
  B -->|Invalid| D[Fail with case name]
  C --> E[Fixture-only cue check]
  E -->|2500 ms, cues at 1000 and 3000| F[First cue stays selected]
  E -->|Seek before 1000| G[Active line clears]
  E -->|New recording with no cues| H[Previous line does not carry over]
```

## Scope

The fixture file is `tests/fixtures/lyrics-cues.json`. The check is `node --test tests/lyrics-cues-fixtures.test.mjs`. The check validates names, millisecond units, invented syllables, expected lines and the negative cases. It selects the latest cue whose time plus offset is at or before the playhead, and it does not import lyrics runtime code. A positive offset delays each cue. Repeated timestamps keep the later listed cue. Manual scroll suspends follow and keeps the line already on screen. These fixtures do not prove a production lyrics card, provider permission, or a screen-reader measurement.

## Cases

| Case | Input | Expected |
| --- | --- | --- |
| silence-before-first | Playhead `0` ms, first cue at `1000` | No active line |
| select-at-2500 | Playhead `2500` ms, cues at `1000` and `3000` | `la` |
| seek-before-first | Seek to `500` ms after `la` was active | Active line clears |
| repeated-timestamp | Two cues at `1000` ms: `la` then `so` | `so` |
| offset | Offset `200` ms, playhead `1200` ms, cue at `1000` | `la` |
| backward-seek | From `3500` ms / `mi` back to `1500` ms | `la` |
| manual-scroll | Manual scroll at `3500` ms while `la` is on screen | `la`, follow suspended |
| new-recording-no-cues | New recording, empty cues, previous line `la` | Active line clears |

## Evidence

Invented recording `rec-amber-1` uses syllables `la`, `so` and `mi`. Invented recording `rec-night-2` has no cues. Cue times are integer milliseconds.

Edge case: `repeated-timestamp` places two cues at `1000` ms. The later listed syllable `so` is the active line.

A new recording never inherits `la` from the previous recording. Seeking before the first cue clears the line instead of keeping it.

## Limits

These fixtures do not implement the lyrics provider, LRC parser, card UI or a measured follow animation. Parent [#12](https://github.com/luandev/sleeve-app/issues/12) remains open. Unresolved platform limits are native clock drift, overlap subject changes and physical-device scrolling.
