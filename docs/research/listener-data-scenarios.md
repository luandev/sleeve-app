# Listener data and usage scenarios — discovery proposal

Reviewed **18 December 2026**. Status: design hypotheses for owner evaluation, not implemented features, measured collection coverage or validated usability findings. This document owns the proposed data-to-listener-value mapping. The [source register](music-data-sources.md) owns provider access/reuse findings; [interface discovery](../features/design-discovery.md) and the [design system](../design-system.md) own product principles and component standards.

## Research and UX consultation

This proposal combines the existing album-first design direction, public product references and a second agent's UI/UX critique. No external designer or research participant was contacted. Competitor features demonstrate patterns, not proof of demand in Sleeve or permission to reuse their data.

- [Spotify About the Song](https://newsroom.spotify.com/2026-02-06/about-the-song-beta/) uses short story cards inside the listening experience: a reference for concise, optional context.
- [Spotify SongDNA](https://newsroom.spotify.com/2026-03-24/songdna-announcement-beta/) exposes collaborators, samples and covers as navigable relationships: a reference for discovery through credits.
- [Roon album views](https://help.roonlabs.com/portal/en/kb/articles/albums) and [Discover](https://help.roonlabs.com/portal/en/kb/articles/discover) connect extended metadata to browsing and collection discovery.
- [Apple Music Classical](https://support.apple.com/en-ca/guide/apple-music-classical/deve2c01269e/web) provides access to album booklets: a reference for a deliberate reading/artwork mode.
- [NN/G progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/) supports deferring secondary complexity. [Recognition rather than recall](https://www.nngroup.com/articles/recognition-and-recall/) supports showing a contributor's role and related records in context rather than making listeners remember names and search manually.

UX recommendation: collect data that answers a listener's question or enables a useful action. Collecting more fields is not itself a product outcome.

## What data earns a place?

| Priority | Data to collect | Proposed use | Visibility and limits |
| --- | --- | --- | --- |
| Essential foundation | Album concept, exact release edition, recording/work IDs, title, artist, track order/duration, artwork association | Attach every story, credit and lyric to the right subject | Identity is essential even when mostly invisible. Show edition differences on request. Never silently substitute a studio recording for a live version. |
| Essential foundation | Per-assertion source, supporting evidence where permitted, revision/date, rights, uncertainty, corrections | Prevent wrong facts; support attribution, refresh and correction | Put a readable source near the fact; keep raw provider diagnostics in a deeper view. Unknown is a legitimate state. |
| High value | Recording/production stories and artist-reported inspiration | Offer a reason to listen more closely | Short supported stories, not trivia quotas. A listening cue must have evidence; do not invent an instrument, technique or timestamp. |
| High value | Performers, writers, producers, engineers and explicit roles at album/track level | Answer who made a sound and find another record sharing a contributor | Show a few relevant people first; full credits on demand. A shared producer is a factual connection, not proof two records sound alike. |
| High value | Recording dates/places, studios and album-era lineup | Explain how and where the album came together | Distinguish recording, release, reissue and later performance dates. Store approximate dates without false precision. |
| High value | Cover designer/photographer, image roles, front/back/booklet assets and captions | Make a meaningful digital sleeve | Only matched and permitted assets; avoid an undifferentiated image gallery. Captions and accessible text matter alongside zoom. |
| Useful depth | Album-related events: recording, release, lineup changes, notable performances and exhibitions | A compact timeline of the album's place in the band's story | Events must directly relate to the album/artist and have evidence. Do not fill the view with unrelated world history. |
| Useful depth | Verified covers, samples, interpolations and other recording relationships | Trace creative connections into the local collection or a saved research list | Preserve relationship type and direction. Coverage and rights are unmeasured; do not promise a complete graph. |
| Optional, preference-dependent | Lyrics, timing, translations and documented interpretations | Read or follow the words during listening | Separate rights/provider decision. Wrong-version or unlicensed lyrics are not an acceptable fallback. User demand may raise priority, but lyrics need not block the other scenarios. |
| Specialist depth | Equipment, technical recording notes, complete personnel and detailed edition identifiers | Deep research for enthusiasts | Equipment is interesting when it explains something audible or a production decision; a list of model numbers alone may add little. |
| Low priority by default | Exhaustive charts/awards/sales, follower counts, generic long biographies, scraped reviews and arbitrary trivia | No clear core listener action established | A chart milestone or biography detail can become a useful story when directly relevant. Do not collect the whole category just to populate a screen. |

Provider IDs, licences and job/cache metadata are not low-value clutter: they are essential infrastructure. They simply do not belong in the main listening view.

## Six scenarios for evaluation

These describe proposed interactions, not current capabilities or factual stories about a named album.

| ID / listener question | Proposed interaction and data | What would make it valuable? | Failure/fallback |
| --- | --- | --- | --- |
| **A — Tell me one thing worth listening for** | While an album plays, open Explore this record and read a short sourced production story. Optionally expand its evidence or a supported listening cue. | It changes what the listener notices without requiring a long reading session. | No verified story: offer core record details; never generate filler or interrupt audio. |
| **B — Who made that sound?** | Open current-track credits, see person + role, then inspect other records in the local collection sharing that contributor. Save one for later or deliberately queue it after the album. | A credit becomes a meaningful discovery rather than a dead-end name. | Album-level credit must not masquerade as track-specific. If no local connection exists, say so; browsing never starts playback. |
| **C — Which version am I hearing?** | Open the edition label and compare the selected release with the original album concept: date, track list, bonus material and supported remaster/version details. | It resolves actual confusion about an edition or lyric match. | Ambiguous match: show candidates and allow correction. Do not claim a mastering difference is audible merely because a release is labelled remastered. |
| **D — Let me explore the sleeve** | Open front/back/booklet material, zoom, read captions and discover the artwork contributors. | It feels like spending time with a record and reveals something worth seeing or reading. | Missing booklet: show available artwork without empty tabs. Provide accessible captions/text; no claim that every album has a booklet. |
| **E — Where does this album fit in the band's story?** | Open a compact recording-to-release timeline with relevant lineup, studio, performance or exhibition events. Expand a directly related interview/source. | It explains this album's place in the band's development. | Sparse evidence: use a brief era overview instead of a decorative timeline. Avoid irrelevant biography or unsupported causal links. |
| **F — Let me just listen** | Stay with artwork, current track and transport. Explore is available but there are no unsolicited pop-ups, auto-advancing facts, videos or narration. | The enrichment feels optional and never competes with the record. | Closing a sheet restores focus; audio/queue/position survive. Reduced motion and large text remain usable. |

Lyrics are an additional candidate scenario: “Let me follow the words.” Evaluate personal demand separately from the six above and before selecting a hosted provider. Narrated fact delivery is also separate; it must not be inferred from interest in reading stories.

## Proposed UI hierarchy

1. **Listening surface:** album, artist, track, artwork, persistent transport and a labelled Explore this record action. No metadata dashboard.
2. **First reveal:** concise album context, one or two strong stories when available, and a few useful contributor connections. The proposed quantities are prototype choices, not fixed content quotas.
3. **Deliberate depth:** full credits, edition comparison, timeline, artwork/booklets and sources. Hide unavailable categories rather than create empty navigation.

Do not create one tab per provider. Use stable readable surfaces over the fluid; maintain touch targets, text scaling, keyboard/focus order and screen-reader structure. Never expose raw confidence percentages without calibration: use understandable labels such as “Edition not confirmed” or “Sources disagree.” Each fact remains attached to its album/edition/track while the listener explores it.

```mermaid
flowchart TD
  L[Listening: album and persistent transport] -->|Choose Explore| O[Concise record overview and available stories]
  L -->|No interaction| Q[Quiet listening without interruptions]
  O --> S[Story and source]
  O --> C[Contributor and local collection connections]
  O --> E[Edition detail]
  O --> A[Artwork and booklet]
  O --> T[Relevant album timeline]
  C -->|Explicit save or after-album choice| N[Listener-controlled next record]
  S -->|Close| L
  C -->|Close| L
  E -->|Close| L
  A -->|Close| L
  T -->|Close| L
  O -->|Missing or uncertain data| F[Honest unavailable state or correction]
  F --> L
```

## What the engine should store first

Start with linked subjects and evidence-backed assertions, not prewritten provider-shaped pages. An assertion needs a subject, relationship/value, qualifiers (edition, track, role, date precision), source evidence and reuse policy. Separate a source-backed assertion from the short prose generated to present it. Preserve manual corrections and source disagreements across refreshes.

Useful data relationships include recording → contributor → role, release → recording session → studio/place, release → artwork → creator, and album → dated event. The product should be able to ask “which of my other records shares this person?” without scraping an article again. Do not assume an LLM-generated paragraph establishes any relationship.

## Evaluation plan before implementation

1. Prepare dossiers for about **20 varied albums**; inspect identity correctness, fact coverage, rights and retrieval effort before polishing screens.
2. Select **8–12** representative examples for owner walkthroughs, including sparse data, an ambiguous edition, a compilation and a live recording. These are subsets of the same pilot, not two separate ingestion projects.
3. Mark each candidate data item **show me / only when I ask / don't need**. Rank scenarios A–F and say whether lyrics should join the first scope.
4. Observe whether the listener can answer the question, identify the relevant edition, inspect a source, return to listening and deliberately save a useful next record.
5. Record incorrect matches and misleading claims as failures. More taps, longer reading time and a larger database are not automatically signs of success.
6. Use the results to choose the first ContextSheet/components and provider adapters. Availability and usefulness both matter; an attractive scenario with poor coverage should not dictate the default layout.

Initial recommendation for discussion: **A + B**, with **C** as a correctness foundation, **F** as the default behavior, and **D/E** as optional depth. The owner has not accepted this prioritisation yet.

## Accepted album biography direction — 18 December 2026

The owner accepted [the album biography vision](../features/album-biography.md). It now owns the gathering requirements and album-centred narrative direction: human relationships, making the record, track specifics, visual authorship, contemporary/later reception and consequences. The earlier A/B-first recommendation above is superseded; the scenarios remain evaluation tools rather than an accepted implementation order. See the [three-album pilot](pilots/album-biography-pilot-2026-12-18.md) for actual evidence and gaps.

## Current scope decision - 18 December 2026

The immediate design basis is the [facts-first API](../features/album-facts-api.md), with short sourced facts and deliberate missing-data states. Narrative scenarios in this discovery document remain long-term exploration, not implementation requirements for this slice.
