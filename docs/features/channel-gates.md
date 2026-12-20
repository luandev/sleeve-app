# Channel evidence gates

Gate for [#50](https://github.com/luandev/sleeve-app/issues/50). Web, native preview and stable each require their own checks on one artifact. Channel fixtures from [#134](channel-proof.md) supply invented identities. Platform holds stay with the [platform matrix](platform-matrix.md). Parent [#21](https://github.com/luandev/sleeve-app/issues/21) stays open.

```mermaid
flowchart TD
  Evidence[Web success and missing native evidence] --> Match{Does the requested channel have every required check?}
  Match -->|Yes| Manifest[Versioned evidence manifest with source, digest, channel, test profile and expiry]
  Match -->|No| Block[Block an untested channel]
  Manifest --> Permit[Permit that channel]
  Newer[Newer artifact with earlier pass] --> Block
  Export[Failed Android export] --> Block
```

## Manifest

The gate reads a version `1.0.0` manifest with source revision, digest, channel, test profile and expiry. Evidence must name the same revision and digest. An expired manifest is stale.

| Channel | Required checks |
| --- | --- |
| Web | domain, API, browser, container |
| Native preview | web checks plus compile, install and smoke |
| Stable | native preview checks plus physical Android |

A required check must be `pass`. `fail`, `skip`, `cancelled` and `missing` hold that channel. Web does not wait for unfinished native work. Compilation and a failed Android export do not pass native preview or stable.

## Expected decisions

| Case | Web | Native preview | Stable |
| --- | --- | --- | --- |
| web-only-success | pass | hold | hold |
| failed-android-export | pass | hold | hold |
| native-preview-missing-physical | pass | pass | hold |
| stable-complete | pass | pass | pass |
| missing-web-check | hold | hold | hold |
| skipped-required-check | hold | hold | hold |
| cancelled-container-check | hold | hold | hold |
| stale-manifest | hold | hold | hold |
| newer-artifact-inherits-earlier-pass | hold | hold | hold |

The `stable-complete` row is a synthetic table case. It is not a measured device result.

## Reproduction

1. Run `node --test tests/channel-gate.test.mjs`.
2. Feed the web-only success and failed Android export cases to `evaluateChannel`.
3. Confirm only web passes, and missing physical evidence holds stable.
4. Confirm a newer digest cannot inherit an earlier pass.

The implementation is `scripts/channel-gate.mjs`. The fixture is `tests/fixtures/channel-gate.json`.

## Limits

This gate does not sign, publish, install or measure a device. It does not change CI publication. Duplicate names, an invalid channel and one locally corrupted expected result fail in the negative test. No native, device or stable readiness is claimed from compilation or browser smoke.
