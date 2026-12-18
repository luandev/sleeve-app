# Album biography vision

> Long-term vision. The immediate implementation is the [facts-first API](album-facts-api.md); narrative assembly is deferred.

Accepted by the owner **18 December 2026** as a product direction. This is the owning vision and gathering contract, not a claim that an engine, interface or complete corpus has shipped. [Source access/reuse](../research/music-data-sources.md) and [pilot evidence](../research/pilots/album-biography-pilot-2026-12-18.md) remain separate authorities.

## Enter the world of a record

Sleeve reveals the human life inside an album: what its creators were living through, what happened between them, what happened in the studio, and why the record mattered then and continues to matter.

An album biography joins the music, the people, the artwork and its public life. Ambition, friendship, humour, generosity and breakthroughs belong alongside grief, excess, rivalry, betrayal, scandal and failure. The writing can be intimate, funny, uncomfortable, raw or devastating when the evidence calls for it. Let each record determine its emotional range; there is no compulsory tragedy, scandal or uplifting ending.

The album is the central entity. Tracks, band members, producers, engineers, partners, managers, artists, studios and events become connected entrances into its history. Their inclusion must explain this record or its reception, rather than assemble unrelated personal gossip.

## Five connected strands

1. **People and relationships:** collaborators, friendships, romances, conflicts, overlooked contributions and the surrounding people who affected the work.
2. **Making the record:** creative intention, studio atmosphere, financial pressure, decisions, experiments, accidents, abandoned ideas and craft.
3. **Tracks:** supported origins, contributions, version changes, creative disputes and links to the album's events. A lyrical interpretation is labelled as such; it is not silently converted into authorial intent.
4. **Public life:** cover design, photography, packaging, promotion, performances/exhibitions, press criticism, audience evidence and changing reputation.
5. **Consequences:** effects on careers, relationships, later work and cultural influence, with chronology and attribution.

Art and reception are first-class parts of the album biography. A cover is an authored artefact with a creator, edition, role and story. A review is a dated viewpoint by a particular person/publication; it is not a universal verdict. Contemporary reactions and later reassessments can disagree and should remain visible.

## Evidence and editorial contract

Gossip is treated as attributed testimony or reporting. Distinguish documented events, first-person recollections, reported allegations, disputes, editorial interpretation and unverified leads. A vivid voice must preserve those distinctions. Never blend an allegation into established fact or stitch fragments into invented dialogue.

For allegations about real people, require a named reliable source, relevant context, responses/denials and later corrections where available. Seek corroboration appropriate to seriousness and independence; two articles copying the same interview are one evidence chain. Exclude unsourced rumours from presented biography. Keep research leads visibly separate. Contested recollections can themselves be interesting without forcing a definitive account.

Source-backed accounts may contradict the easiest narrative. Preserve counter-evidence and the date the account was given. An artist's death after release does not establish that every creative decision was a knowingly final farewell. Later events should not be projected into an earlier recording session without evidence.

## Updated data-gathering requirements

- **Identity:** separate album concept, release edition, recording and work; preserve original release, reissue and source publication dates. A public research pilot is not a match to the owner's exact Plex edition.
- **People and roles:** persistent person/organisation IDs, role, time span, relation to album/track, and attribution. Include visual contributors and relevant surrounding people, not only performers.
- **Events:** event type, subjects, place, date/precision, relationship to album and independently supported consequences. Model recording, release, performance and exhibition separately.
- **Claims and stories:** subject, assertion, evidence class, attributable speaker/reporter, source URL, publication/updated/retrieved dates, source locator, independent evidence chain, dispute/response/correction state and uncertainty. Keep short narrative presentation separate from the underlying claims.
- **Reception:** named reviewer/publication, date, contemporary/retrospective classification, opinion summary, score only with its original scale, relevant market/context, and evidence of audience response separately from professional reviews. No single-review consensus or uncalibrated aggregate.
- **Artwork/media:** creator, asset role, associated edition, caption, context, source link, exact reuse terms, attribution and permitted transformations. Cover availability does not imply back-cover/booklet availability; licence applies to a particular asset, not everything on a page.
- **Discovery:** approved structured adapters plus bounded public-source discovery for artist/producer interviews, institutional archives, design interviews and dated criticism. Search results are leads until their underlying evidence is inspected.
- **Retention:** keep only permitted source material, structured assertions and evidence locators; do not mirror articles, lyrics, images or videos indiscriminately. Track retrieval failures separately from absent content. Credentials stay server-side; the search service remains internal.
- **Curation:** retain uncertainty, disagreement and manual corrections. Rank material by relevance, evidence and explanatory value, not scandal intensity or a target number of facts.
- **Product independence:** enrichment, provider failures, reading and artwork browsing never own playback. No automatic narration, pop-ups or forced emotional pacing is authorised by this vision.

```mermaid
flowchart TD
  A[Album concept and edition] --> I[Resolve subjects: people, tracks, assets, events]
  I --> D[Structured sources and targeted search]
  D --> E[Inspect source, date, evidence chain and reuse terms]
  E -->|Supported and relevant| C[Claims with attribution, chronology and disputes]
  E -->|Unverified or inaccessible| L[Research leads or explicit gap]
  C --> B[Album biography: people, making, tracks, public life, consequences]
  B --> V[Optional stories, artwork and reception views]
  C --> R[Sources, corrections and refresh history]
  L --> R
  P[Persistent audio] -. independent of enrichment and reading .-> V
```

## Design implications and pilot gate

Replace the earlier tentative A/B-first recommendation with a coherent album portrait as the organising goal. Story cards, contributor links, artwork and timelines are entrances into that portrait. They are candidate presentations to evaluate, not a requirement to build every view at once. Existing usability/accessibility and quiet-listening principles still apply.

First inspect three contrasting public dossiers, then expand to the proposed roughly twenty-album pilot. Measure edition correctness, human-story evidence, track connections, visual assets and their rights, contemporary versus later reception, independent sources, unresolved conflicts and collection effort. Prefer explicit gaps over forced narrative completeness. The first [three-album pilot](../research/pilots/album-biography-pilot-2026-12-18.md) records actual findings and failed probes.

## Immediate scope: facts first — 18 December 2026

The owner reduced the immediate scope to concise, sourced hard facts exposed through [the album context API](album-facts-api.md). This biography document remains the long-term vision. Narrative generation, interpretive summaries and gossip/story assembly are deferred; short factual relationships and provenance provide the initial design basis.
