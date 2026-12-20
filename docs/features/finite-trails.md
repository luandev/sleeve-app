# Finite trail fixtures

Proposed synthetic recommendation traces for [#131](https://github.com/luandev/sleeve-app/issues/131). These fixtures give [#57](https://github.com/luandev/sleeve-app/issues/57) invented tiny-library examples with fixed ids and a seeded ordering. They are not a production recommender, a provider call, or live recommendations. Parent acceptance stays with [#57](https://github.com/luandev/sleeve-app/issues/57). Library paging stays in [library pages](library-pages.md).

Libraries with zero, one and three artists and sparse tags share fixed ids and a seeded ordering. Each candidate records the observed reason and allowed fallback. Attempts stay bounded when every candidate is excluded. A missing genre or tempo never produces a claimed match. Ties stay deterministic. An empty library ends with an honest empty result.

```mermaid
flowchart TD
  A["Libraries with zero, one and three artists and sparse tags"] --> B{"Observed eligible candidate exists?"}
  B -->|Yes| C["Explain selection"]
  B -->|No| D["End with honest empty state"]
```

## Scope

The fixture file is `tests/fixtures/finite-trails.json`. The check is `node --test tests/finite-trails.test.mjs`. The check uses Node built-ins, invented inputs, named cases and explicit expected results. It hashes the invented inputs before and after each replay and requires those hashes to stay unchanged. Production recommendations stay unchanged.

## Cases

A zero-artist library ends with an honest empty result. A one-artist library with no other eligible candidate also ends empty. A three-artist library with sparse tags explains the selected candidate from an observed genre or tempo. A missing genre never produces a claimed genre match. A missing tempo never produces a claimed tempo match. Equal observed matches keep the seeded order. When every candidate is excluded, attempts stay bounded and the result stays empty.

## Verification

Run `node --test tests/finite-trails.test.mjs`. Mutate one expected field to prove the assertion fails, then restore it. A full checkout reads this document. The browser-image verify stage omits `docs/`, so that reduced tree skips the owning-document check. The fixture rows still run.

## Limits

These fixtures do not rank a live library, call a metadata provider, or prove physical-device playback. Parent [#57](https://github.com/luandev/sleeve-app/issues/57) stays open.
