# Provider expiry fixtures

Proposed synthetic retry cases for [#121](https://github.com/luandev/sleeve-app/issues/121). These fixtures give [#9](https://github.com/luandev/sleeve-app/issues/9) invented expiry examples after the [#119](https://github.com/luandev/sleeve-app/issues/119) rights register. They are not a production provider, a live lookup, or a device measurement. Permitted use stays in [provider rights](provider-rights.md).

One permitted source returns 429 and another returns no match. Retry-After is honored on a fake clock. A second identical request is deduplicated. One retry is allowed at expiry. No-match stays distinct from outage. A revoked item is not served stale.

```mermaid
flowchart TD
  A["One permitted source returns 429 and another returns no match"] --> B{"Retry window elapsed and rights valid?"}
  B -->|Yes| C["Allow one request"]
  B -->|No| D["Suppress network work"]
  E["Revoked cached item"] --> F["Refuse stale serve"]
  G["No match"] --> H["Keep no-match distinct from outage"]
```

## Scope

The fixture file is `tests/fixtures/provider-expiry.json`. The check is `node --test tests/provider-expiry.test.mjs`. A small local gate in the test reads invented rows and a fake clock. The check hashes the invented inputs before and after each replay and requires those hashes to stay unchanged. The production lookup layer is in [metadata provider](metadata-provider.md).

The invented sources are `musicbrainz-core` and `wikidata`. `musicbrainz-core` returns 429 with Retry-After 5000 ms. A second request at 1000 ms is suppressed. At 5000 ms one retry is allowed. `wikidata` returns no match, which stays distinct from an outage. A revoked cached item is not served stale.

## Limits

These fixtures do not prove a live provider lookup, a commercial licence, or physical-device review. Parent acceptance stays with #9.

The local check is `node --test tests/provider-expiry.test.mjs`. A full checkout reads this document. The browser-image verify stage omits `docs/`, so that reduced tree skips the owning-document check. The fixture rows still run.
