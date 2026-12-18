# Browser playback continuity

Implemented: browser media elements own audible playback independently of visual rendering and optional analysis. Background transitions prioritize an audible track over overlapping fades. This applies to the browser reference and Expo web adapter; native playback is unchanged.

```mermaid
flowchart TD
  Play[Listener or media-session Play] --> Media[HTML audio owns audible output]
  Media --> OS[Browser media playback and lock-screen controls]
  Media -. captured stream when supported .-> Analysis[Optional silent analysis branch]
  Analysis --> Visual[Measured visual response]
  Analysis -->|unsupported or failed| Unavailable[Report analysis unavailable; keep audio]
  Hidden[Page hidden or preserved in page cache] --> Settle[Settle overlap and restore track volume]
  Settle --> Media
  End[Media ended event] --> Next[Advance prepared queue without polling]
  Next --> Media
  Pause[Listener or OS pause] --> Paused[Stay paused across page restoration]
```

## Boundaries

Do not request microphone access or a conferencing audio category. Feature-detect the experimental Audio Session API and select playback where supported. Media Session exposes transport controls, metadata and actual playback state. Neither API overrides OS interruptions or guarantees indefinite background execution.

Analysis uses captureStream only as a silent side branch. Unsupported browsers retain audible playback with an explicit analysis-unavailable status. Browser volume control support varies; system volume remains authoritative on platforms that ignore element volume. The approved visual A mapping and vendor engine remain unchanged.

## Implemented behavior

The reference calls media Play directly inside the listener action. Analysis startup never gates it. Foreground track fades use media events and element volume; hidden pages restore the selected volume and skip fades. The reference no longer delays immediate detours with a fade timer. Preserved page-cache events stop analysis without disposing the playable source or engine. On restoration, analysis can restart only if media is already playing.

The Expo web queue settles an active crossfade on visibility/page-hide events or outgoing ended events. It skips overlaps while hidden and reuses the active element for sequential track handoff. Media time updates publish transport state without requiring the UI polling timer. Released media and stale asynchronous Play/analysis callbacks cannot change the active session.

## Verification

Local synthetic unit tests cover hidden-page crossfades, end-of-track progression without timer ticks, stale callbacks, explicit pauses, analysis startup failure and preserved-page restoration. Five background regression cases fail against the original transport and pass with this implementation.

Run `npm run app:check` first to generate the shared analysis runtime. With listener dependencies installed, set `SLEEVE_TEST_BROWSER` to an installed Chromium executable and run `npm run test:browser-playback`. The harness creates a fresh temporary browser profile, serves only loopback synthetic WAV fixtures, blocks non-fixture HTTP requests and removes its temporary files. It exercises the actual browser-reference UI and bundled WebQueue with real decoded audio: preserved-page lifecycle, explicit pause, unavailable analysis, overlap settlement and an ended-event handoff with polling disabled. CI runs this journey in the required Node 24 test job before any container publication.

Verified locally: syntax/vendor integrity, domain/API tests, transport tests, TypeScript, lint, web export and the Chromium journey. These are desktop/synthetic results. Physical iPad/Android screen locking, app switching, calls and route changes remain unverified under #3 and #54. A forced Chromium freeze was observed issuing a media pause; restoration deliberately does not override such a pause. No claim is made for gapless playback, unlimited background queue replenishment or survival of OS process eviction.

## Platform references

- [Audio Session types](https://developer.mozilla.org/en-US/docs/Web/API/AudioSession/type): feature-detected playback category; limited browser availability.
- [Media Capture from DOM Elements](https://www.w3.org/TR/mediacapture-fromelement/): capture is independent of element volume and mute.
- [captureStream availability](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/captureStream): analysis support varies by browser.
