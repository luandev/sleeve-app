# Metadata provider layer

Production lookup rules for [#9](https://github.com/luandev/sleeve-app/issues/9). The layer uses the [provider rights](provider-rights.md) register and the [provider expiry fixtures](provider-expiry.md). It does not send listening history or music audio, and it does not add a generic URL proxy.

Two consumers that request the same permitted field share one upstream fetch. A valid cache entry is reused with attribution. Rate limits and withdrawal are honored before any stale reuse. No-match stays distinct from an outage.

```mermaid
flowchart TD
  A["Two consumers request the same permitted field"] --> B{"Is the cached evidence valid for this subject?"}
  B -->|Yes| C["Return the attributed field, origin, fetched time, TTL and licence"]
  B -->|No| D["Honor rate limits and withdrawal before stale reuse"]
  D --> E["Allow one permitted fetch"]
  D --> F["Keep no-match distinct from outage"]
  W["Withdrawn cached item"] --> G["Refuse stale serve"]
```

## Adapters

Each adapter records its inputs, normalized field, origin, fetched time, TTL, licence and negative-result policy.

| Adapter | Field | Input | Origin | Licence | Negative result |
| --- | --- | --- | --- | --- | --- |
| MusicBrainz core | local metadata, credits | MusicBrainz release id | `musicbrainz.org` | CC0 core data | 404 is no-match and is cached as a negative result |
| Wikidata | local metadata | Wikidata Q-id | `www.wikidata.org` | CC0 structured data | 404 is no-match and is cached as a negative result |
| Cover Art Archive | artwork | MusicBrainz release id | `coverartarchive.org` | archival availability is not a reuse licence | artwork bytes stay unavailable |

MusicBrainz reads send a client User-Agent and wait at least one second between calls. Cover Art Archive image bytes are not stored. Unknown, blocked or withdrawn sources do not fetch.

## Cache, budget and fallback

The cache is bounded. Concurrent identical requests share one in-flight fetch. A 429 honors Retry-After and does not start a retry storm. A 503 is an outage. A malformed reply is unavailable. An enrichment opt-out skips the lookup. Live lookup stays off unless `SLEEVE_PROVIDER_LOOKUP=enabled`. Tests use a loopback fake server and make no outbound requests.

`GET /api/metadata` is a fixed read-only route. It accepts `source`, `field` and `release`. It does not accept an arbitrary URL.

## Limits

These checks do not prove a live MusicBrainz, Wikidata or Cover Art Archive lookup, a commercial licence, or a physical-device review. Parent card display stays with later issues. The local check is `node --test tests/metadata-provider.test.mjs`. A full checkout reads this document. The browser-image verify stage omits `docs/`, so that reduced tree skips the owning-document check.
