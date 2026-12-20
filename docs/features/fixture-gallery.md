# Fixture gallery

Proposed fixture gallery for [#83](https://github.com/luandev/sleeve-app/issues/83). It seeds the [#40](https://github.com/luandev/sleeve-app/issues/40) inventory with the [#116](https://github.com/luandev/sleeve-app/issues/116) Action and TrackRow cases after the [#118](https://github.com/luandev/sleeve-app/issues/118) token split. The gallery is an opt-in development entry. Production listening stays unchanged. Final gallery tuning stays with [#45](https://github.com/luandev/sleeve-app/issues/45). Visual comparison stays with [#139](https://github.com/luandev/sleeve-app/issues/139) and the [visual regression checks](visual-regression.md). Scene names and masks stay in the [visual scene fixtures](visual-scenes.md).

A fixed gallery seed changes theme and viewport. Deterministic examples keep accessible labels for busy, empty, disabled, selected, error and focus. Live dependencies and missing cases are rejected before motion work starts.

```mermaid
flowchart TD
  A["A fixed gallery seed changes theme and viewport"] --> B{"Are states reproducible without a live service?"}
  B -->|Yes| C["Provide deterministic examples with accessible labels for busy, empty, disabled, selected, error and focus"]
  B -->|No| D["Reject live dependencies and missing cases before motion work starts"]
```

## Scope

The seed and validator live in `apps/listener/src/fixture-gallery.mjs`, with an identical `context/fixture-gallery.mjs` copy for the reduced verify tree. The opt-in renderer is `apps/listener/gallery/index.tsx`. Production Expo Router stays on `src/app/_layout.tsx` and `src/app/index.tsx`. ListeningRoom, index and layout do not import the gallery.

The gallery renders the real Action, RecordStage, TrackRow and a presentational status surface from synthetic props. Invented albums use `local:` ids and no thumb, so RecordStage shows missing imagery and does not fetch credits or artwork. Named examples cover empty, partial, refreshing, offline, restricted, disabled, error, focus and selected. Long translations, right-to-left text, no art and extreme artwork are recorded as seed data. Reset returns the starting seed. Reduced motion is a named seed flag.

Gallery chrome can resolve dark and light surfaces. Component tokens still come from the current dark module until runtime theme switching lands. Extreme artwork is a named case whose rendered check uses the missing-art fallback, because a live art fetch is forbidden.

## Command

The repeatable command is `node --test tests/fixture-gallery.test.mjs`. It validates the seed, rejects a live dependency or a missing case, checks roles, labels, focus order and no clipping, and confirms production sources do not import the gallery. A full checkout reads this document and the listener sources. The browser-image verify stage omits `docs/` and listener TSX, so that reduced tree skips those source checks. The seed rows still run.

Safe baseline update: change the seed, rerun the command, and keep the expected case names in the fixture. Do not point the gallery at a live library.

## Limits

These checks do not prove a browser screenshot comparison, native compilation, a physical remote or keyboard focus on a device. Screenshot comparison stays with the [visual regression checks](visual-regression.md). Component fills stay on the current dark tokens. Live token editing stays with #45. Production connection status still lives in ListeningRoom. The gallery does not add a production navigation link.
