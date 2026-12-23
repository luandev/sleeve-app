# Visual scene fixtures

The registry also contains the [hardware screenshot scenes](hardware-scenes.md)
for #216. Those scenes use no masks and add measured browser geometry checks.

Deterministic screenshot scenes and masks for [#138](https://github.com/luandev/sleeve-app/issues/138). Gallery states stay in [gallery case fixtures](gallery-cases.md) from [#116](https://github.com/luandev/sleeve-app/issues/116). The opt-in renderer stays in the [fixture gallery](fixture-gallery.md). Reviewed visual comparison stays with [#139](https://github.com/luandev/sleeve-app/issues/139) and the [visual regression checks](visual-regression.md). These fixtures do not capture a browser, check in a binary screenshot, or read live library data.

Compact and wide scenes use synthetic artwork and a fixed clock. Each capture names the viewport, theme, seed, font readiness, reduced motion setting and stable region. Only a changing timestamp may be masked. A moved action or a clipped label remains detectable in both widths.

```mermaid
flowchart TD
  A["Compact and wide scenes with synthetic artwork and a fixed clock"] --> B{"Only approved dynamic region differs?"}
  B -->|Yes| C["Accept stable scene"]
  B -->|No| D["Report visible control change"]
```

## Scope

The fixture file is `tests/fixtures/visual-scenes.json`. The check is `node --test tests/visual-scenes.test.mjs`. The check uses Node built-ins, invented inputs, named cases and explicit expected results. It hashes the invented inputs before and after each comparison and requires those hashes to stay unchanged. Production listening stays unchanged.

Each scene records:

| Field | Rule |
| --- | --- |
| Viewport | `compact` at 430×880 or `wide` at 1280×800. |
| Theme | `dark` or `light`. |
| Seed | Invented gallery seed, here `amber-ledger`. |
| Font readiness | `true` before a capture is accepted. |
| Reduced motion | Named boolean. |
| Stable region | Named region that must stay unchanged. |
| Masks | Only `timestamp`. |
| Artwork | Synthetic `amber-cover`, never a live thumb. |
| Clock | Fixed `2026-12-20T00:00:00Z`. |

## Cases

A timestamp-only difference is accepted after the mask. A moved Play action is reported in compact and wide. A clipped Play Amber label is reported in compact and wide. An extra mask, a missing viewport, or a live artwork id is rejected.

## Verification

Run `node --test tests/visual-scenes.test.mjs`. Mutate one expected field to prove the assertion fails, then restore it. A full checkout reads this document. The browser-image verify stage omits `docs/`, so that reduced tree skips the owning-document check. The fixture rows still run.

## Limits

These fixtures do not take a screenshot, prove pixel equality, or measure a physical display. Parent acceptance stays with [#139](https://github.com/luandev/sleeve-app/issues/139).
