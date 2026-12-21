# Native audio architecture

Proposed decision record `0.2.0` for [#1](https://github.com/luandev/sleeve-app/issues/1). Retain the root Expo Audio playlist. Physical iOS and Android playback, cost and control observations are still missing. The installed owner can exercise the source timeline and prepared mixes without introducing a second player. Engine selection remains open.

```mermaid
flowchart TD
  Album[Loopback stereo WAV streams] -->|Play| Playlist[One root Expo Audio playlist]
  Album -->|Prepare while stopped| PCM[Decode exact fixture bytes]
  PCM --> Mix[Offline overlap with EQ or bypass]
  PCM --> Timeline[Source stereo windows]
  Mix --> Timeline
  Mix -->|Play cached WAV| Playlist
  Playlist --> OS[Lock screen and audio output]
  Playlist --> Clock[Track identity and media clock]
  Timeline --> Clock
  Clock --> Display[Development measurements or unavailable]
  Display --> Proof{Physical iOS and Android evidence complete?}
  Proof -->|No| Hold[Retain playlist and report gaps]
  Proof -->|Yes| Review[Compare owners and review decision]
```

## What runs

The opt-in native development screen plays the two tracks of **Amber Ledger** by Copper Ensemble through the existing `PlayerProvider`. The synthetic server in `scripts/native-audio-probe.mjs` binds only to loopback. It serves a fixed track list and two seekable WAV streams with GET and HEAD. It has no library, credentials, proxy or connection to the production API. The original browser entry, visual engine and approved A remain unchanged.

- **Stream** sends Opening Tone (440 Hz) and Closing Tone (550 Hz) to the playlist. Each is a two-second 48 kHz stereo PCM16 WAV. The first favors the left channel by 6.02 dB, the second favors the right. The playlist repeats for lock-screen testing only in probe mode.
- **Prepare** runs while stopped. The device reads both synthetic sources again, checks format, length and sample limits, then renders two 3.5-second cache files. A 500 ms equal-power transition joins the sources. Bypass uses the unfiltered mix. The low shelf adds a 400 Hz one-pole low-pass signal to the mix and attenuates the sum by 6.02 dB. Selecting an audition restarts that file on the same playlist. This compares prepared output. Live two-player overlap, live filter changes and click-free switching remain unproved.
- **Observe** indexes 50 ms stereo RMS and peak windows from the actual source bytes using the current track identity and native media time. The playlist reports position on a 500 ms interval. Seeking changes the lookup. Missing data shows unavailable. The source readings exclude device volume and any system processing. The screen separately shows preparation time and observed waits. A failed preparation leaves original streaming available.
- The probe avoids loading and saving normal preferences. Its timeline is memory-only. Two fixed names in Expo's cache hold 1,344,088 bytes of replaceable mixes. The prototype deliberately accepts only this synthetic WAV format. Long records need bounded processing outside the UI thread. It never requests recording access or drives sound from the visual WebView.

## Capability decision

| Candidate | OS and background | Overlap and EQ | Observable signal | Cost and fallback |
| --- | --- | --- | --- | --- |
| Installed Expo Audio playlist | Root session uses `doNotMix`, background mode and lock-screen metadata. Device behavior pending | Native overlap unsupported, ordinary volume only | Media clock and queue index. No playlist output PCM tap | Retain direct streaming if preparation fails |
| Native media/DSP adapter | Requires proof that a single owner can keep OS controls and queue alive | Live mix, headroom and safe bypass unmeasured | No compatible output tap prototyped here | No new dependency or session until a physical comparison demonstrates the missing capabilities |
| Source timeline + prepared mix | Same Expo owner and OS path | Measured offline equal-power blend, compensated low shelf and bypass | Stereo windows before player gain, no device output capture | Host timing below. Physical cost unknown. Reject incompatible input and keep streaming available |

Expo `58.1.4` uses the pinned `expo-audio` `58.0.12` and `expo-file-system` `58.0.18`, both MIT. See the [listener lockfile](../../apps/listener/package-lock.json), [SDK 58 audio](https://docs.expo.dev/versions/v58.0.0/sdk/audio/) and [file API](https://docs.expo.dev/versions/v58.0.0/sdk/filesystem/). No microphone sampling, ambient stand-in or new native dependency is accepted. See [Expo boundaries](../expo.md), [platform matrix](platform-matrix.md) and [browser continuity](browser-playback.md).

## Reproduce the experiment

From the checkout with Node 22 or newer, run `npm run app:install`. Run the transport-independent checks first.

```sh
node --test tests/native-audio-architecture.test.mjs
node --experimental-strip-types --test apps/listener/tests/native-audio-probe.test.mjs
node scripts/native-audio-probe.mjs
```

Leave the last command running. For Android USB testing, run `adb reverse tcp:8796 tcp:8796` on the test host with only the intended test target attached. This forwards the fixture port without opening a LAN listener. Use an existing Expo development build with the project's background audio configuration. Only use loopback HTTP where the development build already allows it.

In a second shell, set both public environment variables to the **same synthetic origin** without a trailing slash. For example, in PowerShell run

```powershell
$env:EXPO_PUBLIC_AUDIO_PROBE = "http://127.0.0.1:8796"
$env:EXPO_PUBLIC_API_URL = $env:EXPO_PUBLIC_AUDIO_PROBE
npm run app
```

For an iOS simulator on the fixture host, use that loopback origin when permitted. On a physical iPhone or a target requiring TLS, use an existing trusted, private test HTTPS origin that forwards only the synthetic routes to the loopback fixture with upstream Host `127.0.0.1:8796`. Preserve range requests, content length and the `X-Sleeve-Probe` response header. Set both variables to that origin. A device's own loopback cannot reach another machine unaided. Leave the result pending if no approved test route exists. Never relax certificate checks, enable global cleartext, use a real library origin, or put secrets in public variables.

1. Confirm the probe heading and start at low device volume. Stream both tracks. Observe left then right after preparation and compare at two volume settings. Simulate an unavailable fixture and verify the original stream can be selected again after recovery.
2. Press Stop, prepare the two mixes, then compare bypass and shelf. Seek before, into and after the overlap. Confirm one audible stream and no stale reading after Stop. Try lock-screen pause, play, next and previous on the two-track queue, including a background handoff. Record failures separately from unsupported commands.
3. For each run record source revision, build identity, platform class and OS version, codec, observed control responses, audio output and headroom, render cost, battery and any unavailable signals. Avoid device identifiers and library details. An advancing clock alone cannot establish audible continuity.
4. Stop playback and the fixture process. Remove the test forwarding with `adb reverse --remove tcp:8796` if created. Restart the normal development session with its prior environment. Web and release builds never enable the experiment.

## Observations and limits

Node 24.15.0 on the development host measured a sample peak of −17.17 dBFS for bypass and −19.51 dBFS for the shelf. One warm-up followed by 30 renders gave an 8.79 ms median and 10.42 ms p95 using nearest rank, excluding fetch, file I/O and playback. Re-run the probe test to obtain fresh timings. Tests resolve both frequencies within the overlap, verify byte-exact bypass outside it, and reject invalid ranges, truncated input, mono and excessive level.

| Target | Codec | Evidence | Decision |
| --- | --- | --- | --- |
| Host fixture and DSP | 48 kHz stereo PCM16 WAV | Byte ranges, stereo, overlap and EQ measured in Node | Development reference only |
| Android | Same fixture | Physical install, audible output, OS controls and energy pending | Hold |
| iOS | Same fixture | Physical experiment pending | Hold. Distribution stays deferred |
| Other codecs or third-party engine | Unmeasured | No native decoder or adapter evidence | Unsupported in this probe |

Stable support requires measured physical iOS and Android evidence for the candidate under review. Bundle exports only check compilation. Keep the [release gate](../v1-release.md) open until the applicable tests have been run.
