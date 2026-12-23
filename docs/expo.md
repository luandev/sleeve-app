# Expo application


## Run

From the repository root, run `npm run app:install`, then `npm run app`. Set `EXPO_PUBLIC_API_URL` in `apps/listener/.env.local` to the reachable Sleeve API origin first. This value is public: never put Plex tokens in an `EXPO_PUBLIC_*` variable. Native requests use the existing read-only Node API; browser exports use their own origin. Expo's development web server requires an explicit API URL and an appropriately configured development proxy; the supported same-origin preview is the exported build served by Sleeve.

Use a development build for background playback verification: `cd apps/listener`, then `npx eas-cli build --profile development --platform android` or `--platform ios` after configuring your own Expo account and credentials. EAS is not connected or published by this bootstrap. Windows cannot compile iOS locally. Expo Go is a convenience preview, not release evidence.

`npm run app:web` exports the web application. Set `SLEEVE_WEB_ROOT=apps/listener/dist` when starting the API to preview that export. Without this variable the server still serves the current browser reference. Existing LAN HTTPS certificate trust must be configured on each device. Native builds use platform networking policy: use a trusted HTTPS endpoint; this project does not disable certificate checks or globally permit cleartext traffic.

## Boundaries

```mermaid
flowchart LR
  UI[React Native listening UI] --> Player[Root Expo Audio playlist]
  Player --> OS[Native audio and lock screen]
  UI --> API[Read-only Sleeve API]
  Player --> API
  API --> Plex[Plex / private server token]
  UI -. artwork and genre payload .-> Visual[Isolated fluid surface]
  Visual --> Engine[Preserved WebGL engine]
```

The root player survives library and settings sheets. Album order comes from the server. The web adapter supports actual outgoing/incoming overlap, including track boundaries and direct selection. Visible-page transitions overlap; hidden pages settle the current overlap and use sequential media-event handoffs without fade timers. See [browser playback continuity](features/browser-playback.md) for the owning diagram and test evidence. The initial crossfade is two seconds; choose zero to preserve intended album silences. The native adapter retains Expo Audio playlist sequencing and currently does not overlap sources. The proposed [native audio architecture](features/native-audio-architecture.md) keeps that owner until physical iOS and Android evidence exists. A full successor album is queued ahead, while JavaScript is active. This protects a prepared handoff from render suspension. It does **not** prove unlimited background listening: further successor replenishment currently depends on JavaScript waking. No gapless claim is made without device/codec measurements.

The native WebView contains only the bundled visual engine, never the player or application UI. Web playback uses a bounded set of HTML media elements (current, buffered successor and fading outgoing), with an optional captured-stream AudioWorklet analysis branch. This branch reuses the PoC stereo analysis and never routes the audible output. `captureStream` availability is checked; unsupported browsers explicitly report unavailable analysis rather than fabricate beats. It is removed on backgrounding and reduced motion. Web uses a separate iframe and external script compatible with the API's CSP. Cover extraction runs on a 64×64 canvas in that surface, prioritizes real saturated accents, and uses the existing curator/material functions. The Palette tab edits four pigment roles and emphasis for each album track; edits are persisted on the device. Fluid colors and material properties interpolate across track changes. Measured features drive A/B signal mappings, genre/tempo motion and detected onset impulses on supported web browsers. No fake beats or BPM are generated.

## Files and migration gates

| Area | Current implementation | Required before promotion |
|---|---|---|
| Interface | Record, selectable album playlist and parallel suggestions, transport/seek/volume, artwork grid and genre/mood/release-year/decade/smart filters, persistent settings. Decoded covers share the [artwork memory budget](features/artwork-memory-budget.md) | Persist active queue/session, full device/remote review |
| Audio | Expo Audio playlist, background mode and lock-screen metadata | Physical iOS/Android calls, route changes, 90-minute locked-screen album handoffs; bounded queue pruning and reliable background replenishment |
| Trail | Full paginated catalog, three artist-diverse picks at 10 seconds, exclude current/queued artists, persisted listening history; after-album or play-now choices | Background replenishment, retry/backoff, unavailable-codec fallback |
| Visuals | Isolated original engine, interpolated source-cover palettes/materials, per-track curator, A/B mapping editor, web stereo features and detected beats | Native sample bridge and equivalent audio-driven response; device performance evidence |
| Discovery | Virtualized responsive album grid and combined metadata/smart filters | Touch/mouse/keyboard 3D atlas; current browser atlas remains reference. Missing moods/BPM are not invented |
| Context | Existing Plex metadata | Edition-aware MusicBrainz/CAA/Wikipedia and permitted lyrics; provenance/cache/optional radio |

`public/` is the working reference and test corpus, not the native UI. Do not delete it until parity gates pass. Its browser classes are not portable merely because they import successfully. Reuse pure extraction, material, rhythm, curator and analysis functions; replace their DOM/storage/audio adapters. Vendored engine bytes remain immutable.

## Verification record

### SDK patch refresh

```mermaid
flowchart LR
  Lock[Locked Expo SDK packages] --> Check[Expo compatibility check]
  Check -->|Patch mismatch| Update[Refresh supported patch versions and lockfile]
  Update --> Verify[Reinstall and verify builds and synthetic journeys]
  Verify -->|Pass| Review[Review focused dependency change]
  Verify -->|Fail| Hold[Keep change in draft and investigate]
```

The lockfile refresh updates Expo to 58.1.5, Linking to 58.0.18, Router to 58.1.2 and Sharing to 58.0.25, as reported by the SDK compatibility checker. It retains the prior animation, worklets, gesture-handler and SAX versions instead of accepting unrelated major or minor updates. A clean lockfile install with scripts disabled and the compatibility check passed locally; web and Android JavaScript builds do not prove native device behavior.

The [platform matrix](features/platform-matrix.md) classifies browser, Expo web, Android and iOS evidence. TypeScript, lint and the expanded domain/API and web audio lifecycle suites are required checks. Expo Doctor passes 20/20 checks after installing the explicit `expo-asset` audio peer. Android and iOS JavaScript/Hermes exports compile; this does not compile a signed native binary. The exported web interface was exercised against the real Plex API: album list, play/pause, settings and independent atmosphere toggle, including a 390×844 viewport. This is not a physical phone test.

Local Docker Desktop has no running Linux daemon; candidate container build/smoke is delegated to the checked-in CI job. Native hardware, app signing, background handoffs and registry publication have not been verified. Expo Router's web entry and shared runtime total approximately 1.2 MB uncompressed before the separate fluid asset and lazy routes, above the original exploratory web budget; profile and split optional surfaces before release.

An earlier dependency audit reported three moderate findings in the Expo → fingerprint → minimatch tooling chain; those tooling packages are not installed in the final Node API/web container runtime. In December 2026, the updated and unchanged base lockfiles each reported 14 findings (2 moderate and 12 high); those findings require separate assessment. No forced downgrade or untested major override was applied.

Reviewed upstream: [Expo SDK 58 audio](https://docs.expo.dev/versions/v58.0.0/sdk/audio/), [development builds](https://docs.expo.dev/develop/development-builds/introduction/), [web export](https://docs.expo.dev/workflow/web/). Installed SDK-compatible dependencies and lockfile are authoritative; latest documentation may describe a newer SDK.

## Analysis and transition references

[Media Capture from DOM Elements](https://www.w3.org/TR/mediacapture-fromelement/) specifies that element volume/mute do not change captured audio; [MDN captureStream](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/captureStream) documents browser availability constraints. The visual bridge consumes measured features at a bounded rate with onset events preserved. A native build that only animates ambient fluid remains incomplete.
