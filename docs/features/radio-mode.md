# Radio Mode — proposed follow-on milestone

Status: planned, not implemented; outside the v1.0 release gate. This extends the original occasional-radio-host idea into a shared, always-running station. No provider, paid usage or public broadcasting deployment is selected by this plan.

## Station experience

A listener chooses a station and joins its current position instead of starting a private queue from track one. The programme continues with zero listeners and survives reconnects/restarts through persisted schedule state. A server-owned monotonic programme timeline and bounded prepared horizon own music/narration segment ordering. An architecture spike chooses actual encoded streaming versus a synchronized segment manifest after measuring codec, seeking, mobile background support, drift, music-reactive analysis and voice-off behavior.

The LLM proposes programmes ahead of time using station intent, genre/mood, reliable BPM and energy, time/day context, recent plays and artist cooldowns, album/track relationships, collection availability and explicitly opted-in aggregate listener feedback. Unknown features remain unknown. A deterministic validator enforces available library IDs, diversity, energy bounds, duration and station policies; the model never directly mutates the live playback queue or improvises at a track deadline. Protect a short committed horizon so new suggestions do not churn music already scheduled. Explain selection reasons without presenting generated claims as facts.

Join, leave, reconnect, voice preference and personal playback are explicit controls. Rejoining returns to Live, with bounded drift correction; a personal pause does not pause the station for everyone. Manual track selection deliberately exits to personal album mode. Personal genre preferences may influence station proposals only under a documented aggregate policy; one listener cannot silently take over a shared stream.

```mermaid
flowchart TD
  C[Catalog, verified features and station policy] --> P[Ahead-of-time LLM programme proposal]
  F[Opted-in aggregate feedback and recent-play history] --> P
  P --> V[Deterministic ID, diversity and policy validation]
  V -->|Accepted| H[Persist bounded prepared horizon]
  V -->|Invalid, late or unavailable| D[Deterministic music-only fallback]
  D --> H
  S[Sourced album and artist facts] --> N[Grounded script, expressive TTS and cached insert]
  N -->|Ready within budget and cooldown| H
  N -->|Unavailable or late| D
  H --> T[Authoritative station timeline continues without listeners]
  T --> J[Join current programme position]
  J --> A[Persistent client audio service and OS controls]
  A --> G[Track identity, music features and fluid]
  J -->|Disconnect or personal pause| R[Reconnect to Live explicitly]
  R --> J
  J -->|Choose personal album| E[Leave station for personal listening]
```

## Host and reliability contract

Speech uses expressive intonation with configurable voice/style/frequency and short, sparse inserts at natural boundaries. Source-linked facts, transcripts and persistent topic/script cooldowns prevent invented trivia, obvious filler and repetition. Provider/voice licensing, latency, credentials and cost need a decision before enabling generation. No music audio or identifiable listening history goes to the LLM/TTS provider by default.

Mixing, headroom, ramps and ducking belong to the audio service. Narration should normally sit between tracks or over a deliberate transition bed; do not routinely speak across vocals or key song sections. Provide host-off, transcript and leave-station controls. The architecture decision must specify how host-off preserves the shared timeline (for example separately addressable voice/music stems); do not promise per-listener skip without resolving time alignment. Missing or late narration is omitted, never a reason to stall music. Music-only fallback, provider budgets, cache limits, cancellation, metrics and restart recovery are required.

Acceptance requires deterministic schedule fixtures; invalid/late provider output; exhausted catalog and repeated-artist constraints; at least two clients joining/rejoining; zero-client continuation and restart recovery; physical-device OS/background playback; measured drift and music-to-fluid coherence; transcript/host-off accessibility; and a sustained outage/cost-cap run. The architecture spike sets measurable latency/drift/retention limits before implementation.

[Delivery plan](../../plan.md) owns release scope. Existing audio, identity, sourced facts and catalog work are prerequisites, not duplicated implementations.
