# Session app logs

Settings → App logs helps reconstruct a failure without collecting listening history. Keep a bounded in-memory timeline separate from the playback measurement ring. There is no upload or persistence.

```mermaid
flowchart TD
  W[Web exception or rejected promise] --> S[Select known event and safe fields]
  N[Native JS exception] --> S
  N --> D[Delegate to existing native handler]
  R[Render failure] --> S
  R --> F[Show safe recovery and retry]
  A[API, player, preferences and visual events] --> S
  S --> L[Bounded session timeline]
  L --> U[Settings app logs]
  U --> V[Filter or inspect selectable rows]
  U --> C[Clear session records]
```

Use fixed event descriptions, an allowlisted error class, HTTP status, elapsed milliseconds and numeric source locations. Never copy raw exception text, stack strings, file paths, URLs, identifiers, headers, preset data or media metadata. Avoid frame and playback position updates. Preserve browser defaults and the prior native handler. A fatal process exit or reload loses the timeline.

## Debugging a problem

Open Settings → App logs. Clear the timeline, reproduce the issue and reopen the tab. Check Error or Warning first, then All to see the preceding player actions. Entries are newest first. The counter groups consecutive identical events within two seconds. The latest 100 rows remain available until clear or restart. Select text to copy the time, event code and safe details. Bundle coordinates refer to the running build. Check Listening → Playback diagnostics separately for measured stalls.

## Verification

Run `node --experimental-strip-types --test apps/listener/tests/app-log.test.mjs` to check limits, redaction, browser cleanup and native handler delegation. After `npm run app:web`, run `node e2e/app-logs.mjs` with the synthetic library. At 390 and 1311 px the browser check covers error and rejection events, filtering, reopening, clearing and playback continuity. Native fatal behavior requires device testing.
