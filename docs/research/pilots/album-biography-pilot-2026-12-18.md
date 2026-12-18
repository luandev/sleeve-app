# Album biography pilot — 18 December 2026

Three public research dossiers test the [accepted album biography vision](../../features/album-biography.md). This was manual research plus bounded metadata/search probes, not a deployed scraper, rights-cleared media collection or match to private library editions. No full articles, lyrics, images, audio or videos were downloaded into the repository. The [provider probe JSON](album-biography-provider-probe-2026-12-18.json) records public identifiers, asset links and failures.

## What was actually attempted

- Public web discovery and source inspection for three contrasting records: a heavily documented relationship/studio story, an archive-rich final album, and a specialist metal record with a lighter public narrative.
- One MusicBrainz release-group search per album with client identification and spacing; one bounded retry for each initial failure. One successful CAA release-group metadata fetch. No library-wide collection or private Plex export.
- Opened source text is distinguished below from search-index-only leads and unavailable pages. Dates attached to archived pages are checked against the underlying work, not mistaken for the crawler's date.

## Coverage snapshot

| Album | Human story | Artwork evidence | Reception | Main limitation |
| --- | --- | --- | --- | --- |
| Fleetwood Mac — Rumours (1977) | Participant-associated institutional essay plus attributed retrospective reporting | Live CAA metadata returned **two assets both labelled Front**; named visual credits found in a separate catalogue edition | Strong retrospective account; contemporary review leads found but originals not inspected successfully | Abundant retelling can repeat one evidence chain; exact edition and contemporaneous critical balance remain unresolved |
| David Bowie — Blackstar (2016) | Official credits, museum archive context, designer interview and attributed producer reporting | Official artwork credit and a specific CC-licensed graphic shown in the Creative Commons interview | A dated pre-release review was located through indexed text; later reception needs a broader independent sample | Initial API 503; retry selected no exact-title candidate. Neither original artwork download nor full early review was archived |
| Alestorm — Back Through Time (2011) | Accessible specialist review supports a playful, self-aware track/genre story | Official label's indexed copy credits the illustrator; page retrieval failed, so asset/reuse verification remains open | One fully inspected contemporary review with date, author and original score | Thin first-person narrative in this small search; metadata API 503 persisted and no asset licence was established |

These are discovery outcomes for three selected examples. They are not representative coverage percentages or proof that an album lacks a story when this probe did not find one.

## 1. Rumours — relationships and exacting studio work

**Biography opening to evaluate:** People whose relationships were breaking apart kept making music together. The record's emotional directness sits alongside painstaking studio craft. The [Library of Congress-hosted essay](https://lcweb2.loc.gov/static/programs/national-recording-preservation-board/documents/Rumours.pdf), by producer/engineer Ken Caillat and Daniel Hoffheins, connects the relationship upheaval to the songs and describes the master tapes deteriorating through repeated use. This is an attributed participant-associated retrospective, not an institution certifying every interpretation. It supports a human story with both conflict and achievement.

