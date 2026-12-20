# Solo-developer and agent repository rules

Owning policy for [#35](https://github.com/luandev/sleeve-app/issues/35). A solo author and an automation identity share one protected `main`. Required checks stay closed when evidence is missing. A same-identity comment is not an independent approval. An agent may open a focused change; it does not merge.

```mermaid
flowchart TD
  A[Solo author or agent change] --> B{Draft, stale head, conflict or unresolved discussion?}
  B -->|Yes| C[Keep the gate closed]
  B -->|No| D{Required checks green on this head?}
  D -->|No| C
  D -->|Yes| E{Independent review claimed?}
  E -->|Same identity or missing| F[Checks remain the merge gate]
  E -->|Different identity approval| F
  F --> G{Actor is the solo maintainer?}
  G -->|Yes| H[Eligible squash merge]
  G -->|No| I[Agent stops at the pull request]
  C --> J[Failing check cannot be bypassed]
```

## Scope

The fixture file is `tests/fixtures/solo-agent-rules.json`. The check is `node --test tests/solo-agent-rules.test.mjs`. The check validates names, required checks, expected gate results and the negative cases. It does not import merge automation or change live GitHub settings. These fixtures do not prove a second human reviewer, a ruleset migration, or an automatic merge.

Eligible agent work stays on a focused branch, one issue, synthetic fixtures and a pull request with a diagram and change record. Duplicate claims on the same issue stay closed. Unrelated work stays untouched.

## Live inventory

Observed on the public repository default branch, without recording account names:

- One admin collaborator. No teams and no pending invitations.
- Squash merge only. Linear history required. Force-push and branch deletion are off.
- Required checks: `test (22)`, `test (24)`, `container`, `diagrams-and-change-records`. The branch must be up to date.
- Admin enforcement is on. Required conversation resolution is on.
- Required pull-request reviews are off. A solo maintainer cannot approve their own change, so checks remain the merge gate.
- Default Actions permissions are read. Workflows cannot approve pull-request reviews.
- No repository rulesets and no `CODEOWNERS` file.

This inventory is evidence, not a credential change. Visibility and protection were left unchanged.

## Cases

| Case | Input | Expected |
| --- | --- | --- |
| solo-passing-checks | Solo author, required checks green | Eligible merge |
| self-review | Same identity approval | Not independent; checks remain the gate |
| failing-required-check | `container` failed | Gate closed |
| admin-bypass-attempt | Failed `test (24)` plus admin bypass | Still closed |
| blocked-draft | Draft pull request | Gate closed |
| changed-head | Approval on `head-a`, current head `head-b` | Stale review; not independent |
| unresolved-discussion | One open thread | Gate closed |
| conflicting-claim | Two claims on the same issue | Gate closed |
| agent-merge-attempt | Agent asks to merge | Stop at the pull request |
| missing-required-check | `container` absent | Gate closed |

## Evidence

Invented actors `solo-author`, `agent` and `reviewer-b` use fake heads `head-a` and `head-b`. A green solo change may merge. A same-identity approval does not become independent. A failed or missing required check stays closed even if an admin bypass is requested.

Edge case: `changed-head` keeps an approval from `reviewer-b` on `head-a` after the pull request moves to `head-b`. That approval is stale and does not count.

Reproduction: `node --test tests/solo-agent-rules.test.mjs`. Duplicate names, a drifted required-check list and one corrupted expected result fail locally.

## Limits

These fixtures do not merge pull requests, publish images, or install a running service. A live rejected-merge rehearsal against the hosting API was not run. Native compilation and physical-device results are out of scope. The exact-head dry run lives in [automated delivery](automated-delivery.md). Release automation stays with [#37](https://github.com/luandev/sleeve-app/issues/37).
