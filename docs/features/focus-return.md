# Focus return fixtures

Proposed synthetic Back and focus cases for [#115](https://github.com/luandev/sleeve-app/issues/115). These fixtures give [#62](https://github.com/luandev/sleeve-app/issues/62) invented nested-control examples after the [#84](https://github.com/luandev/sleeve-app/issues/84) return paths and [#85](https://github.com/luandev/sleeve-app/issues/85) card states. They are not production navigation, a browser journey, or a device measurement.

A library opener, a card picker and an artwork gallery each keep their own layer. Back dismisses only the top layer and returns focus to the named opener. If that opener is gone, focus moves to the header Library action. Focus alone causes zero play calls. Keyboard and screen-reader acceptance cases stay in [accessible path fixtures](accessible-paths.md).

```mermaid
flowchart TD
  A["A library opener, a card picker and an artwork gallery"] --> B{"Original opener still present?"}
  B -->|Yes| C["Return focus to opener"]
  B -->|No| D["Focus stable fallback"]
  E["Back on a nested layer"] --> F["Dismiss only the top layer"]
  G["Focus alone"] --> H["Zero play calls"]
```

## Scope

The fixture file is `tests/fixtures/focus-return.json`. The check is `node --test tests/focus-return.test.mjs`. A small local reducer in the test reads invented rows. The check hashes the invented inputs before and after each replay and requires those hashes to stay unchanged. Production focus work stays with #62.

The invented openers are `library-opener`, `card-picker` and `open-image`. The documented stable fallback is `header-library`. Nested Back from the artwork gallery leaves the card picker open. Removing the library opener selects `header-library`.

## Limits

These fixtures do not prove restored focus in the listener, a browser journey, or a physical remote. Parent acceptance stays with #62.

The local check is `node --test tests/focus-return.test.mjs`. A full checkout reads this document. The browser-image verify stage omits `docs/`, so that reduced tree skips the owning-document check. The fixture rows still run.
