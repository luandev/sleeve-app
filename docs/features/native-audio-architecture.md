# Native audio architecture

Proposed decision record `0.1.0` for [#1](https://github.com/luandev/sleeve-app/issues/1). This spike compares the installed Expo Audio playlist with a native media/DSP adapter and a cached-feature-timeline. It retains the current audio owner until physical iOS and Android evidence exists. The decision stays proposed. Platform holds stay with the [platform matrix](platform-matrix.md). Browser continuity stays with [browser playback](browser-playback.md). Expo boundaries stay with [docs/expo.md](../expo.md).

```mermaid
flowchart TD
  Album[One generated album on every candidate engine] --> Session{Can one session own audio and deliver the required features?}
  Session -->|Yes, with physical evidence| Matrix[Record background control, overlap, analysis, headroom and measured cost]
  Session -->|No or unmeasured| Retain[Retain the current Expo Audio playlist owner]
  Retain --> Blocked[Record the blocked iOS and Android platforms]
  Ambient[Ambient-only native renderer] --> Reject[Reject as parity]
  Mic[Microphone or record permission for analysis] --> Reject
```

## Generated album

The same synthetic album is named for every candidate: Amber Ledger by Copper Ensemble. Opening Tone is 440 Hz. Closing Tone is 550 Hz. Both tracks are stereo, 48 kHz and 2000 ms. The check generates those WAV tones locally and measures both channels. That stereo measurement belongs to the fixture. It is not a device capture.

The fixture is `tests/fixtures/native-audio-architecture.json`. The check is `node --test tests/native-audio-architecture.test.mjs`.

## Package pin

| Package | Version | License | Expo compatibility |
| --- | --- | --- | --- |
| `expo-audio` | `58.0.12` (`~58.0.12`) | MIT | Installed with Expo `~58.1.4` |

The lockfile and `apps/listener/package.json` are authoritative. No native DSP package or timeline cache is installed.

## Observed current owner

On `main` at `6d4794b`, native playback belongs to the root Expo Audio playlist:

- `apps/listener/src/useTransport.ts` uses `useAudioPlaylist` and reports `crossfadeSupported: false`.
- `apps/listener/src/Player.tsx` sets `interruptionMode: "doNotMix"`, `shouldPlayInBackground: true`, and lock-screen metadata on that playlist.
- `apps/listener/app.json` keeps `microphonePermission: false`, `recordAudioAndroid: false` and `enableBackgroundPlayback: true`.
- `apps/listener/src/visual/Atmosphere.tsx` hosts the fluid WebView. That surface receives artwork payload only.

These notes are source inspection. They are not physical lock-screen, overlap, PCM or headroom measurements.

## Capability matrix

| Engine | Background control | Overlap | Analysis | Headroom | Measured cost | Fallback |
| --- | --- | --- | --- | --- | --- | --- |
| Expo Audio playlist | Lock-screen APIs present; physical result unmeasured | Unsupported on the native adapter | Playlist has no sample tap; `AudioPlayer` sampling needs Android `RECORD_AUDIO` and is unused | Volume `0.0`–`1.0` only; EQ unmeasured | Unmeasured | Keep audible playlist playback and report analysis unavailable |
| Native media/DSP | Unmeasured | Unmeasured | Unmeasured | Unmeasured | Unmeasured | Retain the Expo Audio playlist until a physical prototype exists |
| Cached-feature timeline | Unmeasured | Unmeasured | Unmeasured | Unmeasured | Unmeasured | Retain the Expo Audio playlist until a source-derived timeline exists |

The installed playlist is the only viable path in this revision, and it still cannot show two-source overlap or native PCM from the current owner. `expo-audio` documents playlist sequencing; gapless playback, codec support and device cost stay unclaimed without measurement.

## Decision

Retain `expo-audio-playlist` as the audio owner. One OS audio session stays with that playlist. The fluid WebView never owns audible output, routing, secrets or a microphone request.

Physical Android and iOS stay blocked. The iOS experiment stays with #1, and iOS distribution stays deferred. An Android export, a browser journey and compilation do not close those holds.

Reject an ambient-only native renderer as parity. Reject microphone capture as the analysis path.

No candidate is selected for implementation. A later choice needs the same generated album on physical iOS and Android: streamed playback, native PCM or a source-derived timeline, two-source overlap, equalizer/headroom and lock-screen commands.

## Reproduction

1. Run `node --test tests/native-audio-architecture.test.mjs`.
2. Confirm the fixture names Amber Ledger and both stereo tones.
3. Confirm the retained owner is `expo-audio-playlist` and the ADR status is `proposed`.
4. Confirm missing physical evidence holds selection, an ambient-only renderer is rejected, and microphone analysis is rejected.
5. A physical prototype is a separate device run. Attach revision, steps, expected and observed results, and platform limits. Use synthetic or redacted evidence only.

## Limits

This change does not replace the playlist, add a DSP adapter, cache a feature timeline, compile a signed native binary, install an app or measure a physical device. Duplicate engine names, a changed retained owner and one locally corrupted expected result fail in the negative test. Feeds [#2](https://github.com/luandev/sleeve-app/issues/2), [#3](https://github.com/luandev/sleeve-app/issues/3), [#4](https://github.com/luandev/sleeve-app/issues/4), [#5](https://github.com/luandev/sleeve-app/issues/5), [#6](https://github.com/luandev/sleeve-app/issues/6), [#7](https://github.com/luandev/sleeve-app/issues/7), [#22](https://github.com/luandev/sleeve-app/issues/22) and [#46](https://github.com/luandev/sleeve-app/issues/46). Issue #1 stays open until the physical prototype exists.
