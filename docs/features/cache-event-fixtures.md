# Cache event fixtures

Proposed synthetic cache traces for [#91](https://github.com/luandev/sleeve-app/issues/91). These fixtures give [#72](https://github.com/luandev/sleeve-app/issues/72) invented lease, revision and restart examples. They are not a cache store, a worker, or a provider lookup.

Each case uses a fake clock, two worker IDs and two revision numbers. The traces cover lease expiry, a corrected identity, overlapping demand and a restart. An expired lease recovers once. A revision 1 write after revision 2 wins leaves revision 2 visible. A replay before expiry needs zero provider requests.

```mermaid
flowchart LR
  A[Invented inputs] --> B[Validate case structure and invariants]
  B -->|Valid| C[Examples for parent #72]
  B -->|Invalid| D[Fail with case name]
  C --> E[Fake clock replay]
  E -->|Replay before expiry| F[Zero extra provider requests]
  E -->|Overlapping demand| G[One lease holder]
  E -->|Expired lease after restart| H[Recover once]
  E -->|Revision 1 after revision 2| I[Corrected revision stays visible]
```

## Scope

The fixture file is `tests/fixtures/cache-events.json`. The check is `node --test tests/cache-events-fixtures.test.mjs`. The check validates names, millisecond units, expected cache results and the negative cases. It does not import cache runtime code or contact a metadata provider.

A lease lasts 5000 ms from the grant. The first fill may use one provider request. A later replay before that lease expires serves the cached revision and adds zero provider requests. A second worker that asks for the lease and then tries a provider call while the first lease is held is ignored. A write succeeds only for the current lease holder and only when the revision is newer than the visible revision. After a restart, the visible revision and lease expiry remain. These fixtures do not prove a production store, disk-full recovery, or a live worker restart. Interrupted schema upgrades are in [schema recovery fixtures](schema-recovery.md). Job ownership and live priority are in the [research contract](research-contract.md). Actual storage replay is in the [evidence store](evidence-store.md).
