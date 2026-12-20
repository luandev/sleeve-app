# Music data sources — discovery register

Reviewed: **18 December 2026**. Status: research and proposed provider selection, not implemented integrations or blanket legal clearance. This is the owning source-access/reuse register for the album research engine. The later permitted-use and withdrawal decision is [provider rights](../features/provider-rights.md). The [delivery plan](../../plan.md) owns product scope; album identity, provider, context, artwork and lyrics stories remain separate implementation work.

Scope: every source discussed in the discovery conversation, plus directly relevant free-key candidates. This is a curated register, not an exhaustive inventory of the web. “Free” refers to the stated access tier, not unlimited requests, unrestricted storage, guaranteed coverage or a permanent price commitment. No accounts, keys, subscriptions or integrations were created for this research.

## Reading the register

- **Account-free:** a public read route exists. Writes, higher limits or particular collections may still need authentication.
- **Free with registration:** an account/application key is needed for the proposed API use; free-use conditions still apply.
- **Conditional:** access, licensing or product eligibility needs further verification. Do not enable unattended collection yet.
- **Reuse decision:** track permission to fetch, retain, display and redistribute independently. Publicly readable does not mean open-licensed. Software being MIT/open source does not license the content it retrieves.

## A. Free public reads without a new account

| Source / route | Useful for Sleeve | Access and reuse position | Proposed decision |
| --- | --- | --- | --- |
| [MusicBrainz API](https://musicbrainz.org/doc/MusicBrainz_API) | Album/release/recording/work/artist IDs, editions, credits and relationships | Public metadata reads need no key. Identify the client and respect the one-request-per-second limit. [Core data is CC0; supplementary data has different terms](https://musicbrainz.org/doc/About/Data_License). Free noncommercial API service is separate from data licensing; commercial use needs review. | **Start here:** identity backbone; map exact editions before enrichment. |
| [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) | Cross-provider identifiers, people, places, dates, linked entities | Public reads; structured entity data is CC0. Other namespaces have different licensing. Preserve references and uncertainty even where attribution is not mandatory. | **Start here:** link albums, artists, studios and places. |
| [Wikipedia / Wikimedia APIs](https://www.mediawiki.org/wiki/Wikimedia_APIs/Access_policy) | Album/band history, recording narratives and references to original sources | Basic public reads need no login. Identify Sleeve, obey limits and retain applicable attribution/licence/revision information. Text and images do not necessarily share a licence. | **Start here:** evidence-backed narrative research; follow citations to stronger primary sources. |
| [Wikimedia Commons](https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia) | Band, studio, venue and instrument photographs; historical illustrations | Public file/metadata access. Check the individual file licence, creator, attribution and restrictions; do not assume every Wikipedia image is a Commons file. [Machine-readable metadata](https://commons.wikimedia.org/wiki/Commons:Machine-readable_data) helps, but needs validation. | **Start here:** accept only supported file-level reuse terms. |
| [Cover Art Archive](https://musicbrainz.org/doc/Cover_Art_Archive/API) | Edition-specific front/back covers, discs, booklets and packaging | Public GET/HEAD access indexed by MusicBrainz release ID. [Archival availability is not an unrestricted image licence](https://musicbrainz.org/doc/Cover_Art_Archive). Rights and display/storage policy remain separate. | **Pilot:** retain release identity and image role; decide asset use individually. |
| [Library of Congress API](https://www.loc.gov/apis/json-and-yaml) | Historical recordings, photographs, posters and music-related collection records | No API key/authentication; rate limits apply. Collection availability and rights vary. Prefer explicitly suitable items from [Free to Use and Reuse](https://www.loc.gov/free-to-use/) and retain each rights statement. | **Pilot:** historical and cultural context. |
| [National Recording Registry essays](https://www.loc.gov/programs/national-recording-preservation-board/recording-registry/index-of-essays/) | Expert accounts of recording history and cultural significance | Public reading without an account. The [Registry FAQ](https://www.loc.gov/programs/national-recording-preservation-board/recording-registry/frequently-asked-questions/) says many essays and recordings are copyrighted. Not a blanket full-text ingestion source. | **Research/link:** use as evidence; copying and persistent full-text storage require a separate decision. |
| [Internet Archive public metadata](https://archive.org/developers/md-read.html) | Discover historical recordings, documents and available files | Public metadata GETs do not require login. Media access varies; restricted items may require an account or be unavailable. Check item-level rights, current automated-access rules and download eligibility separately. | **Pilot:** metadata and explicitly suitable open items only. No assumption that an upload grants reuse rights. |
| [The Met Open Access API](https://metmuseum.github.io/) | Instruments, visual culture, object dates and historical context | No account/key. Selected data are CC0; corresponding Open Access images are public domain. Check object/image eligibility and API terms. | **Optional:** useful contextual enrichment, not a modern-album facts backbone. |
| [Smithsonian Open Access bulk datasets](https://www.si.edu/openaccess/faq) | Instruments, objects, photographs and exhibition context | Public datasets provide an account-free route. Use assets explicitly marked CC0; non-CC0 objects differ. The API is a separate key-based route, listed below. | **Optional:** selected bulk collections, not a whole-dataset import by default. |

## B. Free access with an account/application key

| Source / route | Useful for Sleeve | Account and conditions | Proposed decision |
| --- | --- | --- | --- |
| [fanart.tv](https://fanart.tv/) / [key registration](https://fanart.tv/get-an-api-key/) | Artist backgrounds, logos and album/disc artwork | Advertises free API keys; login is required to generate/view keys. [API documentation](https://api.fanart.tv/) distinguishes project/personal keys and access delays. Obtain file-level copyright information; free API access is not a blanket image licence. | **Optional after artwork policy:** no signup needed for the first pilot. |
| [Last.fm API](https://www.last.fm/api) | Community tags, artist context and discovery relationships | API account/key required. [Usage guidance](https://www.last.fm/api/intro) requires identification and restrained calls; commercial use requires contact, and the API landing page also asks research/academic users to contact them. Review terms before retaining biographies or other content. | **Conditional:** community observations, not objective genre or sonic facts. |
| [AcoustID](https://acoustid.org/) / [web service](https://acoustid.org/webservice) | Fingerprint-based identification of unknown recordings and MusicBrainz links | Application registration/key; free service is for noncommercial use. Recheck key requirements at implementation, especially provider-announced changes affecting 2027. Fingerprinting is an optional identity tool, not an album-story source. | **Optional:** only if metadata matching is insufficient; no audio uploads or fingerprint submissions enabled by this document. |
| [Smithsonian API](https://www.si.edu/openaccess/faq) | On-demand access to the same museum collections | API key registration through api.data.gov. Underlying CC0 eligibility is still item-specific; use public bulk data if avoiding accounts. | **Alternative route:** evaluate free key limits if bulk access proves impractical. |

## C. Accessible or potentially free, but unresolved/restricted

| Source | Discovery finding | What must be resolved |
| --- | --- | --- |
| [LRCLIB](https://lrclib.net/docs) | Plain/synchronised lyrics; anonymous access is described in the [documentation reference discovered during research](https://lrclib.trakteer.id/docs), with optional registration for higher limits. The canonical site links text/Markdown documentation, but those linked pages were not retrievable in this research session. | Reverify canonical access/registration guidance and current terms directly. No blanket lyrics storage/display/redistribution licence was established. Free API access and open-source server code do not clear lyric rights. Pilot coverage only after a rights decision. |
| [Genius developer documentation](https://docs.genius.com/) | Account/application token is expected for developer API metadata and annotations. [Secondary client documentation](https://lyricsgenius.readthedocs.io/en/latest/how_it_works.html) describes separate developer/public interfaces; [another client](https://github.com/scf4/lyricist) explicitly distinguishes metadata API access from lyrics scraping. | Official docs/terms could not be retrieved during this research. Confirm current free access and permitted use before selection. Do not treat a token or a third-party scraper package as permission to archive full lyrics. |
| [Discogs API terms](https://support.discogs.com/hc/en-us/articles/360009334593-API-Terms-of-Use) | Valuable candidate for edition, label, format and credit research. Public data and API access are distinct; search/authentication requirements still need endpoint-level verification before categorising an account-free adapter. | Terms distinguish CC0 and restricted data, include attribution, and impose significant API-content freshness/storage conditions. A permanent local dossier cannot assume unrestricted API caching. Investigate a permitted CC0 dataset route separately; do not assume it solves all API/image restrictions. |
| [TheAudioDB free API](https://www.theaudiodb.com/free_music_api) | Describes limited shared test-key access, while [application guidance](https://www.theaudiodb.com/api_apply.php) says apps should obtain a paid private key. [Pricing](https://www.theaudiodb.com/pricing) separates limited free lookups from paid search methods. | Provider guidance is inconsistent for our intended use. [Terms](https://www.theaudiodb.com/docs_terms_of_use.php) allow official API use for development but require paid subscription for app-store publication and prohibit website scraping. Obtain a clear eligibility decision before shipping an integration. |
| [AcousticBrainz](https://acousticbrainz.org/) | Historical audio-feature data, distinct from AcoustID identification. Search-indexed provider material describes CC0 data and API access, but the live homepage was not retrievable during this research. | Treat as a historical dataset candidate, not a verified maintained service. Recheck project status, dump access, coverage and recording/version matching. Do not invent BPM or infer measured features for unmatched audio. |
| Public artist/label/studio sites, interviews and music journalism | Often the best route to production anecdotes, equipment details and first-person recording stories. public-source search can discover them without a new Sleeve provider account. | No universal free collection/reuse permission. Check each site's access policy, terms and content rights. Prefer factual assertions with citations; retain only permitted supporting material. Links are the fallback, not wholesale article copies. |

## D. Not established as free production sources

Keep these on the comparison list, outside the free-provider shortlist:

- **Musixmatch:** official [developer workspace](https://www.postman.com/musixmatch-dev) and [SDK guidance](https://github.com/musixmatch/musixmatch-sdk) describe a key/plan and licensed integration. Current free production entitlement, lyric coverage and permitted caching were not established. Do not use unofficial mobile credentials or assume that an artist-account free tier covers app development.
- **LyricFind:** a potential licensed lyrics supplier; a free production API entitlement, account terms and storage permission were not verified. Obtain provider documentation and a proposal before selection.

Neither is approved, subscribed to or required for the first dossier pilot.

## E. Resources already available locally

| Resource | Useful role | Boundary |
| --- | --- | --- |
| Existing Plex collection and file metadata | Seed album/track identity, available editions and owned-library links | Existing server-side credentials are already needed; this is not an anonymous public provider. Do not export library dumps or credentials into the repository or public CI. |
| Local `.lrc` / `.txt` files and supplied liner notes | Lyrics, timing and possible credit evidence | No new provider account. Possession does not establish redistribution rights. Any OCR or AI processing must preserve provenance and have an explicit local/external-processing decision. |

## Proposed collection boundary

This diagram describes a future engine, not shipped behavior:

```mermaid
flowchart TD
  L[Local album and edition identifiers] --> I[Resolve album, release, recording and artist identity]
  I --> P[Approved structured provider adapters]
  I --> Q[Public discovery finds candidate primary sources]
  Q --> R[Check source identity, access policy and reuse terms]
  P --> R
  R -->|Permitted| E[Extract supported assertions and permitted evidence]
  R -->|Unclear or restricted| U[Keep permitted metadata/link or mark unavailable]
  E --> D[Persist subject, source, revision, licence and uncertainty]
  D --> V[Generate sourced fact cards and contributor links]
  U --> V
  D --> F[Scheduled bounded refresh; preserve manual corrections]
```

## Requirements carried into the design discussion

1. Preserve **album concept, exact release edition, recording and work** identities separately; never silently attach a remaster's facts to the original edition.
2. Model artists, contributors, studios, places and dated events so credits, recording/production stories and exhibition/live-performance context can be connected.
3. Each assertion records subject, source URL/provider ID, fetched time, source revision, applicable licence/attribution, uncertainty and permitted retention/display behavior.
4. Distinguish structured facts, reported anecdotes, interpretation and generated summaries. Preserve disagreements and missing data; do not fill quotas with invented facts.
5. Use per-provider queues, identification, rate budgets, conditional requests, negative caching, retry/backoff and resumable jobs. Cache only what the source permits.
6. Treat fetched pages and model output as untrusted input: bound sizes/timeouts, validate output, sanitise presentation and protect internal addresses and secrets.
7. Keep credentials server-side and search infrastructure internal. No generic public fetch/proxy route; no account creation, paid API or external audio transfer is authorised by this register.
8. Keep playback independent of enrichment. Missing metadata, lyrics or providers must not stop listening.
9. Pilot approximately **20 deliberately varied albums** before choosing the final UI. Measure identity accuracy, supported-fact coverage, source diversity, missingness, correction effort and retrieval/storage cost.
10. Let those observations shape the product: facts, contributor exploration, artwork or recording timelines should earn their place through actual coverage rather than provider promises.

## Initial selection and open decisions

**Proposed account-free starting set:** MusicBrainz core identity + Wikidata links + appropriately attributed Wikipedia material + Commons assets with supported licences. Evaluate CAA asset policy separately. Use public-source search for discovery; add Library of Congress/archive/museum sources when relevant to the record.

**Not selected yet:** a full-lyrics provider, unrestricted article mirroring, commercial API terms, a hosted AI service or library-wide unattended scraping. First decide personal-LAN versus wider distribution, acceptable licences/attribution and whether any paid provider is worthwhile. Existing coverage claims are documentation findings, not measured results against this music library.

Recheck this register when an adapter is implemented or a provider changes access/terms. Record endpoint probes and corpus results separately from documentation research. All source links above are evidence pointers, not an endorsement of every item hosted by those services.

## Listener value and UI discovery

[Listener data and usage scenarios](listener-data-scenarios.md) maps candidate data to listener questions, interface depth and evaluation scenarios. Those priorities remain proposals until evaluated; this register continues to own provider access and reuse findings.

## Updated gathering contract — album biographies

The accepted [album biography vision](../features/album-biography.md#updated-data-gathering-requirements) owns the revised collection requirements. Providers must support attributed human stories, track/person relationships, artwork authorship and dated critical/audience viewpoints, not just generic metadata. Evidence classes, independent source chains, disputes, chronology and asset-specific rights are required. The [first three-album pilot](pilots/album-biography-pilot-2026-12-18.md) records observed coverage, actual API failures and a targeted internal search test. Access findings in this register still do not imply permission to mirror source material.

## Immediate implementation scope - 18 December 2026

Start with the [facts-first API](../features/album-facts-api.md): concise sourced facts, credits, artwork rights state and attributed review records. Biography generation and narrative assembly remain long-term possibilities. The initial API uses curated public samples; provider automation is not implemented.
