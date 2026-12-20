# PR video evidence from short browser journeys

Advisory clip capture for [#51](https://github.com/luandev/sleeve-app/issues/51) under #21. The required double-run assertion check lives in [browser listening journeys](browser-journeys.md). [Delivery policy](automated-delivery.md) owns publication and [browser playback](browser-playback.md) owns the independent transport gate. Invented timeout, missing-stream and pause-during-retry examples are in [browser fault fixtures](browser-faults.md).

## Review a change

Open **Verify Sleeve → test (24)** for the head, tested merge, selected and omitted journeys, assertion results and recording status. Download the [Actions artifact](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts) while signed in with repository access. Unzip it and play the WebM. The download expires after seven days. Rerun the Node 24 job for fresh evidence. Check that the revision still matches.

```mermaid
flowchart TD
  A[PR change] --> B[Verify Sleeve on Node 24]
  B --> C{Relevant paths or request?}
  C -->|No| D[Record skip in summary]
  C -->|Yes| E[Run up to two journeys on loopback]
  E -->|Pass| F[Decode WebM]
  E -->|Failure| G[Capture screenshot and try video]
  F --> H[Upload seven-day artifact]
  G --> H
  H --> I[Summarize evidence or warn]
  I --> J[Trusted workflow reads metadata]
  D --> J
  J -->|Current same-repo PR| K[Update one bot comment or retire old link]
  J -->|Fork or stale| L[Skip write]
```

## Selection and scope

On PR open, reopen and synchronize, [select.mjs](../../e2e/select.mjs) compares the merge base with the head, counting deletions and both paths of a rename. Documentation, root tests, templates, skills and change records alone skip capture. Unknown code or a failed comparison defaults to browse. To prioritize specific journeys include a standalone line such as `Sleeve preview: playback, settings` in the PR description before the next push. Editing the description alone does not start CI. Manual choices come first, then inferred routes in diff order, reserving a slot for the browser reference unless both slots were requested.

| Journey | Typical changes | Observations |
| --- | --- | --- |
| browse | Expo layout, library, catalog, unknown runtime changes | Search, keep that filter after Close, expand an artist without playback, choose the 2024 edition, check stream 200, open and close credits |
| playback | Transport, queue, player, server | Wait for suggestions after ten seconds, pause, seek, resume, skip with delayed stream 201, then recover a missing stream 202 |
| settings | Preferences, controls | Change volume by keyboard, reopen and verify the value, reset the Studio mapping, and keep playback |
| context | Record notes, context service | Open credits, then simulate a 503 and check the fallback while playing |
| reference | public assets, shared server, recorder | Keep a library search after Close, choose an album, wait for suggestions, reset the mapping, recover a missing stream, open notes and dismiss with Escape |

All Expo routes start with the same selection. Expo uses 430 × 880 except settings, which shares the reference viewport of 1280 × 800. Inspect clipping, focus, readable labels and continuity manually. Reduced motion, silent video and browser clocks cannot establish animation fidelity, audible continuity, Android behavior or physical accessibility. Include separate device evidence for native changes.

## Isolation and failure handling

[Verify Sleeve](../../.github/workflows/ci.yml) reuses the Expo export and installed Chrome. The real Node API talks to a loopback fixture with invented editions, generated artwork, local credits and a range-capable WAV. Fresh contexts block service workers and off-origin HTTP. Only validated WebMs up to 15 MiB each, failure screenshots and results.json are selected for upload. No traces, storage exports, private Plex settings or external hosting.

Setup and recording have separate two- and three-minute budgets. Failures warn in CI. Existing required checks remain independent. The [reporter](../../.github/workflows/pr-preview.yml) only runs once installed on the default branch. It uses default-branch code, checks the PR head and artifact name against the live merge SHA and run attempt, and never downloads PR files or artifacts. Treat clips as PR-provided evidence. Missing associations, forks and denied writes leave the Actions summary as the fallback. No new comment is created for a skipped run.

## Reproduce from the repository root

With Chrome installed and listener dependencies ready, run these commands in a clean checkout.

```sh
node --test e2e/preview.test.mjs
npm run app:web
npm --prefix e2e ci --ignore-scripts
node e2e/node_modules/playwright-core/cli.js install ffmpeg
node e2e/record.mjs browse reference
```

Read the selected files under ignored `dist/preview`. The required journey check is `node e2e/run.mjs`. The recorder exits nonzero for an assertion failure. An encoding failure keeps the assertion result. During the first 20 relevant PRs, check routing, duration, false failures, privacy and stale links. Target 10–25 seconds per clip and zero private captures. Disable the reporter first and remove the optional preview steps if rollback is needed.
