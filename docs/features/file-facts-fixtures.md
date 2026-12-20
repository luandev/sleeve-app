# File facts fixtures

Proposed synthetic file and stream examples for [#94](https://github.com/luandev/sleeve-app/issues/94). These fixtures give [#76](https://github.com/luandev/sleeve-app/issues/76) invented part IDs, containers, codecs, durations and explicit units. They are not a stream API, a probe, or a device measurement.

Part B replaces part A on the same track. Only the selected part supplies source facts. Unknown device or stream properties stay empty and never inherit the source value. FLAC at the source never implies a known bit-perfect output.

```mermaid
flowchart LR
  A[Invented inputs] --> B[Validate case structure and invariants]
  B -->|Valid| C[Examples for parent #76]
  B -->|Invalid| D[Fail with case name]
  C --> E[Fixture-only facts check]
  E -->|Select part B| F[Only B facts remain]
  E -->|Missing delivery or route| G[Unknown stays empty]
  E -->|FLAC source| H[Bit-perfect output stays unknown]
```

## Scope

The fixture file is `tests/fixtures/file-facts.json`. The check is `node --test tests/file-facts-fixtures.test.mjs`. The check validates names, explicit units, selected parts and streams, expected facts and the negative cases. Source facts come from the selected part and selected audio stream. Delivery and output stay separate observations. The check does not import stream runtime code. These fixtures do not prove a production Files card, a second stream request, or a measured device route.

Units are duration `ms`, sample rate `Hz`, bit depth `bit`, bitrate `kbps`, channels `count` and size `byte`.

## Cases

| Case | Input | Expected |
| --- | --- | --- |
| select-part-b | Part B replaces part A | Only B facts; A is cleared |
| two-audio-streams | Streams `mp3` then `aac`; selected `stream-a2` | Source codec `aac` |
| missing-bit-depth | FLAC source with no bit depth | Bit depth empty |
| variable-bitrate | MP3 VBR at `245` kbps | `vbr` with `kbps` unit |
| unknown-playback-route | Delivery codec known, route missing | Output route empty |
| distinct-codecs | Source `flac`, delivered `aac` | Codecs stay separate |
| flac-not-bit-perfect | Source and delivery `flac` | Bit-perfect output unknown |
| unknown-delivery-empty | Part B selected, delivery unknown | Delivery empty; source `aac` |

## Evidence

Invented track `trk-amber-1` uses fake parts `part-a` and `part-b`. Selecting part B returns AAC at `48000` Hz and `256` kbps. It does not keep part A's FLAC facts.

Edge case: `two-audio-streams` lists `mp3` first and selects `aac`. The source codec is the selected stream, not the first stream.

Unknown delivery codec, MIME and playback route stay empty. A FLAC source with direct FLAC delivery still leaves bit-perfect output unknown.

## Limits

These fixtures do not implement the Files card, stream selection helper, or a measured output device. Parent [#76](https://github.com/luandev/sleeve-app/issues/76) remains open. Unresolved platform limits are native route reporting, transcode evidence and physical-device capability.
