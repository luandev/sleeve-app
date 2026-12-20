# Semantic role contrast

Mapping for [#79](https://github.com/luandev/sleeve-app/issues/79). This records the current Action, panel, note and focus colors on the first listening screen. It is a design reference and a contrast fixture for [#13](https://github.com/luandev/sleeve-app/issues/13). Versioned tokens and the adopted Action border replacement are recorded in [versioned design tokens](design-tokens.md). Runtime theme switching, icon redesign, private-cover screenshots and fluid pigment changes are out of scope.

The current appearance is dark. Light values are unavailable, so each role falls back to the measured dark value. Alias, missing-value and cycle examples are recorded in [semantic alias and fallback fixtures](role-fallback.md). Focus and selected stay independent. Translucent panels are composited over extreme synthetic artwork before contrast is measured.

```mermaid
flowchart LR
  A[Current Action, panel, note and focus values] --> B[Map to semantic roles]
  B --> C[Composite translucent panels over extreme artwork]
  C --> D[Contrast fixture]
  D -->|Readable pair| E[Record ratio]
  D -->|Unreadable pair| F[Fail with role pair]
  B -->|Light value unavailable| G[Fall back to current dark value]
```

## Mapping

| Role | Alias | Platform | Light | Dark | Consumer | Paired surface | Fallback |
| --- | --- | --- | --- | --- | --- | --- | --- |
| text.onAccent | action.primary.label | native | unavailable | `#101c1a` | Action primary label | `#deebbd` | `#101c1a` |
| action.primary.fill | action.primary | native | unavailable | `#deebbd` | Action primary fill | `#101c1a` | `#deebbd` |
| text.primary | text.ink | native | unavailable | `#f4f1e8` | Action default label and listening title | `#101c1a` | `#f4f1e8` |
| text.note | note | native | unavailable | `#bec8c0` | `ui.note` | `rgba(21,36,31,.93)` over artwork | `#bec8c0` |
| surface.panel | card.background | native | unavailable | `rgba(21,36,31,.93)` | `ui.panel` | synthetic artwork | `rgba(21,36,31,.93)` |
| focus.ring | interactive focus | native | unavailable | unavailable | Action focus outline | `#101c1a` | unavailable |
| action.selected | action.selected | native | unavailable | unavailable | Action selected accessibility state | `#101c1a` | unavailable |
| text.onAccent | action.primary.label | web | unavailable | `#17231b` | `button.primary` label | `#d9e9c9` | `#17231b` |
| action.primary.fill | action.primary | web | unavailable | `#d9e9c9` | `button.primary` fill | `#151b1a` | `#d9e9c9` |
| text.primary | text.ink | web | unavailable | `#f6f1e8` | Listening screen body text | `#151b1a` | `#f6f1e8` |
| text.note | note | web | unavailable | `#b4c0b8` | `.muted` and `.hint` | `#12221dd9` over artwork | `#b4c0b8` |
| surface.panel | card.background | web | unavailable | `#12221dd9` | `#panel` | synthetic artwork | `#12221dd9` |
| focus.ring | interactive focus | web | unavailable | `#b9e6ca` | `button:focus-visible` outline | `#151b1a` | `#b9e6ca` |
| action.selected | action.selected | web | unavailable | `#d0e4ba` | `button[aria-pressed=true]` border | `#151b1a` | `#d0e4ba` |

## Observed contrast

Checks use 4.5:1 for normal text, 3:1 for large text and 3:1 for essential control boundaries. Artwork fixtures are `#000000`, `#ffffff` and `#ff00aa`.

| Pair | Observed |
| --- | --- |
| native `text.onAccent` on primary fill | 13.90:1 |
| web `text.onAccent` on primary fill | 12.73:1 |
| native note on ground | 10.15:1 |
| web note on ground | 9.28:1 |
| native note on panel over white artwork | 7.63:1 |
| web note on panel over white artwork | 5.52:1 |
| web focus ring on ground | 12.66:1 |
| web selected border on ground | 12.87:1 |
| unreadable `#777777` on `#888888` | fails as `text.unreadable on surface.unreadable` |

## Limits

The earlier native Action border `#52645b` on `#101c1a` was 2.77:1, below the 3:1 control-boundary check. The tested replacement `#6d8278` is recorded in [versioned design tokens](design-tokens.md). Native Action has no focus outline color, and selected state has no distinct fill. The web focus outline is offset onto the adjacent surface; it is not paired with the primary fill. These findings stay recorded.

Hardcoded Action, TrackRow and Settings colors are inventoried in [style inventory fixtures](style-inventory.md). The mapping fixture is `tests/fixtures/semantic-roles.json`. The check is `node --test tests/semantic-role-contrast.test.mjs`. On a full checkout it reads `apps/listener/src/design.tsx`, `apps/listener/src/controls.tsx` and `public/style.css` to confirm the mapped dark values are still present. The browser-image verify stage copies `public/` and omits listener TSX, so that reduced tree still checks the web values and the contrast fixture. It does not import listener runtime code, switch themes, or load private artwork. Browser journeys, native compilation and physical-device focus proof are separate.
