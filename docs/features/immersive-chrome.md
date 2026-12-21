# Immersive room chrome

Implementation for [#214](https://github.com/luandev/sleeve-app/issues/214). Keep the mounted listening room, player, record inspection and scroll position. Only the sleeve remains visually exposed. This slice does not change fluid quality, disc animation or transport.

```mermaid
flowchart TD
  Enter[Activate Immersive] --> Capture[Capture opener and keep room mounted]
  Capture --> Hide[Fade chrome over 220 ms; reject hits and focus]
  Hide --> Exit[Tap, Escape, Back or accessible exit]
  Exit --> Guard{First exit for this entry?}
  Guard -->|No| Ignore[Consume without replaying exit]
  Guard -->|Yes| Show[Show chrome without changing player or card]
  Show --> Focus{Opener still available?}
  Focus -->|Yes| Restore[Restore opener focus without scrolling]
  Focus -->|No| Heading[Focus room heading]
  Reduced[Reduced motion enabled or unresolved] --> Instant[Set final opacity immediately]
  Instant --> Hide
```

## Implementation and verification

ImmersiveScope is controlled by an active fixture prop. ImmersiveChrome animates opacity for 220 ms while immediately removing pointer and accessibility interaction. The web adapter also makes each region inert, including programmatic and Tab focus. Header, metadata, track choices, errors and transport stay mounted. The transparent exit target covers the viewport and exposes the named nonvisual action. Native BackHandler, accessibility Escape, web Escape, BrowserBack and Alt+Left converge on the same idempotent exit. A live reduced-motion change stops the animation and sets final opacity immediately.

The room stores no new playback or card state. Exiting consumes one pending focus restoration. The mounted opener receives focus without scrolling; a removed, disabled or inert opener falls back to the room heading. The native adapter also rejects a stale unmounted opener ref. All subscriptions and animations clean up on exit or unmount. Fluid quality and vinyl remain with #217 and #211.

Focused tests: `node --experimental-strip-types --test apps/listener/tests/immersive-session.test.mjs`. They cover duplicate exits, rapid re-entry and the actual web focus fallback adapter. The proposed module was absent on the first run. A later deliberate removal of the connected-opener guard also failed the actual adapter test; the mutation was removed.

Browser reproduction: install the locked listener and e2e dependencies, run `npm run app:web`, then `node e2e/run.mjs immersive immersive-wide` with `SLEEVE_TEST_BROWSER` set to an installed Chromium. The required CI journey runs both widths twice. It asserts inertness, blocked programmatic/Tab focus, tap/Escape/Back/accessible exits, retained inspection and scroll, removed-opener fallback exactly once, live reduced motion, the same media element and advancing time with zero additional Play/Pause events. PR preview uses `Sleeve preview: immersive, immersive-wide` and records both widths with synthetic audio and artwork.

Local Windows full-suite limitations: unchanged main has 21 failures in existing absolute-path ESM import and process-recovery cases. These remain separate from the focused listener and browser results; Linux CI must pass before the PR is ready. Physical Android Back, touch/focus, and VoiceOver/TalkBack announcements remain unverified. Web checks and Android bundle export are not physical-device or screen-reader evidence.

API references: [React Native 0.88 accessibility](https://reactnative.dev/docs/0.88/accessibilityinfo), [BackHandler](https://reactnative.dev/docs/0.88/backhandler), [Animated](https://reactnative.dev/docs/0.88/animated).
