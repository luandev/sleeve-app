# Edition case fixtures

Proposed synthetic identity cases for [#90](https://github.com/luandev/sleeve-app/issues/90). These fixtures give [#8](https://github.com/luandev/sleeve-app/issues/8) invented library copies and candidate releases. They are not a matcher, a provider lookup, or a private-library export.

Each case names a local album, keeps library IDs separate from invented release and track IDs, and records an expected decision. Two same-year pressings with indistinguishable evidence produce two abstentions and no confirmed edition. One exact release identifier with consistent tracks resolves only that copy.

```mermaid
flowchart LR
  A[Invented inputs] --> B[Validate case structure and invariants]
  B -->|Valid| C[Examples for parent #8]
  B -->|Invalid| D[Fail with case name]
  C --> E[Fixture-only decision check]
  E -->|Same-year indistinguishable pressings| F[Two abstentions]
  E -->|Exact identifier and consistent tracks| G[One confirmed edition]
  E -->|Missing date or conflicting copy| H[Abstain]
```

## Scope

The fixture file is `tests/fixtures/edition-cases.json`. The check is `node --test tests/edition-cases-fixtures.test.mjs`. The check validates names, duration units, separate ID namespaces, expected decisions and the negative cases. It does not import identity runtime code or contact a metadata provider.

Duplicate titles, a remaster with a bonus disc, a live version, a compilation and a missing date stay in the corpus so a later matcher can withhold the wrong sleeve. These fixtures do not prove a production match, artwork rights or a corrected mapping.
