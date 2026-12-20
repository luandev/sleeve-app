# Portable development and releases

Status: host-independent policy. Server management is outside application scope. Server operators choose when and where to install releases; no deployment worker, target inventory, host credentials or machine-specific tests belong here.

```mermaid
flowchart TD
  C[Focused change and proposed diagram] --> W[Local web and synthetic API tests]
  C --> A[Android type, bundle and platform tests]
  W --> CI[Unprivileged CI and isolated container smoke]
  A --> CI
  CI -->|Failure or missing evidence| X[No release publication]
  CI -->|Accepted source and passing checks| P[Publish exact tested artifact]
  P --> O[Operator reviews release independently]
  O --> M[Operator performs manual installation and recovery]
```

## Boundaries

CI uses synthetic or anonymized fixtures and disposable containers. It must not connect to a personal machine, private library or deployment dashboard. Publication credentials are separate from untrusted PR execution. Registry names derive from repository configuration, not personal device identities. Existing image publication remains gated by tests and exact source/image identity.

Web journeys and API contracts are the development baseline. Android compilation is a build check; an installable Android build, emulator test and physical-device test are distinct evidence levels. Android release remains conditional on appropriate evidence. Stable readiness cannot be inferred from JavaScript export. Other platform adapters may remain in source without becoming release targets. Surface status and the export hold are recorded in the [platform matrix](platform-matrix.md).

## Ownership

This document owns build/test/publication policy. [Solo-developer and agent rules](solo-agent-rules.md) own the protected-main merge gate. [Deployment](../deployment.md) owns generic operator guidance. [The roadmap](../../plan.md) owns milestone scope. Hardware inventory, private hostnames, addresses, filesystem layouts, operational logs and deployment history stay outside this repository. Keep published metadata and retained artifacts subject to the same portability and privacy review.
