# First intentional Play fixtures

Proposed synthetic first-listen traces for [#127](https://github.com/luandev/sleeve-app/issues/127). These fixtures give [#40](https://github.com/luandev/sleeve-app/issues/40) and [#132](https://github.com/luandev/sleeve-app/issues/132) invented connection and selection examples. They use the [#84](https://github.com/luandev/sleeve-app/issues/84) entry controls. They are not a production catalog, a player, or a device measurement. Return paths stay in [listening return paths](listening-return-paths.md).

A fresh profile starts with delayed discovery and no selected album. Loading, connected, empty, denied, offline and retry each have one primary action, one focus target and an expected play count of zero. Retry twice and deliver the first reply last. The stale result is rejected. Playback stays in silence until an explicit selection.

```mermaid
flowchart TD
  A["A fresh profile with delayed discovery and no selected album"] --> B{"Valid catalog and explicit selection?"}
  B -->|Yes| C["Play chosen record once"]
  B -->|No| D["Show recovery without autoplay"]
```

## Scope

The fixture file is `tests/fixtures/first-play.json`. The check is `node --test tests/first-play.test.mjs`. A small local resolver in the test reads invented states. Snapshots stay in memory. The check hashes the invented inputs before and after each replay and requires those hashes to stay unchanged. Production listening stays unchanged.

Loading focuses `library-loading` and offers Close. Connected focuses `Explore your albums`. Empty focuses Clear filters. Denied focuses Close. Offline and retry focus Retry. None of those states start playback. After two retries, the later reply wins. A late first reply cannot replace the current catalog or start playback. Choosing `Album Amber` plays that record once.

## Limits

These fixtures do not prove a live library connection, native focus, or physical-device playback. Parent acceptance stays with #40 and #132.
