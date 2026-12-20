# Agent development workflow

This is the owning standard for issues, feature development, pull requests and release preparation. Start with [AGENTS.md](../AGENTS.md); use the relevant [repository skill](../.agents/skills/) rather than loading every skill. The protected-main merge gate is [solo-developer and agent rules](features/solo-agent-rules.md).

```mermaid
flowchart LR
  I[Issue and acceptance criteria] --> D[Proposed feature diagram]
  D --> B[Focused branch and implementation]
  B --> V[Tests and updated owning documentation]
  V --> P[PR with diagram and release note]
  P --> R[Review and authorized merge]
  R --> N[Release preparation and evidence]
  N --> A[Authorized publication and deployment]
```

## Issue contract

Search existing open and closed issues first. Describe one listener or maintainer outcome, observable acceptance criteria, dependencies, scope and verification. Reuse existing priority/area/kind labels and a milestone from [the v1 plan](../plan.md); do not invent delivery dates or assign people without instruction. Link blockers rather than duplicating their work.

Every feature issue must include a proposed Mermaid diagram or link to its owning diagram before implementation. A small interaction flow is enough for a small feature. Diagrams are mandatory even for UI-only features; show user action, state change and resulting behavior. Infrastructure features show the affected delivery or data flow.

## Development contract

Use a focused branch such as `feat/28-artist-cards`. Inspect the working tree first and preserve unrelated changes. Map acceptance criteria to verification. Keep playback independent of rendering and preserve the approved A baseline. Update the owning document alongside code, with links from related documents instead of copied rules.

### Mandatory diagram lifecycle

1. Before implementation, create or update a proposed diagram in the issue or a feature document under `docs/features/`.
2. During implementation, revise it when behavior or boundaries change.
3. Before review, commit the final Mermaid diagram in the owning Markdown documentation. Label planned behavior explicitly; describe what is implemented and its limitations in prose.
4. In the PR, link that document and explain the diagram change. Reviewers check that arrows, ownership and error paths match the code.

Choose the smallest useful diagram: flowchart for interactions/state, sequence diagram for playback/provider requests, state diagram for transport, deployment diagram for delivery. Show cancellation, failure or fallback paths when relevant. A decorative diagram unrelated to the change does not satisfy the requirement. Documentation describing a feature must include its diagram or link to the single owning diagram. Pure spelling/link fixes need not manufacture a new diagram.

## Pull request contract

Use a Conventional Commit style title (`feat(library): group albums by artist`). State the trigger, resulting behavior and issue link; `Closes #N` only for fully completed issues, otherwise `Refs #N`. Provide meaningful test evidence and limitations, distinguishing browser checks, native compilation and physical-device results. Embed the actual final Mermaid diagram in the PR body, synchronized with the owning documentation; also link that document and the release note. Open a draft while evidence is incomplete. Do not merge or deploy merely because a skill was invoked.

For every feature PR, add a JSON record in `.changes/` with `type`, `summary` and `diagram` (repository-relative Markdown path containing Mermaid). This couples release notes to maintained documentation and lets CI reject missing or dangling diagrams. Fixes with behavior changes should use the same record. A reviewer still evaluates diagram correctness; CI checks presence and linkage, not meaning or renderability.

## Release contract

Write audience-facing change records as work is completed; do not turn raw commit logs into release notes. Allowed types: added, changed, deprecated, removed, fixed, security. `npm run release:notes` prints a deterministic draft from the records without changing versions, consuming records, tagging or publishing. Review the draft against accepted issues and artifact/device evidence. At release preparation, curate CHANGELOG.md, choose the version deliberately, update versions and archive consumed records together in a release PR. Preserve unreleased records for work outside that release.


## Sources and choices

- [Agent Skills specification](https://agentskills.io/specification): portable, small SKILL.md entrypoints with progressive disclosure; shared policy lives here.
- [GitHub flow](https://docs.github.com/en/get-started/using-github/github-flow): focused branches and reviewable PRs keep unrelated work independent.
- [Keep a Changelog](https://keepachangelog.com/en/1.1.0/): curated human-readable changes. Per-change JSON records avoid contention on one shared unreleased section.
- [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/): consistent PR titles aid scanning; they do not automatically authorize a version bump or release.
- [Semantic Versioning](https://semver.org/): deliberate compatibility signaling, with pre-1.0 limitations stated explicitly.

Mandatory diagramming is this project's explicit requirement. It is not a claim that these external standards require diagrams.

## Portable verification and release boundary

Use local web/synthetic API checks and Android build/platform checks. Keep private deployment targets, credentials, topology and remote-execution workflows outside source and test fixtures. Publish portable artifacts only after exact-source tests and isolated smoke checks. Installation and rollback are manual operator actions outside repository automation. Keep an explicit device-evidence gate for applicable native/stable claims.
