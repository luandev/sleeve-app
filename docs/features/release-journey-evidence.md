# Release journey evidence

Synthetic portion of [#21](https://github.com/luandev/sleeve-app/issues/21).
Physical observations remain pending. The [channel gates](channel-gates.md)
own release eligibility.

```mermaid
flowchart TD
  Candidate[Identify candidate revision and web artifact digests] --> Matrix[Run and verify browser matrix]
  Matrix --> Drill[Challenge failure, expiry and evidence type]
  Drill -->|Every invalid case rejected| Handoff[Retain matrix and hold decisions for review]
  Drill -->|Invalid case accepted| Fail[Fail verification]
  Handoff --> Pending[Record decoded output and device observations as pending]
```

On a clean checkout, install listener dependencies and run `npm run app:web`.
Install browser test dependencies with `npm --prefix e2e ci --ignore-scripts`.
Run `node e2e/run.mjs --matrix`, then
`node scripts/journey-evidence.mjs dist/preview/journey-matrix.json`.
CI retains the same matrix and `rejection-drill.json` in its journey artifact.

Review each row's source revision, surface digest, browser/platform, viewport,
expected behavior, result and missing observation. The digests identify the Expo
web export and browser reference tested by the matrix. A container or native
artifact needs its own identity and evidence. The drill first verifies the real
matrix, then requires a hold for a failed playback pass, expiration at the
recorded deadline, and screenshot or browser-clock substitution. Those four
decisions are simulations on the current candidate.

Advisory video and screenshots can support UI review. Audible continuity needs
decoded output across transitions. Lock screen, calls, route changes, repeated
album boundaries and remote navigation need physical observations. Keep those
items pending until measured and associate results with the tested artifact,
platform and codec without including private device details.
