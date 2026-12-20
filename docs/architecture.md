# Architecture — migration status


# Architecture

`server.mjs` serves browser modules and a fixed read-only Plex API. All audio/artwork passes through the same origin. Tokens are sent upstream in headers and never returned to the browser. Host allowlisting is required for LAN deployments. `/api/health` is liveness; `/api/ready` checks Plex connectivity. The server supports byte ranges for seeking and a headers-only connection deadline, so long audio streams are not cut off by a request timer.

The browser owns playback, queue decisions, preferences and simulation rendering. Each visitor listens independently. `app.js` wires these modules:

| Module | Responsibility |
| --- | --- |
| `genre-atlas.js` | Perspective-projected genre/album clusters, touch/mouse orbit and zoom, accessible filters |
| `next-room.js` | Connection scoring, three choices at ten seconds, staged or immediate detours |
| `curator.js` | Repeatable track identities from the cover palette, preview and local persistence |
| `album-look.js` | Saturation-aware source pigments and genre interpretations |
| `artwork-budget.js` | Shared decoded-artwork byte accounting and optional-copy eviction |
| `material-character.js` | Gloss, viscosity, soft/pastel or intense treatments within the source hue families |
| `analysis-core.js` | Stereo FFT power, RMS/peaks, novelty and onset candidates |
| `analysis-worklet.js` | Audio-clock analysis on a silent branch, independent of the renderer |
| `audio-analysis.js` | Worklet lifecycle, compatibility fallback and signal envelopes |
| `rhythm.js` | Confidence-gated live tempo estimate and bounded musical motion |
| `mapping.js`, `defaults.js` | User mapping validation and the approved A baseline |
| `vendor/` | Minimal immutable fluid-wallpaper engine snapshot and checksums |

The browser media element owns audible output directly, including element volume. Native playback stays with the Expo Audio playlist; the proposed [native audio architecture](features/native-audio-architecture.md) records that owner and the blocked physical platforms. Optional captured-stream analysis is a separate silent branch, unavailable on browsers without captureStream. Volume and fades do not change the captured input features. Analysis startup and rendering never gate Play. Pauses, seeks and track changes reset analysis history. See [browser playback continuity](features/browser-playback.md) for the lifecycle diagram, background transition policy and verification limits.

The 2048-sample Hann windows advance by 512 samples. Band powers combine both channel spectra, retaining anti-phase energy. Median/MAD novelty thresholds and refractory periods separate sustained energy from transient pulses. BPM remains an estimate. See [AudioWorklet processing](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorkletProcessor/process).

Genre space uses Canvas2D perspective projection rather than a second WebGL context. Gestures are scoped to its canvas. DOM genre chips and record cards remain keyboard/touch alternatives. At most 72 covers and 32 genre labels are drawn at once, with a capped pixel ratio, event-driven drawing and reduced-motion behavior. Library cards load incrementally. Decoded covers share the [artwork memory budget](features/artwork-memory-budget.md).

The server's optional `DATA_DIR` persists bounded genre/mood/style cache entries and the local [evidence store](features/evidence-store.md). A failed evidence database does not block streaming. Browser identities, A/B mappings and measured tempos remain local to each browser. Credentials, personal library files and browser exports must not enter the repository.


## Facts-first context API

[The context API contract](features/album-facts-api.md) owns the new fixed read-only routes and diagram. A bounded startup-loaded local corpus is independent of Plex requests and playback; the default corpus is explicitly sample data. No provider fetching or narrative generation occurs in the request path.
