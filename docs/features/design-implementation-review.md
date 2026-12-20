# Design system implementation review · 19 December 2026

**Proposed M3 sequence.** Use [#13](https://github.com/luandev/sleeve-app/issues/13) for foundations, [#14](https://github.com/luandev/sleeve-app/issues/14) for component delivery and [#15](https://github.com/luandev/sleeve-app/issues/15) for accessibility and performance sign-off. Preserve [#42](https://github.com/luandev/sleeve-app/issues/42)–[#45](https://github.com/luandev/sleeve-app/issues/45) as the recipe owners. No new design system epic. Read the [theme and motion proposal](https://github.com/luandev/sleeve-app/blob/main/docs/features/token-motion-system.md) and [design baseline](https://github.com/luandev/sleeve-app/blob/main/docs/design-system.md).

### Current evidence and changes

Static review of main 0458057. The web reference and Expo have separate styling. The preview in [#68](https://github.com/luandev/sleeve-app/issues/68) and artist cards in [#66](https://github.com/luandev/sleeve-app/issues/66) are integration inputs until merged. Check the current base before coding.

| Observed | Engineering decision | First proof |
| --- | --- | --- |
| design.tsx exports one static palette and components import styles at module load | Keep existing values as the initial dark theme. Build one validated resolver, with semantic roles and platform adapters. React components use theme-aware styles. Browser uses generated CSS variables. | Switch light/dark while playing a record and editing a filter. Keep queue, focus and selections. |
| Action exposes selected state to accessibility but primary styling is separate | Distinguish selected, focused, pressed, pending and disabled. Keep action names stable. | A selected non-primary action remains identifiable without color. |
| Reveal starts transparent and reads motion preference asynchronously. Action still scales on press. ListeningRoom already changes modal animation for reduced motion. | Share one live motion policy. Keep content visible if preference lookup fails. Cancel in-flight animation on policy change. Current policy: [live reduced-motion policy](live-motion-policy.md). | Toggle reduced motion mid-transition and test denied or delayed preference reads. |
| controls.tsx mixes reusable styles with literal colors. Transport and Library use different width thresholds. | Map actual consumer pairs before extracting tokens. Prefer available space, content and system text size to device names. | Test just below and above 520, 600, 650, 700, 850, 900 and 1000 logical pixels. |
| The six-card design supersedes a single ContextSheet as the default | RecordStage owns the slot. A sheet remains an optional detail viewer. Player owns transport. | Opening credits, zooming art and changing themes never call play, load, skip or seek. |

```mermaid
flowchart TD
  J[40 journey inventory and 41 prototype evidence] --> Roles[13 visual decisions and 79 role mapping]
  Roles --> Theme[42 typed resolver and platform adapters]
  J --> Fixtures[83 fixture gallery]
  Fixtures --> Cases[116 gallery case fixtures]
  Theme --> Action[81 accessible Action]
  Fixtures --> Action
  J --> Stage[82 RecordStage and TrackRow]
  Policy[80 live motion policy] --> Controls[43 toggles, pills and search]
  Action --> Controls
  Action --> Status[44 pending and skeleton states]
  Stage --> Pilot[75 integrated sleeve pilot]
  Status --> Pilot
  Controls --> Sheet[45 sheets and gallery tuning]
  Pilot --> Gate[15 accessibility and playback checks]
  Sheet --> Gate
```

Arrows show handoffs. [#15](https://github.com/luandev/sleeve-app/issues/15) establishes the access rules early and signs off at the end. [#43](https://github.com/luandev/sleeve-app/issues/43) and [#44](https://github.com/luandev/sleeve-app/issues/44) can use those accepted rules before the full device gate closes. [#45](https://github.com/luandev/sleeve-app/issues/45) still needs both recipes for final integration. Prototype fixtures must not wait for the complete component catalogue.

### Contract for a first pull request

1. Pick one listener action and one consumer. Start with **[#79](https://github.com/luandev/sleeve-app/issues/79)**. Map text.onAccent to action.primary.label, surface.panel to card.background and focus.ring to interactive focus. Each entry has a type, unit, allowed range, fallback and consumer. Reject cycles, missing references, non-finite numbers and invalid overrides. Resolve defaults → theme → permitted overrides → accessibility constraints. Preserve approved visual mappings.
2. Add a fixture for a short label, long translated label, unavailable action, pending retry, selected plus focus and a high-contrast artwork background. Fix the fixture before changing consumers. Keep hit targets at least 48 logical pixels in both clients. Increase for distant remote use. Do not equate a WCAG minimum with the product target.
3. Expose props and callbacks without importing the player into primitives. Example Action uses label, intent, selected, disabled, pending and onPress. The owning screen decides whether an outstanding request can be cancelled. A pending action is not automatically disabled if Cancel is meaningful.
4. Migrate one consumer. Compare geometry, focus and spoken name. Add a failing then passing test. Document the next consumer and remove an alias only after both platforms migrate. No new motion framework until a compatibility check demonstrates a gap.

### Motion and verification

Keep 120 ms feedback and 220 ms orientation as initial values. The existing 1400 ms atmosphere timing is not a button delay. Test reversals and disabled motion before tuning springs. Animate an inner layer, keeping the hit region fixed. Avoid JS frame work in the player path. Use instant state changes with the same information under reduced motion.

| Recipe owner | Interaction | Evidence |
| --- | --- | --- |
| [#43](https://github.com/luandev/sleeve-app/issues/43) | Toggle, choice pill, search | Rapid toggles settle on last intent. Search cancel restores the prior query and focus. |
| [#44](https://github.com/luandev/sleeve-app/issues/44) | Button progress, content handoff | Never fabricate progress. Preserve cached content and keyboard focus. Delayed success cannot overwrite a newer request. |
| [#45](https://github.com/luandev/sleeve-app/issues/45) | Sheet and panel choreography | Escape and Back dismiss the topmost layer. Restore focus and scroll. Handle open → close → open without stale completion. |
| [#15](https://github.com/luandev/sleeve-app/issues/15) | Cross-cutting access | No focus traps, obscured controls, color-only state or audio interruption. Test keyboard, TalkBack, VoiceOver where supported and remote separately. |

Run repository checks, listener transport tests, deterministic gallery checks and a synthetic playback journey. The opt-in seed is the [fixture gallery](fixture-gallery.md). Record platform, build, width, text scale, theme and motion mode. Keep hardware results separate from simulated layouts. Roll back per consumer and preserve stored theme values.

### Research behind the recommendations

- [Design Tokens Format 2025.10](https://www.designtokens.org/tr/2025.10/format/) informs typed aliases and reference resolution. A format does not choose Sleeve’s semantic names.
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/) informs contrast, focus visibility, reflow and alternatives to dragging. [Android accessibility guidance](https://developer.android.com/guide/topics/ui/accessibility/apps) supports the 48 dp target.
- [React Native AccessibilityInfo](https://reactnative.dev/docs/accessibilityinfo) documents live motion changes. [React Native animation guidance](https://reactnative.dev/docs/animations) explains native-driver layout limitations. Confirm behavior against the installed runtime.
