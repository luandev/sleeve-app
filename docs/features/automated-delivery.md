# Portable development and releases

Status: host-independent policy. Server management is outside application scope. Server operators choose when and where to install releases; no deployment worker, target inventory, host credentials or machine-specific tests belong here.

The exact-head merge gate for [#36](https://github.com/luandev/sleeve-app/issues/36) is a dry run. It decides whether a reviewed pull request is still eligible on the exact head. It does not merge, grant write credentials, or execute pull-request code. [Solo-developer and agent rules](solo-agent-rules.md) still own the protected-main inventory.

```mermaid
flowchart TD
  C[Focused change and proposed diagram] --> W[Local web and synthetic API tests]
  C --> A[Android type, bundle and platform tests]
  W --> CI[Unprivileged CI and isolated container smoke]
  A --> CI
  CI -->|Failure or missing evidence| X[No release publication]
  CI -->|Accepted source and passing checks| Review{Exact head, current base, draft, fork or stale approval?}
  Review -->|Draft, stale, untrusted or missing checks| Hold[Keep merge closed]
  Review -->|Current eligible solo head| Merge[Eligible squash merge]
  Merge --> P[Publish exact tested artifact]
  P --> O[Operator reviews release independently]
  O --> M[Operator performs manual installation and recovery]
  Hold --> X
```

## Exact-head merge gate

The checker is `scripts/exact-head-merge.mjs`. The fixture file is `tests/fixtures/exact-head-merge.json`. The check is `node --test tests/exact-head-merge.test.mjs`. A changed head after review, a draft, and an untrusted contribution cannot merge. An untrusted contribution also cannot obtain write credentials. Pull-request execution stays read-only.

| Case | Expected |
| --- | --- |
| current solo head, current base, green checks | eligible merge |
| review on `head-a`, current head `head-b` | closed, changed head |
| draft | closed |
| fork or untrusted contribution | closed, no write credentials |
| stale base, missing, pending or failed check | closed |
| unresolved finding, superseded run, duplicate completion | closed |
| uncertain merge result | held |
| admin bypass of a failing check | closed |
| agent merge attempt | closed |

Live branch protection, auto-merge and credential scopes stay unchanged. This dry run does not prove a hosting-API merge.

## Boundaries

CI uses synthetic or anonymized fixtures and disposable containers. It must not connect to a personal machine, private library or deployment dashboard. Publication credentials are separate from untrusted PR execution. Registry names derive from repository configuration, not personal device identities. [Browser image publication](browser-publication.md) owns archive checks, registry verification and recovery.

Web journeys and API contracts are the development baseline. Android compilation is a build check; an installable Android build, emulator test and physical-device test are distinct evidence levels. Android release remains conditional on appropriate evidence. Stable readiness cannot be inferred from JavaScript export. Other platform adapters may remain in source without becoming release targets. Surface status and the export hold are recorded in the [platform matrix](platform-matrix.md).

## Ownership

This document owns build/test/publication policy and the #36 exact-head merge dry run. [Solo-developer and agent rules](solo-agent-rules.md) own the protected-main merge gate. [Deployment](../deployment.md) owns generic operator guidance. [The roadmap](../../plan.md) owns milestone scope. Hardware inventory, private hostnames, addresses, filesystem layouts, operational logs and deployment history stay outside this repository. Keep published metadata and retained artifacts subject to the same portability and privacy review.
