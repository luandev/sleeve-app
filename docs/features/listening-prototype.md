# Listening prototype

Proposed resettable first-listen prototype for [#62](https://github.com/luandev/sleeve-app/issues/62). It assembles the [#40](https://github.com/luandev/sleeve-app/issues/40) inventory with the [#84](https://github.com/luandev/sleeve-app/issues/84) return paths, [#85](https://github.com/luandev/sleeve-app/issues/85) card states, [#87](https://github.com/luandev/sleeve-app/issues/87) volume paths and [#115](https://github.com/luandev/sleeve-app/issues/115) focus return. Production listening stays unchanged. Validation stays with [#41](https://github.com/luandev/sleeve-app/issues/41) and [#88](https://github.com/luandev/sleeve-app/issues/88). The [#83](https://github.com/luandev/sleeve-app/issues/83) gallery is unused here.

A participant can play, inspect the sleeve, adjust level and go Back. A transient error preserves the prior selection and focus. Compact and wide walkthroughs share one playback double, reset, simulated latency and stable focus. An injected outage recovers with the same selection and an explicit Pause.

```mermaid
flowchart TD
  A["A resettable synthetic first-listen prototype"] --> B{"Can a participant play, inspect, adjust and return?"}
  B -->|Yes| C["Build compact and wide walkthroughs from the shared inventory with reset, simulated latency and stable focus"]
  B -->|No| D["Inject an outage and prove recovery preserves selection and explicit Pause"]
  E["Transient error"] --> F["Keep prior selection and focus"]
  G["Reset"] --> H["Stable starting fixture"]
```

## Scope

The prototype is `context/listening-prototype.mjs`. The check is `node --test tests/listening-prototype.test.mjs`. Invented albums are `album-amber` and `album-amber-alt`. Playback is an explicit test double. Latency, missing edition, late provider reply, interrupted playback and unavailable volume are simulated. Production transport, library choice and Settings volume stay unchanged.

Reset returns the empty room, silent playback, volume `0.65` and focus on Browse records. Inspect never starts playback. Compact Volume opens a level layer. Wide Volume stays on the room. Back dismisses only the top layer and returns focus to the named opener.

## Walkthroughs

Compact: reset, Browse records, inspect `album-amber`, Play, Open album details, Back, open Volume, set `0.4`, Back.

Wide: the same path, except Volume stays on the room and does not open a level layer.

Start #88 from the reset fixture. Record which behavior is simulated before treating a walkthrough as observed listener evidence.

## Limits

These walkthroughs do not prove the production listener, a browser journey, native compilation or a physical remote. Compact Volume in the Expo transport is still reached through Settings. Focus restore on the live Close path remains unverified. Parent acceptance for validation stays with #41 and #88.

The local check is `node --test tests/listening-prototype.test.mjs`. A full checkout reads this document. The browser-image verify stage omits `docs/`, so that reduced tree skips the owning-document check. The prototype rows still run.
