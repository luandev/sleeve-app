# Provider rights and withdrawal

Decision record for [#119](https://github.com/luandev/sleeve-app/issues/119). This register says whether Sleeve may display, cache or refresh a field from each source. It does not call a provider, store copyrighted samples, or implement the later provider layer in [#9](https://github.com/luandev/sleeve-app/issues/9). The access findings stay in the [source discovery register](../research/music-data-sources.md). Album-card display rules stay in [album cards](album-cards.md).

Unknown rights default to unavailable. A blocked or revoked source cannot serve or refresh restricted bytes or excerpts. The permitted local alternative stays available: local library metadata, the local cover, or owner-supplied lyrics.

```mermaid
flowchart TD
  A["Local metadata, artwork, press photos, credits, lyrics and release-era reporting"] --> B{"Use permitted and still current?"}
  B -->|Yes| C["Attribute and display"]
  B -->|No| D["Block access and retire cached copy"]
  W[Withdrawal while cached] --> D
  U[Unknown rights] --> D
```

## Register

Terms were reviewed on **2026-12-20**. Each row cites the primary terms page used for that decision. This is a product rule, not legal advice.

| Source | Field | Display | Cache | Attribution | Expiry | Region | Removal | Terms | Local alternative |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Local library | local metadata, credits, artwork | permitted | local library | library tags | until library refresh | owner library | drop when the library record is removed | this document | Keep the local album id, title, artist, year and cover. |
| Owner-supplied lyrics | lyrics | permitted | owner-supplied file | owner-supplied file | until the owner removes the file | owner library | drop when the owner removes the file | [source register](../research/music-data-sources.md) | Use a local `.lrc` or `.txt` file. Possession is not redistribution. |
| MusicBrainz core | local metadata, credits | permitted | allowed | MusicBrainz identity, CC0 core data | refresh on identity change | worldwide, subject to local law | drop on withdrawal or identity correction | [MusicBrainz data licence](https://musicbrainz.org/doc/About/Data_License) | Keep the local library identity when a match is withheld. |
| MusicBrainz supplementary | credits | review | noncommercial review | MusicBrainz, CC BY-NC-SA 3.0 | recheck commercial use before retain | worldwide, subject to local law | drop if commercial use is unresolved | [MusicBrainz data licence](https://musicbrainz.org/doc/About/Data_License) | Keep local tagged credits and withhold supplementary notes. |
| Wikidata | local metadata | permitted | allowed | Wikidata structured data, CC0 | refresh on identity change | worldwide, subject to local law | drop on withdrawal or identity correction | [Wikidata licensing](https://www.wikidata.org/wiki/Wikidata:Licensing) | Keep the local library identity. |
| Wikipedia text | release-era | permitted | allowed with attribution | article link, CC BY-SA 4.0 | refresh when the cited revision changes | worldwide, subject to local law | drop copied text on withdrawal; keep the source link | [Wikipedia copyrights](https://en.wikipedia.org/wiki/Wikipedia:Copyrights) | Link the article and withhold copied paragraphs. |
| Wikipedia images | artwork | unavailable | forbidden | per-file licence required | none until a file licence is reviewed | per-file | do not store Wikipedia image bytes | [Wikipedia copyrights](https://en.wikipedia.org/wiki/Wikipedia:Copyrights) | Use the local cover or a reviewed Commons file. |
| Wikimedia Commons | artwork, press photos | review until a file licence is recorded | per-file after a reviewed licence | file author and licence | recheck the file licence before retain | per-file | drop bytes if the file licence is withdrawn or unknown | [Commons reuse](https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia) | Use the local cover, or withhold the photo and keep a source link. |
| Cover Art Archive | artwork | unavailable | forbidden | archival availability is not a reuse licence | none until image rights are reviewed | per-image | do not store Cover Art Archive bytes without a reviewed licence | [Cover Art Archive](https://musicbrainz.org/doc/Cover_Art_Archive) | Use the local cover. Keep the release id and image role. |
| LRCLIB | lyrics | unavailable | forbidden | API access is not a lyrics licence | none | unknown | do not store LRCLIB lyric bytes or excerpts | [LRCLIB API documentation](https://lrclib.net/docs) | Use owner-supplied local lyrics or mark lyrics unavailable. |
| Genius | lyrics | unavailable | forbidden | official terms were not retrieved | none | unknown | do not store Genius lyric bytes or excerpts | [Genius developer documentation](https://docs.genius.com/) | Use owner-supplied local lyrics or mark lyrics unavailable. |
| Discogs | local metadata | unavailable | forbidden | API terms were not retrieved in this review | none | unknown | do not store Discogs API content until terms are reviewed | [Discogs API terms](https://support.discogs.com/hc/en-us/articles/360009334593-API-Terms-of-Use) | Keep local library metadata and MusicBrainz core identity. |
| Journalism | release-era | unavailable | forbidden | no universal reuse permission | none | per-site | do not archive articles; keep a citation link | [source register](../research/music-data-sources.md) | Cite the source and withhold copied article text. |

MusicBrainz API reads also require a client identity and at most one call per second. Non-commercial API use is free; commercial API use needs a separate review. See the [MusicBrainz API](https://musicbrainz.org/doc/MusicBrainz_API).

## Decisions

- **Permitted.** MusicBrainz core identity and Wikidata structured data may be displayed and cached with the recorded attribution. Local library metadata, the local cover and owner-supplied lyrics stay on the machine that already holds them.
- **Blocked.** LRCLIB and Genius lyrics, Cover Art Archive bytes, Wikipedia images, Discogs API content and copied journalism stay unavailable. Unknown rights take the same path.
- **Revoked.** Withdrawal while a copy is cached retires the cached bytes or excerpt. The restricted payload cannot be served or refreshed. The local alternative remains.

The check is `node --test tests/provider-rights.test.mjs`. The policy module is `context/provider-rights.mjs`. Invented payloads such as `invented-bytes-amber` stand in for restricted bytes. No lyric, photo or article sample is stored.

## Limits

This record does not prove a live provider lookup, a commercial licence, or a physical-device review. Discogs terms were not retrieved in this review, so that source stays unavailable. Invented Retry-After and expiry examples are in [provider expiry fixtures](provider-expiry.md). The cached lookup layer is in [metadata provider layer](metadata-provider.md). Parent acceptance for later cards stays with [#9](https://github.com/luandev/sleeve-app/issues/9), [#11](https://github.com/luandev/sleeve-app/issues/11), [#12](https://github.com/luandev/sleeve-app/issues/12) and [#77](https://github.com/luandev/sleeve-app/issues/77).
