# Facts-first album context API

Immediate scope accepted 18 December 2026: short, relevant, directly sourced facts give design a concrete data contract. The [album biography vision](album-biography.md) remains the long-term direction; generated prose, interpretation, gossip and narrative assembly are deferred.

## Prototype boundary

Implement a fixed, read-only `/api/v1/context/albums` index and `/api/v1/context/albums/{id}` detail response. The default corpus is three explicitly labelled, manually curated public samples. This is a working API prototype, not automated sourcing, a complete catalogue, a private-library export or a Plex edition match. No UI, provider accounts, cloud AI or installation changes are part of this slice.

```mermaid
flowchart LR
  F[Curated facts JSON: public samples or configured local corpus] --> V[Bounded load and strict schema/provenance validation]
  V -->|Valid| S[Versioned read-only context store]
  V -->|Missing or invalid| U[Context API unavailable; playback remains independent]
  R[GET or HEAD request] --> H[Existing Host and method boundary]
  H --> S
  S --> I[Album index or concise fact detail]
  I --> D[Design can render facts, credits, artwork state and source links]
```

## Data contract

Every response has `schemaVersion: 1` and `mode: sample` or `curated`. Album IDs are context-store IDs, not Plex IDs. Each album declares `identity: album-level` or `edition-confirmed`; no sample claims edition matching. Detail contains album metadata, `coverage: partial|complete`, people, concise facts, artwork metadata, sources and explicit missing categories. `complete` refers only to the declared facts corpus, not exhaustive real-world history.

Facts have an ID, category (`release`, `credit`, `recording`, `award`, `review`), album/track subject, short label/value, related person IDs and nonempty source references. Reviews retain named reviewer/publication/date and original numeric scale; they are attributed review records, not objective quality or consensus. Track-specific subjects require an explicitly listed track. No narrative or generated-summary field is accepted.

Artwork is optional metadata: role, creator, source URL and rights state. A null asset URL with unreviewed rights is not a renderable licensed image. Unknown, absent and unavailable data stay explicit. Sources use HTTPS URLs without userinfo or query strings; the API never fetches supplied URLs. Every visible fact has source provenance. Consumers render text as text and do not treat dataset content as HTML.

## Design priorities

- Default surface: record identity and a few concise, useful facts; never require narrative text or a quota of facts.
- Facts may directly answer who produced it, where/when it was recorded, who made the sleeve, or which named review/award exists.
- People and source IDs support structured links without extracting names from prose.
- Missing track data, unconfirmed edition and unreviewed artwork have deliberate empty states.
- The first API does not rank scandals, infer emotions/genre/BPM, write biographies or affect playback.

## Operation and failure behavior

The server loads `context/sample-albums.json` by default. Set `SLEEVE_FACTS_FILE` to an operator-controlled local JSON file for a curated corpus. This path is server configuration, never a query parameter. Loads are capped at 1 MiB and 100 albums. The corpus is validated once at startup; restart to replace it. Invalid/missing custom files make context requests return 503 with a generic message, while existing health/playback APIs remain available. No invalid-file contents, filesystem paths or credentials are returned.

Index/detail support GET and HEAD under the existing Host allowlist; writes remain 405. Query parameters are rejected. Unknown IDs return 404, malformed context requests 400. This adds no proxy, file-serving or arbitrary lookup endpoint. Both container variants include the same context module and sample corpus.

## Verification and next steps

Unit and HTTP integration checks must cover provenance validation, malformed/missing datasets, unknown IDs, query/Host/method boundaries, sample labelling and independence from Plex credentials. Run the existing required application checks after integration. No browser/device evidence is implied by API tests.

The next collection slice can populate this contract from approved deterministic adapters, with identity review and evidence retention rules from the source register. Before UI integration, evaluate the response against several record layouts; before production enrichment, decide corpus persistence, provider refresh and exact Plex-to-context mapping. See `docs/api/album-facts.openapi.json` for the machine-readable contract.

### Verified prototype evidence

On 18 December 2026, repository checks, all 58 Node tests, workflow validation and Expo type checking passed. The default multi-worker web export crashed inside Node/V8; the same export completed with `npm --prefix apps/listener run export:web -- --max-workers 1`. Docker runtime/build checks were not performed because the local Docker engine was unavailable. No browser journey, physical-device evidence or installation is claimed.
