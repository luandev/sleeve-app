# Schema recovery fixtures

Proposed synthetic schema-upgrade traces for [#122](https://github.com/luandev/sleeve-app/issues/122). These fixtures give [#72](https://github.com/luandev/sleeve-app/issues/72) invented interrupted-copy, replay and backup examples. They are not a database, a migration runner, or a production store. Cache lease examples stay in [cache event fixtures](cache-event-fixtures.md).

The corpus uses two invented records and a local correction at schema version one. An interrupted copy restores the last complete revision. The check must replay twice and keep one correction. An unknown newer version is refused without changing the current copy. A corrupt backup must not replace the valid copy.

```mermaid
flowchart TD
  A["Two invented records and a local correction at schema version one"] --> B{"Migration committed and verified?"}
  B -->|Yes| C["Open upgraded snapshot"]
  B -->|No| D["Restore previous valid copy"]
  N[Unknown newer version] --> R[Refuse and leave the current copy unchanged]
  K[Corrupt backup] --> R
```

## Scope

The fixture file is `tests/fixtures/schema-recovery.json`. The check is `node --test tests/schema-recovery.test.mjs`. Snapshots stay in memory. The check hashes the invented inputs before and after each replay and requires those hashes to stay unchanged. Database implementation stays in #72. The production store is the [evidence store](evidence-store.md).

## Limits

These fixtures do not prove a production SQLite store, disk-full recovery, or a live worker restart. Parent acceptance stays with #72.
