# Listening Room hardware board

Design specification for [#200](https://github.com/luandev/sleeve-app/issues/200). This maps the [Listening Room proposal](listening-room-redesign.md#02--the-parts-and-finishes) to semantic roles; it does not replace the existing [versioned design tokens](design-tokens.md) or change runtime styling.

```mermaid
flowchart LR
  P[Matte panel and grain] --> B[Top-left bevel and dark socket]
  B --> G[Recessed glass over a quiet label plane]
  B --> D[Dial with fixed highlight and rotating indicator]
  P --> L[Lamp paired with named status]
  G --> C{Normal text at least 4.5 to 1?}
  C -->|Yes| S[Keep pairing and independent state cues]
  C -->|No| F[Use cream on an opaque dark surface]
```

## Finishes and type

| Finish | Candidate | Semantic role and placement |
| --- | --- | --- |
| Dark obsidian | `#0E0D0C` | `surface.ground`: room, sockets and recessed wells. |
| Vinyl black | `#181818` | `surface.panel`: matte enclosure and dock. Fine grain stays outside readable areas. |
| Creamy froth | `#EFEAE2` | `text.primary`: titles, action labels and numeric readouts on opaque dark surfaces. |
| Toasted amber | `#C45E35` | Warm lamp surround or non-text accent. Pair with a named status; not general-purpose label ink. |
| Muted gold | `#9C784E` | Decorative bezel highlight and scale ticks; numeric labels use `text.primary`. |
| Steel gray | `#8E8887` | Brushed faces and secondary markings. Measure each text/background pair rather than promoting steel to a global label color. |

Display serif maps to the existing `type.title` role (wordmark and release title); platform sans maps to `type.body` and `type.note` (controls and supporting text). Times and measured readings use tabular figures in `type.note` or `type.body` at the appropriate scale, not fixed-width containers that clip enlarged text. Keep button labels in the opaque text plane, not under grain, glare or glass.

A panel rim uses a narrow top-left bevel and a short bottom-right shadow. Keep the dial highlight and glass reflection fixed; only the pointer rotates. Pair an active lamp with text such as **Playing**. Keep the entire hit target operable at the current theme target (48 logical pixels), not only the printed face.

## State examples

| State | Example | Independent cue or constraint |
| --- | --- | --- |
| Resting | Charcoal Back or brushed Play key | Visible label and boundary; metal is a finish, not a state. |
| Hover | Slightly brighter lip on Play | Pointer enhancement only. |
| Focus | Independent high-contrast `focus.ring` on Play | Visible when active or selected too; do not rely on hover. |
| Pressed | Face lowers 1–2 px over about 90 ms | Instant treatment with reduced motion; press is not yet a playing state. |
| Active | Lamp and **Playing** beside the current item | State is named; hue is not the only signal. |
| Pending | **Loading…** on the affected control | Keep geometry stable and prevent duplicate invocation. |
| Error | **Couldn’t load · Retry** in the affected panel | Preserve context and a named recovery action. |
| Disabled | **Unavailable** with a reason when known | No action fires; the state is not conveyed by dimming alone. |

## Contrast examples

Ratios below use the repository `contrastRatio` helper on flat swatches. For normal text require at least **4.5:1**; calculate actual composited backgrounds separately.

| Foreground / background | Ratio | Decision |
| --- | ---: | --- |
| Amber / vinyl black | 4.23:1 | Reject as normal-size text; keep amber as a lamp accent. |
| Muted gold / vinyl black | 4.41:1 | Reject as normal-size text; keep decorative bezel and tick roles. |
| Cream / amber | 3.51:1 | Reject for normal button labels. |
| Cream / vinyl black | 14.83:1 | Passing replacement for labels and readouts. |
| Cream / obsidian | 16.22:1 | Passing replacement for labels in recessed wells. |

This is a design board, not a shipped theme. Validate actual focus boundaries, large text, composited contrast and device interaction when wiring the components.
