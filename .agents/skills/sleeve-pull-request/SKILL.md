---
name: sleeve-pull-request
description: Prepare and open a Sleeve feature pull request with diagram and verification evidence. Use when submitting implementation for review.
---

# Sleeve pull-request

Read the [PR contract](../../../docs/development.md#pull-request-contract). Inspect the actual diff and issue completion; do not assume previous summaries are current. Require a committed owning Mermaid diagram for every feature and a matching .changes record. Run npm run check:workflow and relevant application checks. Use the PR template with concrete outcome, issue, an embedded final Mermaid diagram plus its owning-document link, evidence and release impact. Keep the embedded diagram synchronized with the committed one. Prefer a draft if meaningful evidence is pending. Use body files or structured arguments; verify the resulting URL. Do not merge automatically.

Follow the repository safety and portability rules in AGENTS.md before preparing code or hosted metadata. Keep operator machines, private topology, credentials and private conversation/report details out of files, issues, PRs, logs and artifacts. Use synthetic local web/Android evidence; no remote-installation management belongs in this repository. Inspect the exact diff and metadata before publication.