**People/track thread:** [Rob Hughes's retrospective](https://www.loudersound.com/features/how-rumours-took-fleetwood-mac-to-the-peak-of-success) quotes participants about the studio atmosphere and connects the Buckingham/Nicks breakup to songs. Treat recollections as recollections; follow its interview/memoir chain before presenting an intimate allegation. The pilot does not promote the more lurid search headlines into established fact.

**Visual thread:** A [catalogue edition](https://musicbrainz.org/release/081ea37e-db59-4332-8cd2-ad020cb93af6) records photography/art direction involving Herbert Worthington and graphic design by Desmond Strobel. That is distinct from the release selected by CAA's release-group endpoint. Its two front-image records establish discoverability only: neither a booklet nor reusable image rights was established, and the two assets have not been visually compared for duplication.

**Reception:** The Caillat/Hoffheins essay gives a strongly positive retrospective account. An original 1977 Rolling Stone review URL was inaccessible; a fan-hosted transcription and a dated Record Mirror scan are research leads, not a verified contemporary review sample. Do not turn later acclaim into “everyone loved it on release.”

**Best candidate experience:** Follow a song into an attributed relationship story, then into the studio work and authored sleeve. **Missing:** inspected contemporary criticism, first-person cross-checks, exact-edition matching and cleared assets.

## 2. Blackstar — mortality, creative work and visual authorship

**Identity/people:** The [official album page](https://www.davidbowie.com/blackstar/) gives the 8 January 2016 release, Bowie/Visconti production credits, the musicians and Barnbrook artwork credit. This supports contributor navigation without deriving credits from a narrative article.

**Biography opening to evaluate:** The album appeared two days before Bowie's death. The [V&A archive article](https://www.vam.ac.uk/articles/blackstar-and-spectator) places album/video material alongside an unrealised project, The Spectator, and shows the continuing creative work around this period. Its proposed connections between projects remain interpretation. [Pitchfork's 13 January 2016 report](https://pitchfork.com/news/62907-david-bowie-was-planning-another-album/) attributes follow-up-album plans to Visconti. Together these sources resist reducing every decision to a predetermined farewell.

**Visual thread:** In a [Creative Commons interview](https://creativecommons.org/2016/02/26/jonathan-barnbrook-interview/), Barnbrook discusses grief, fan response and the sharing gesture around the artwork; a specific displayed Blackstar graphic is credited **CC BY-NC-SA 4.0**. That is meaningful asset-level evidence, not permission to reuse every album image, museum photograph or video. The linked original asset site was inaccessible and no original graphic was downloaded. [It's Nice That's designer interview](https://www.itsnicethat.com/articles/jonathan-barnbrook-david-bowie-blackstar), dated 24 November 2015, also provides a pre-release design perspective.

**Reception:** [Guardian review](https://www.theguardian.com/music/2016/jan/07/david-bowie-blackstar-review-a-spellbinding-break-with-his-past): positive pre-release reception, dated 7 January 2016; indexed text only, not full-page inspection. Keep pre-death criticism separate from subsequent memorial interpretation; this pilot did not establish a broad audience consensus.

**Best candidate experience:** Compare the pre-release visual perspective with later grief and archival discoveries while keeping collaborators and track entities connected. **Missing:** canonical API match, a directly fetched original licensed asset and a fuller before/after reception sample.

## 3. Back Through Time — humour, craft and specialist reception

**Biography opening to evaluate:** A playful record can have a human identity without an imposed tragedy. [MetalMike's Metal Crypt review](https://www.metalcrypt.com/reviews/6401/alestorm-back-through-time-review), published 20 June 2011, gives **4/5** and discusses how Scraping the Barrel responds to the band's repetitive-concept criticism through self-aware humour. That is a critic's reading of the track, not proof of every author's intention. It provides an album-to-track-to-reception connection with the right tone.

**People and visuals:** [Napalm's album page](https://napalmrecords.com/english/back-through-time-cd.html) was found through indexed label copy crediting Ingo Römling/Monozelle; full retrieval failed. A [MusicBrainz edition page](https://musicbrainz.org/release/4ba461dc-6414-4dd2-a8c3-5464190a72b9) exposes Lasse Lammert/studio and performer relationships in indexed material, but the automated identity lookup did not succeed. These are useful leads requiring edition review, not an exact private-library match.

**Media:** [Napalm's official Shipwrecked video listing](https://www.youtube.com/watch?v=ggyC0FOzqHM), published 20 May 2011, supplies a period promotional-media lead. Only the listing/description was inspected; the video was not watched, downloaded, transcribed or cleared for reuse. An auto-generated distributor listing for another track exposed a later release date, illustrating why platform-upload/reissue dates must not replace original album chronology.

**Reception:** The dated Metal Crypt review is one inspected positive professional/specialist viewpoint. Other catalogue and review results were found, but no balanced press or audience sample was established. Community anecdotes about band conflict or royalties were not promoted into the biography without stronger evidence.

**Best candidate experience:** Explore the record's deliberate theatrical identity, an amusing track-level critical interpretation, credited craft and period artwork/media leads. **Missing:** independent first-person production interview, inspected original visual asset/licence and broader reception.

## Provider and collection lessons

1. **Narrative richness varies.** Relationship conflict, mortality and humour can all support the vision; there should be no fixed drama quota or mandatory scandal slot.
2. **Provenance is part of the story.** Participant memoir, institutional interpretation, professional criticism, promotional copy and fan notes require different labels. A copied interview is not independent corroboration.
3. **Chronology changes meaning.** Preserve release, recording, interview, review, archive update and asset-posting dates separately.
4. **Discovery and collection are different.** Search-index text can identify a lead while full retrieval fails. A missing fetch is not missing history or permission to bypass a restriction.
5. **Identity needs stronger matching.** The first pass selected one album release group; two searches returned 503. On one bounded retry, Blackstar had no selected exact-title result and Alestorm still returned 503. Build resume/backoff and review of title variants rather than a silent fallback to an unrelated record.
6. **Artwork roles and rights need evidence.** Two front images do not constitute a booklet. The Blackstar graphic's specific licence is stronger evidence than a general cover URL, but still has conditions and original-asset verification outstanding.
7. **Reception needs viewpoints, not a mood score.** Record who reacted, when and in what context. A positive archive essay, a single review and audience consensus are different things.
8. **Start with a dossier view.** A coherent introductory portrait with linked people, tracks, images and dated viewpoints is more defensible than an automatic feed of dramatic trivia. Expand this small, biased sample before choosing default UI or promising coverage.

## Next evaluation

Ask the owner to compare these three biography openings and choose which thread they would actually open while listening. Then expand the pilot with an obscure record, a live album, a contested edition and a non-English record. Keep exact-edition matching, evidence inspection and rights assessment as explicit tasks. None of these findings authorise a new provider account, paid service, bulk scraping or automatic narration.
