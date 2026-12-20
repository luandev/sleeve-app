# Versioned card evidence store

Decision and implementation record for [#72](https://github.com/luandev/sleeve-app/issues/72). This store persists versioned card evidence beside the existing JSON sample corpus. It does not call a provider, add a public write route, or change stream delivery. Identity rules stay in [edition identity](edition-identity.md). Job ownership stays in the [research contract](research-contract.md). Interrupted-copy examples stay in [schema recovery fixtures](schema-recovery.md). Lease examples stay in [cache event fixtures](cache-event-fixtures.md).

A worker that dies while persisting an edition must leave one valid revision. Reopening the database keeps the last complete revision, keeps a correction, and makes a replay idempotent. Corrupt or newer data is refused without overwrite. The previous compatible backup can be restored. A failed database leaves streaming available.

```mermaid
flowchart TD
  A["A worker dies while persisting an edition"] --> B{"Can the last valid state be reopened?"}
  B -->|Yes| C["Keep one valid revision, the correction and an idempotent replay"]
  B -->|No| D["Reject corrupt or newer data without overwrite"]
  D --> E["Restore the previous compatible backup"]
  F[Failed database] --> G[Streaming stays available]
```

## Schema

Schema version is 1. Records are keyed by library namespace, subject kind and id, edition or recording, provider, locale and schema revision. Each evidence row stores field scope, source, rights, retrieval time, expiry and evidence version. Claims, source records, permitted asset references, jobs and correction history stay in separate tables. Jobs use a unique key, a 5000 ms lease and a compare-and-set revision. Corrections are stored separately and survive refresh.

| Concern | Rule |
| --- | --- |
| Migration | Open creates schema version 1. A newer version is refused and left unchanged. |
| Atomic commit | Evidence and the visible revision commit in one transaction. An interrupted commit leaves the last complete revision. |
| Quotas | One store keeps a byte quota of 65536 evidence bytes. A write that would exceed the quota is refused. |
| Retention | The last 8 snapshot revisions stay. Older snapshots are dropped. |
| Negative cache | A confirmed absence is stored separately from an error. |
| Rights withdrawal | A withdrawn row cannot be served. |
| Backup | A compatible backup restores the previous valid copy. A corrupt backup cannot replace a valid copy. |
| Readers | WAL mode allows a second reader while a writer holds the store. |
| Streaming | A failed database leaves the read-only stream routes available. |
| Disk full | A write that cannot allocate pages is refused. The last complete revision stays. |
| Files | A changed file fingerprint invalidates derived facts. The correction stays. |
| Outage | Last good permitted data stays readable after a provider failure. |

## Replay

The check is `node --test tests/evidence-store.test.mjs`. It uses temporary files, invented subjects and a fake clock. It replays the [#91](https://github.com/luandev/sleeve-app/issues/91) lease cases against actual storage and checks correction durability.

## Limits

These checks do not prove a live provider, disk-full hardware, or physical-device playback. Parent acceptance stays with #69.
