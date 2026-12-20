# Versioned design tokens

Decision and implementation record for [#13](https://github.com/luandev/sleeve-app/issues/13). Current dark role mapping stays in [semantic role contrast](semantic-role-contrast.md). Alias refusal stays in [semantic alias and fallback fixtures](role-fallback.md). Static alias resolution stays in [static token resolution](token-resolution.md). Runtime theme switching stays with [#42](https://github.com/luandev/sleeve-app/issues/42). Parent accessibility sign-off stays with [#15](https://github.com/luandev/sleeve-app/issues/15).

One versioned source names surfaces, typography, spacing, contrast and focus for the approved dark theme and a second readable light theme. Role resolution, focus and text scaling are shown in a small example. Approved atmosphere defaults stay unchanged. A theme without contrast evidence is rejected. The native Action border shortfall is recorded, and a tested replacement is adopted only after that check.

```mermaid
flowchart TD
  A["Approved dark roles over extreme artwork"] --> B{"Are both themes readable with scaled text?"}
  B -->|Yes| C["Specify surfaces, typography, spacing, contrast and focus rules"]
  B -->|No| D["Keep approved atmosphere settings and reject a theme with missing contrast evidence"]
  E["Native border shortfall"] --> F["Test a replacement before adopting the new role"]
  F --> C
```

## Tokens

The source lives in `apps/listener/src/design-tokens.mjs`. The same module is copied to `context/design-tokens.mjs` so the reduced verify tree can run the token check. Token version is `1`. Dark values keep the approved listening palette. Light values are a second readable theme. Artwork colors stay atmospheric and are not the only indicator of state.

| Token | Dark | Light |
| --- | --- | --- |
| surface.ground | `#101c1a` | `#f4f1e8` |
| surface.panel | `#20312e` | `#e7efe6` |
| text.primary | `#f4f1e8` | `#17231b` |
| text.note | `#bec8c0` | `#3d4a44` |
| action.primary.fill | `#deebbd` | `#1f4d38` |
| text.onAccent | `#101c1a` | `#f4f1e8` |
| focus.ring | `#b9e6ca` | `#0f3d2e` |
| action.border | `#6d8278` | `#3d4a44` |

Typography starts at 16 px body and 28 px title, then scales with the requested factor. Spacing stays 8 / 16 / 24 / 40. Targets stay at least 48 logical pixels. Focus uses an independent ring color. Contrast evidence is required: 4.5:1 for normal text, 3:1 for large text and 3:1 for control boundaries, including the extreme artwork samples `#000000`, `#ffffff` and `#ff00aa`.

The earlier native Action border `#52645b` on `#101c1a` is 2.77:1. The replacement `#6d8278` is 4.25:1 and is the adopted action.border role.

## Example

The check is `node --test tests/design-tokens.test.mjs`. It resolves both themes, scales text, reports the focus role, composites panel text over extreme artwork, and refuses a theme with missing contrast evidence. Approved atmosphere defaults in `public/defaults.js` stay at version 1.

Expected: both themes readable, scaled type larger than the base size, focus independent of selected state, atmosphere defaults unchanged, and a missing-evidence theme rejected. Observed results from this Linux host are unit and listener compilation only. Runtime light/dark switching, physical text scaling, remote focus and physical-device contrast are unverified here.

## Limits

This slice does not switch the running room between themes, restyle every consumer, or prove TalkBack, VoiceOver or TV remote focus. Production listening stays on the approved dark theme. Parent acceptance for later component delivery stays with #14 and #42.
