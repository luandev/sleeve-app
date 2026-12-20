# Research job ownership and live priority

Decision record for [#125](https://github.com/luandev/sleeve-app/issues/125). This contract says who owns a research job, which read-only signal may raise priority, and how skip, crash and a late provider reply behave. It does not persist card evidence, call a provider, or add a public write route. Persistence stays in [#72](https://github.com/luandev/sleeve-app/issues/72) and the [evidence store](evidence-store.md). Cache lease examples stay in [cache event fixtures](cache-event-fixtures.md). Overnight and live ordering stays in [research order fixtures](research-order.md). Permitted use stays in [provider rights](provider-rights.md). The product pipeline stays in [album cards](album-cards.md).

A validated stream read, a preload and an explicit current-track observation are demand hints. They are not listening history. Duplicate demand coalesces on one deduplication key. A current lease and revision may commit evidence once. An obsolete lease or a stale revision is discarded. The lease expiry, revision guard, opt-out, retention limits and configured local timezone are listed below. Unknown live intent stays at bounded low priority. A late provider reply cannot overwrite a correction.

```mermaid
sequenceDiagram
  participant Stream as Validated stream read
  participant Preload as Successor preload
  participant Track as Current-track observation
  participant Job as Deduplicated job
  participant Store as Evidence revision
  Stream->>Job: Raise priority after delivery starts
  Preload->>Job: Coalesce as low-priority demand
  Track->>Job: Raise priority for the observed track
  Job->>Store: Commit once if lease and revision are current
  Job-->>Store: Discard obsolete write
```

```mermaid
flowchart TD
  A["A validated stream read, preload and explicit current-track observation"] --> B{"Lease and revision current?"}
  B -->|Yes| C["Commit evidence once"]
  B -->|No| D["Discard obsolete write"]
  S[Skip] --> E[Demote remaining work and keep the completed result]
  X[Process crash] --> F[Reclaim the expired lease once]
  L[Late provider reply] --> D
  U[Unknown live intent] --> P[Bounded low priority]
```

## Decisions

| Rule | Decision |
| --- | --- |
| Deduplication key | `libraryNamespace`, subject kind, subject id, provider, category, locale and revision. One open job per key. |
| Lease expiry | 5000 ms from the grant, matching the [#91](https://github.com/luandev/sleeve-app/issues/91) evaluation lease. An expired lease may be reclaimed once. |
| Revision guard | A write succeeds only for the current lease holder and only when the write revision is not older than the visible revision. A late revision 1 after revision 2 leaves revision 2 visible. |
| Opt-out | Enrichment opt-out stops new jobs and provider calls. Cached permitted results stay readable. Opt-out is a local setting, not a public mutation route. |
| Retention limits | Keep the last 8 snapshot revisions per subject. Drop older permitted snapshots. A confirmed absence is cached separately from an error. Production quotas stay in #72. |
| Timezone | The overnight window is 01:00–05:00 in the configured local timezone. Daylight-saving shifts follow that zone. |
| Priority signal | After delivery starts, a validated stream read or an explicit current-track observation may raise priority. Range requests, seeks and successor preloads are not unique listens and do not raise now-playing priority. |
| Unknown live intent | If live intent is unknown, the job stays at bounded low priority. |
| Demand and history | Demand hints are ephemeral and coalesced. They are not written to listening history and are not sent to a provider. |
| Skip | Skip demotes remaining work for that subject. It does not erase a completed result. |
| Crash | A process crash leaves the lease until expiry. Recovery reclaims the expired lease once and keeps the last complete revision. |
| Late reply | A late provider reply after a correction or a lost lease is discarded. The correction stays visible. |

No public mutation route or generic proxy is added. Arbitrary GET parameters cannot queue work.

## Replay table

The fixture file is `tests/fixtures/research-contract.json`. The check is `node --test tests/research-contract.test.mjs`. Snapshots stay in memory. The check hashes invented inputs before and after each replay.

| Case | Walkthrough | Expected |
| --- | --- | --- |
| stream-read-raises-priority | A validated stream read after delivery starts | Priority becomes high. History writes stay 0. |
| preload-is-not-unique-listen | A successor preload for the same subject and revision | Demand coalesces. Priority stays low. |
| unknown-intent-stays-low | Live intent is unknown | Bounded low priority. |
| skip-demotes-keeps-result | A completed result, then skip | Remaining work is demoted. The completed result stays. |
| crash-reclaims-expired-lease | A worker crashes, then the 5000 ms lease expires | One recovery. The last complete revision stays. |
| late-reply-rejects-stale-write | Revision 2 correction, then a late revision 1 reply | Revision 2 stays visible. The stale write is discarded. |
| opt-out-blocks-new-jobs | Opt-out, then demand | No new job and no provider call. |
| duplicate-demand-coalesces | Two demands for the same key | One job. |

## Limits

These fixtures do not prove a production SQLite store, a live scheduler, disk-full recovery, or physical-device playback. Parent acceptance stays with #72, #73, #74 and #69.
