# Release journey evidence

[Issue #21](https://github.com/luandev/sleeve-app/issues/21) owns this browser evidence for the [v1 release decision](../v1-release.md). The required Node 24 test job runs six journeys twice against the exported Expo web listener and browser reference. It retains a matrix, screenshots and a deliberate failure drill for seven days. A failed browser assertion fails the job. An incomplete run cannot produce an accepted result.

```mermaid
flowchart TD
  Build[Clean revision, run and two web asset digests] --> Run[Six synthetic listening journeys twice]
  Run --> Matrix[Browser observations and limits in journey-matrix.json]
  Matrix --> Verify{Same revision, run, bytes and twelve current passes?}
  Verify -->|No| Hold[Fail browser check and retain available evidence]
  Verify -->|Yes| Probe[Simulate a failed second playback pass on a copy]
  Probe -->|Accepted| Hold
  Probe -->|Rejected| Pass[Retain rejection drill and browser evidence]
  Pass --> Other[Image, audible and physical proof remain separate]
```

## Inspect a candidate

In **Verify Sleeve → test (24)** download `sleeve-journeys-<attempt>-<revision>`. The revision is the tested checkout, including the merge revision for a pull request. The required test runs on the synthetic loopback API with fresh Chromium contexts and generated mono PCM WAV. The [journey setup](browser-journeys.md) owns the original five scenarios.

| Journey | What the required run checks |
| --- | --- |
| browse | Search persistence, explicit edition selection, expected stream and credits |
| playback | Release the automatic successor so three other artists are eligible. Check the hidden and revealed recommendations around ten seconds, pause, seek, resume, delayed skip and missing stream recovery. |
| settings | Keyboard volume persistence, Studio reset and restoring a changed track palette emphasis |
| context | Credits failure with playback still progressing |
| reference | Library, suggestions, mapping reset, stream recovery and Escape dismissal |
| response | With motion enabled, observe nonzero RMS delivered to the fluid frame and a renderer rhythm report. Check that two media elements play with positive levels during a crossfade, then only the incoming track plays. |

The first five use reduced motion. The sixth checks the actual signal bridge with motion enabled. No feature values are injected. This checks signal delivery and renderer activity, without asserting pixel fidelity. A file in `public` or `apps/listener/dist` contributes its root-relative slash-separated name and SHA-256 hex hash. A surface digest is SHA-256 over the UTF-8 JSON array of those pairs sorted by name. The browser job measures both trees before and after the run. The source revision covers the server and tests.

`journey-matrix.json` schema 1 records the revision, workflow run and attempt (or local), start, seven-day expiry, browser version, host OS family and fixture format. Each required row carries its journey, pass, surface, viewport, motion policy, source revision, surface digest, expected observation, outcome and missing observation. No raw exceptions, HTTP responses or browser state are copied into the matrix. Wrong or expired identities, absent or duplicate passes, changed assertions and unsupported claims fail verification.

`rejection-drill.json` records a simulated failure of playback pass two. The verifier must reject that copy. It does not alter the observed matrix. An actual assertion failure leaves the failed matrix and available screenshots for review. The drill runs only after a passing matrix.

## Reproduce

Use a clean checkout, Node 24, an installed Chrome or `SLEEVE_TEST_BROWSER`, and the locked dependencies. Run from the repository root. Use the original asset bytes and run identity to verify a retained artifact. Local runs have their own identity and cannot replace hosted attempts.

```sh
npm --prefix apps/listener ci
npm --prefix e2e ci --ignore-scripts
npm run app:web
node --test tests/journey-evidence.test.mjs
node e2e/run.mjs --matrix
node scripts/journey-evidence.mjs dist/preview/journey-matrix.json
```

The last command compares evidence to the independently checked out revision and current assets. A changed build, expired report, mismatched attempt or failed journey exits nonzero. CI uses a separate temporary output directory. A trusted workflow run and its provenance are still required for release review.

## Limits

[Advisory video](pr-video-evidence.md), screenshots, browser clocks and pre-output analysis cannot establish audible continuity. Captured output across handoffs, gaps and clipping remain unmeasured. Real Android and iOS lock, call, route, headset and multi-album sessions, TV remote and assistive technology observations remain pending under the [platform matrix](platform-matrix.md). A viewport is a browser dimension, not a device measurement.

These digests identify served web files. The [publication workflow](automated-delivery.md) owns the separately built container image and registry digest. A browser result alone cannot supply an image, native or stable pass to the [channel gates](channel-gates.md).
