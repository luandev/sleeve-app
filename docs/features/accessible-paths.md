# Accessible path fixtures

Proposed synthetic keyboard and screen-reader acceptance cases for [#137](https://github.com/luandev/sleeve-app/issues/137). These fixtures give [#140](https://github.com/luandev/sleeve-app/issues/140) invented browse, pin, seek and close-panel examples after the merged journey documents for [#84](https://github.com/luandev/sleeve-app/issues/84), [#85](https://github.com/luandev/sleeve-app/issues/85), [#86](https://github.com/luandev/sleeve-app/issues/86) and [#87](https://github.com/luandev/sleeve-app/issues/87). They are not a production accessibility audit, a browser journey, or observed screen-reader evidence. Parent acceptance stays with [#140](https://github.com/luandev/sleeve-app/issues/140). Journey documents stay in [listening return paths](listening-return-paths.md), [album card states](album-card-states.md), [library search journey](library-search-journey.md), [volume and recovery wireframes](volume-recovery-wireframes.md) and [focus return fixtures](focus-return.md).

A keyboard listener browsing, pinning, seeking and closing a panel records role, name, focus, spoken update and exit for each step at normal and enlarged text sizes. A removed opener and delayed loading are modelled. There is no focus trap, no repeated announcement per tick and no unintended playback. Screen-reader results stay pending until observed.

```mermaid
flowchart TD
  A["A keyboard listener browsing, pinning, seeking and closing a panel"] --> B{"Control named and reachable?"}
  B -->|Yes| C["Verify focus and spoken result"]
  B -->|No| D["Record accessibility blocker"]
```

## Scope

The fixture file is `tests/fixtures/accessible-paths.json`. The check is `node --test tests/accessible-paths.test.mjs`. The check uses Node built-ins, invented inputs, named cases and explicit expected results. It hashes the invented inputs before and after each replay and requires those hashes to stay unchanged. Production navigation stays unchanged.

## Cases

Browse, pin, seek and close panel each record role, name, focus, spoken update and exit at normal and enlarged text sizes. A removed opener moves focus to `header-library` at both text sizes. Delayed loading does not start playback at either text size. A loading tick does not repeat the announcement. Closing a panel leaves no focus trap. Screen-reader results stay pending until observed.

## Verification

Run `node --test tests/accessible-paths.test.mjs`. Mutate one expected field to prove the assertion fails, then restore it. A full checkout reads this document. The browser-image verify stage omits `docs/`, so that reduced tree skips the owning-document check. The fixture rows still run.

## Limits

These fixtures do not observe a live screen reader, prove native focus, or claim physical-device playback. Screen-reader results stay pending until observed. Parent [#140](https://github.com/luandev/sleeve-app/issues/140) stays open.
