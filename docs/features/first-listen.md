# First listen · integrated preview

On-demand context in the browser reference and Expo listening room. Refs #10.

```mermaid
flowchart TD
  A[Current Plex album and ordered tracks] --> B[Open sleeve]
  B --> L[Compute listening time and longest track from local metadata]
  B --> I[Read context index]
  I -->|Unique artist + title + year| D[Recheck detail identity and filter album facts]
  D -->|Valid| F[Question, credits and source links with edition disclaimer]
  I -->|Unavailable or ambiguous| L
  D -->|Missing or stale| L
  F -->|Hide suggested match| L
  B -->|Close or change album| C[Discard pending result without touching playback]
```

The [context API](album-facts-api.md) supplies optional sourced credits. Each Plex ID owns its own tracks. Matching is a suggestion only. No edition, track, review or artwork attribution is inferred. No external lookup receives listening history. The player stays mounted throughout.
