# Platform and device evidence matrix

Decision record for [#106](https://github.com/luandev/sleeve-app/issues/106). This matrix classifies each listening surface and the evidence required before a channel may pass. It does not sign, publish or install a build. Architecture proof stays with [#1](https://github.com/luandev/sleeve-app/issues/1) and the proposed [native audio architecture](native-audio-architecture.md). Channel gates stay with [#50](https://github.com/luandev/sleeve-app/issues/50). Invented channel evidence is in [channel proof fixtures](channel-proof.md). Channel decisions are in [channel evidence gates](channel-gates.md). Release stages stay with [#26](https://github.com/luandev/sleeve-app/issues/26).

```mermaid
flowchart TD
  Surfaces[Browser reference, Expo web, Android and iOS] --> Evidence{Supported profile and required device evidence?}
  Evidence -->|Yes| Allow[Allow the eligible channel]
  Evidence -->|No| Hold[Hold the missing platform decision]
  Export[Android export without install or playback] --> Hold
  Ios[iOS experiment recorded in #1] --> Hold
```

The product contract in [plan.md](../../plan.md) keeps local web as the development baseline and Android as the mobile evaluation target. Compilation, emulator behavior and physical-device evidence stay distinct. [Expo boundaries](../expo.md) already record that JavaScript exports compile and that this is not a signed native binary or a physical phone test.

| Surface | Status | Rationale | Tester role | Minimum evidence |
| --- | --- | --- | --- | --- |
| Browser reference | supported | `public/` remains the verified listening surface until parity gates pass. | web tester | synthetic browser journey and container smoke |
| Expo web | supported | The exported web build is a same-origin preview. It is not native evidence. | web tester | exported web check against a synthetic API |
| Android | experimental | Android is the evaluation target. An export cannot pass install or playback. | Android tester | install and playback on a physical device |
| iOS | experimental | Distribution stays deferred. The experiment is recorded in #1 even if no store build is planned. | iOS tester | recorded experiment in #1; no distribution claim |

## Channel holds

A web channel may pass from synthetic browser evidence. Native preview stays held until install and playback evidence exist for the declared surface. Stable stays held when physical Android evidence is missing. An Android export fails both the install gate and the playback gate.

The iOS row records the experiment owner as #1 and keeps distribution deferred. That hold does not remove iOS adapters from source. It only refuses a distribution or stable claim.

## Release stages

These rows follow the #26 stages without claiming a completed candidate:

- Foundation and alpha may use the supported web surfaces.
- The release candidate still needs physical Android evidence.
- Stable needs the applicable device matrix. Missing physical evidence keeps the candidate pending.

The fixture is `tests/fixtures/platform-matrix.json`. The check is `node --test tests/platform-matrix.test.mjs`. Synthetic cases cover a web pass, an Android export hold, install without playback, a deferred iOS experiment and a stable hold. Duplicate names, an invalid status and one locally corrupted expected result fail in the negative test.

This change does not run a browser journey, compile a native binary, install an app or measure a physical device. No signing or publication is authorized. Feeds [#1](https://github.com/luandev/sleeve-app/issues/1) and [#50](https://github.com/luandev/sleeve-app/issues/50). Invented interruption and route transitions stay in the [audio route fixtures](audio-routes.md).
