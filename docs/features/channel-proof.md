# Channel proof fixtures

Synthetic channel evidence for [#134](https://github.com/luandev/sleeve-app/issues/134). These fixtures give [#50](https://github.com/luandev/sleeve-app/issues/50) invented digests and channel decisions. The gate itself is [channel evidence gates](channel-gates.md). They do not sign, push, publish or install a build. Platform holds stay with the [platform matrix](platform-matrix.md).

```mermaid
flowchart TD
  Evidence[A web success and an Android compile without install results] --> Match{Digest and required channel checks match?}
  Match -->|Yes| Accept[Accept that channel]
  Match -->|No| Hold[Hold promotion]
  Web[Web checks pass] --> Accept
  Native[Native or stable evidence missing] --> Hold
```

## Artifact

The invented artifact uses source revision `rev-amber-1`, digest `sha256:amber-web-1` and build id `build-amber-1`. A later digest `sha256:amber-web-2` or retry build `build-amber-2` cannot reuse the earlier evidence.

Each case records channel, source revision, digest, build id and check outcomes. Web may pass while native preview and stable remain pending. A new digest, missing check, cancelled job, stale evidence or mismatched retry holds promotion.

## Expected decisions

| Case | Web | Native preview | Stable |
| --- | --- | --- | --- |
| web-success-native-stable-pending | pass | hold | hold |
| android-compile-without-install | pass | hold | hold |
| new-digest-rejects-old-evidence | hold | hold | hold |
| missing-check-holds | hold | hold | hold |
| cancelled-job-holds | hold | hold | hold |
| stale-evidence-holds | hold | hold | hold |
| retry-cannot-borrow-earlier-artifact | hold | hold | hold |

## Reproduction

1. Run `node --test tests/channel-proof.test.mjs` on the fixture revision under review.
2. Confirm the invented artifact identity above.
3. Confirm web success leaves native and stable held.
4. Mutate one expected field locally, observe the assertion fail, then restore it. The negative test already keeps that corruption local.

Observed locally: the focused check passed, including the corrupted expected-result rejection. No signing, registry push or publication ran.

## Limits

These fixtures are not a release gate implementation, a signed artifact, an Android install or a physical-device result. Duplicate names, an empty channel and one locally corrupted expected result fail in the negative test. Parent [#50](https://github.com/luandev/sleeve-app/issues/50) stays open.
