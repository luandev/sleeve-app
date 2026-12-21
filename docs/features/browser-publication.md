# Browser image publication

[Issue #48](https://github.com/luandev/sleeve-app/issues/48) extends the existing [portable release workflow](automated-delivery.md). Only the browser reference goes to GHCR. The Expo web candidate has its own smoke test.

```mermaid
flowchart TD
  T[Tests and synthetic browser journeys] --> C[Build once, archive, reload and smoke the browser image]
  C --> A[Bind test time, image ID and archive checksum]
  A --> G{Trusted main, current source, passing checks and fresh matching archive?}
  G -->|No| H[Hold publication]
  G -->|Yes| L[Load and check image ID and source labels]
  L -->|Mismatch| H
  L -->|Match| R{Source tag in GHCR?}
  R -->|Unknown or collision| H
  R -->|Same image| V[Pull by digest and compare with tested image]
  R -->|Confirmed absent| P[Recheck main and push once]
  P -->|Success| V
  P -->|Failure| H
  V -->|Match| M[Record published image manifest]
  V -->|Mismatch| H
```

## Checks and recovery

The Node 24 job records the revision, time, domain/API suite and synthetic journey results. Both Node versions must succeed. The container job verifies that handoff, reloads the saved browser archive and checks the image ID before starting it. A failed health or page check stops the job. PR jobs have read access only.

On a main push, the serialized publisher uses the [web evidence gate](channel-gates.md) with the archive checksum. Its 72-hour window follows the archive retention policy. It checks the downloaded bytes, repository label, source label, image ID and current main revision. Only this job has package write permission. It checks main again immediately before a push and before recording success.

A confirmed missing source tag allows one push. A matching tag lets a retry finish after a lost response or failed metadata upload. A collision, unknown registry response, ambiguous digest, expired check or changed revision stops publication. A push cannot be undone by a subsequent failed check. Investigate any existing tag before a retry. The workflow serializes its own writers and assumes no independent process rewrites source tags. Use the immutable digest in `published-image.json` after verification. Retain the previous verified digest for [manual recovery](../deployment.md).

Run `node --test tests/publish-image.test.mjs` for controlled failures. The tests simulate a failed smoke, missing or cancelled checks, stale source, registry outage, tag collision, changed digest, pulled image mismatch and interrupted write. No registry write is needed.

## Audit of the earlier publisher

[Run 50631907028](https://github.com/luandev/sleeve-app/actions/runs/50631907028) on main at `65da097eba6cf46b083400d2fe499d4baaeb533c` passed both smoke checks. Its [publication job](https://github.com/luandev/sleeve-app/actions/runs/50631907028/job/156233777198) pushed the source tag, pulled it and pulled by digest. The following observations cover that run before this change.

| Observation | Value |
| --- | --- |
| Downloaded `candidate.tar` SHA-256 | `cbea6056280fc0c61bb84e8ff97e62e2fda150aafce8061d84f711df6a03ec5e` |
| Archive OCI index digest, recorded Docker image ID, registry digest and both pull results | `sha256:d4ad7dae7567873b24a7ce6ba2509aad4dbd99cd862787144453c4164cf157da` |
| Runnable configuration digest | `sha256:65e0b95d72900890b3a63f93c4022c47051e4e7c18f56c0f9e180eac9ab6bb0b` |
| Source and revision labels | Repository URL and full revision above matched |

To reproduce while artifacts are retained, download `tested-image` and `published-image` for that run using `gh run download`. Hash the uncompressed archive file. Inspect `index.json` inside the tar, hash the referenced index blob and check the configuration labels referenced by `manifest.json`. Compare with the downloaded publication JSON and the tag and digest pulls in the job log. Docker storage backends can report different image and registry IDs. The publisher compares each ID to its own expected value.

The audit establishes one earlier successful publication. The revised write path still needs its first authorized main run. Neither container smoke nor this audit establishes native playback or stable release readiness.
