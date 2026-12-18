---
name: sleeve-release
description: Prepare Sleeve changelog and release evidence from completed work. Use for release planning and release pull requests.
---

# Sleeve release

Read the [release contract](../../../docs/development.md#release-contract) and [deployment reference](../../../docs/deployment.md). Check milestone acceptance and unresolved blockers. Run npm run release:notes, curate the output and verify each feature links maintained documentation and diagrams. Prepare version, changelog, artifact evidence and rollback notes in a release PR. Report missing device/OS evidence explicitly. Do not tag, publish, merge, deploy or widen credentials without the user's authorization for that action.


Release portable tested artifacts only. Use local web/synthetic API checks and explicit Android evidence. Installation and recovery are manual operator actions outside this repository; never add a deployment worker or personal-machine target. Do not infer physical-device readiness from compilation.

Follow the repository safety and portability rules in AGENTS.md before preparing code or hosted metadata. Keep operator machines, private topology, credentials and private conversation/report details out of files, issues, PRs, logs and artifacts. Use synthetic local web/Android evidence; no remote-installation management belongs in this repository. Inspect the exact diff and metadata before publication.
