# Credit subject fixtures

Proposed synthetic album and track credit traces for [#124](https://github.com/luandev/sleeve-app/issues/124). These fixtures give [#10](https://github.com/luandev/sleeve-app/issues/10) invented producer, guest and edition examples after the [#90](https://github.com/luandev/sleeve-app/issues/90) edition fixtures and [edition identity](edition-identity.md). They are not a production credit lookup, a provider call, or device evidence. Parent acceptance stays with [#10](https://github.com/luandev/sleeve-app/issues/10).

An album producer, a guest on track two and two editions share invented names, evidence ids and one missing source. The album producer remains album-scoped. The guest appears only for track two on the matched edition. A mismatched edition withholds the guest and displays the local fallback without invented credits. A missing source withholds that credit.

```mermaid
flowchart TD
  A["An album producer, a guest on track two and two editions"] --> B{"Credit belongs to current subject?"}
  B -->|Yes| C["Display with source"]
  B -->|No| D["Withhold mismatched credit"]
```

## Scope

The fixture file is `tests/fixtures/credit-subject.json`. The check is `node --test tests/credit-subject.test.mjs`. The check uses Node built-ins, invented inputs, named cases and explicit expected results. It hashes the invented inputs before and after each replay and requires those hashes to stay unchanged. Production credit presentation stays unchanged.

## Cases

A matched edition keeps the album producer album-scoped. The guest appears only for track two on that matched edition. Track one withholds the guest. A mismatched edition withholds the guest and displays the local fallback without invented credits. A missing source withholds that credit.

## Verification

Run `node --test tests/credit-subject.test.mjs`. Mutate one expected field to prove the assertion fails, then restore it. A full checkout reads this document. The browser-image verify stage omits `docs/`, so that reduced tree skips the owning-document check. The fixture rows still run.

## Limits

These fixtures do not present live credits, call a metadata provider, or prove physical-device playback. Parent [#10](https://github.com/luandev/sleeve-app/issues/10) stays open.
