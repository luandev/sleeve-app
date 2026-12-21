# Switching records and returning to the library

Regression coverage for #53, #82 and #86. [Album cards](album-card-states.md) and #75 describe planned navigation. Keep today's Open sleeve entry usable until that work ships.

```mermaid
flowchart TD
  L[Open library] --> S[Restore in-memory filters, artist and scroll]
  S --> A[Activate artist within existing tile]
  A --> B[Choose another record]
  B --> C{Current request and playable tracks?}
  C -->|No| D[Ignore superseded result or report error]
  C -->|Yes| E[Replace queue and start chosen album]
  E --> F[Keep one successor and matching stream indices]
  F --> G[Play a track or use Next and Previous]
  G --> F
  F --> H[Inspect row without playing]
  H --> L
```

Use a local synthetic album and a queued recommendation. Verify the actual incoming media clock and the active row, not just the presence of a song name. Check geometry at desktop and phone widths. Changing records must work without Stop. Closing the sheet preserves browsing state until a fresh app launch. No catalog data goes into durable preferences.

## Verification

The local Expo web build passed `node e2e/listener-review.mjs` at compact and desktop widths. The browse, playback, settings, context and reference journeys passed, as did the separate desktop Chromium reference playback test. The root suite passed 396 tests. These synthetic checks do not establish physical-device behavior or validate remote catalog matches.
