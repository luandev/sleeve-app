# Gallery case fixtures

Proposed synthetic Action and TrackRow gallery states for [#116](https://github.com/luandev/sleeve-app/issues/116). These fixtures give [#83](https://github.com/luandev/sleeve-app/issues/83) invented selected, busy, failed, disabled and focused examples after the [#79](https://github.com/luandev/sleeve-app/issues/79) role mapping. They are not a production gallery, a browser journey, or a device measurement.

Each example has a unique id, role, accessible name, visual state and permitted action. Selected and focused remain independently testable. Compact and wide layouts are recorded as data. A missing name or a duplicate id is rejected.

```mermaid
flowchart TD
  A["Synthetic selected, busy, failed, disabled and focused examples"] --> B{"Named example has valid state and action?"}
  B -->|Yes| C["Include example"]
  B -->|No| D["Reject incomplete fixture"]
```

## Scope

The fixture file is `tests/fixtures/gallery-cases.json`. The check is `node --test tests/gallery-cases.test.mjs`. A small local validator reads invented rows. The check hashes the invented inputs before and after each validation and requires those hashes to stay unchanged. Production gallery work stays with #83. The opt-in renderer is the [fixture gallery](fixture-gallery.md). Screenshot scenes stay with [#138](https://github.com/luandev/sleeve-app/issues/138) and the [visual scene fixtures](visual-scenes.md).

The invented Action names are `Play Amber`, `Browse records` and `Retry Amber`. The invented TrackRow names are `Inspect Shared Light, disc 1` and `Play Shared Light, disc 2`. One selected Action is not focused. One focused Action is not selected. One wide example keeps both states at once.

## Limits

These fixtures do not render the gallery, prove keyboard focus in the listener, or measure a physical remote. Parent acceptance stays with #83.

The local check is `node --test tests/gallery-cases.test.mjs`. A full checkout reads this document. The browser-image verify stage omits `docs/`, so that reduced tree skips the owning-document check. The fixture rows still run.
