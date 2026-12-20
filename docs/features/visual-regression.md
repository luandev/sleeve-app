# Visual regression checks

Reviewed visual comparison for [#139](https://github.com/luandev/sleeve-app/issues/139). Scene names and masks stay in the [visual scene fixtures](visual-scenes.md) from [#138](https://github.com/luandev/sleeve-app/issues/138). The opt-in renderer stays in the [fixture gallery](fixture-gallery.md) from [#83](https://github.com/luandev/sleeve-app/issues/83). Browser journeys stay in [browser listening journeys](browser-journeys.md). Final gallery tuning stays with [#45](https://github.com/luandev/sleeve-app/issues/45). These checks do not publish a release, encode preview clips, or read live library data.

Approved gallery scenes are captured in compact and wide frames. The rendering environment is pinned. Two clean runs are compared. An intentionally clipped label and a lost focus indicator must produce a reviewable diff. Baseline updates require explicit review.

```mermaid
flowchart TD
  A["Approved gallery scenes and browser journeys"] --> B{"Within approved tolerance?"}
  B -->|Yes| C["Keep baseline"]
  B -->|No| D["Attach diff for review"]
```

## Scope

The capture command is `node e2e/visual-regression.mjs`. It exports the opt-in gallery, serves that synthetic build on loopback, and captures the approved compact and wide scenes. Production listening stays unchanged. Optional preview encoding stays independent.

Each capture pins:

| Field | Rule |
| --- | --- |
| Viewport | Compact 430×880 or wide 1280×800. |
| Theme | Dark gallery seed. |
| Seed | Invented `amber-ledger` gallery. |
| Font readiness | Wait until fonts are ready. |
| Reduced motion | Reduced. |
| Clock | Fixed scene clock from the visual scene fixtures. |
| Artwork | Synthetic gallery art, never a live thumb. |
| Masks | Only a changing timestamp, if one is present. |

The first clean capture of a run is the baseline for the second clean run. The approval owner is the repository maintainer. A mismatch fails the check. The command never rewrites an expected frame.

## Tolerance

Two clean runs may differ by at most 0.1% of pixels after a per-channel threshold of 12. That bound covers residual antialiasing on a pinned Chromium renderer with reduced motion and ready fonts. A moved action, clipped label or lost focus indicator must exceed that bound.

## Cases

A second clean compact or wide capture stays within tolerance. The gallery viewport matches the scene. Clipping the Play Amber label produces a reviewable diff in both widths. Removing the focused Action outline produces a reviewable diff. A live artwork id is rejected before capture.

## Verification

Run `node e2e/visual-regression.mjs`. Current, expected and diff frames are written as synthetic artifacts with a seven-day expiry. A full checkout reads this document. The browser-image verify stage omits `docs/` and `e2e/`, so that reduced tree skips the owning-document and capture checks.

## Limits

These checks are synthetic web evidence. They do not prove pixel equality on a physical display, native compilation, or a listener walkthrough. Parent acceptance for motion tuning stays with [#45](https://github.com/luandev/sleeve-app/issues/45).
