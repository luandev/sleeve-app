# Static token resolution

Decision and implementation record for [#118](https://github.com/luandev/sleeve-app/issues/118). Versioned dark and light values stay in [versioned design tokens](design-tokens.md). Alias refusal fixtures stay in [semantic alias and fallback fixtures](role-fallback.md). Runtime theme switching and interaction approval stay with [#42](https://github.com/luandev/sleeve-app/issues/42). The fixture gallery stays with [#83](https://github.com/luandev/sleeve-app/issues/83).

A pure resolver turns versioned semantic aliases into an immutable theme. It has typed output and no UI imports. Cycles and unknown versions fail. A failed override keeps the last valid theme. Both dark and light outputs resolve without a mounted player or prototype.

```mermaid
flowchart TD
  A["Versioned semantic aliases for two themes"] --> B{"Override resolves completely?"}
  B -->|Yes| C["Commit immutable theme"]
  B -->|No| D["Keep last valid theme"]
```

## Resolver

The source lives in `context/token-resolution.mjs`. Resolution version is `1`. Semantic aliases map onto the approved dark theme and the readable light theme. The immutable fallback is the approved dark theme. Output roles are frozen. The module imports token values only; it does not import React, React Native, or a player.

The check is `node --test tests/token-resolution.test.mjs`. It resolves both themes, follows aliases, rejects a cycle and an unknown version, and keeps the last valid theme after a failed override. A migration example maps the current dark Action roles onto the resolved output.

Expected: both themes resolve, a complete override commits a frozen theme, and a cycle, unknown version or incomplete override keeps the last valid theme. Observed results from this Linux host are unit results only. Runtime switching, a mounted gallery and physical-device proof are unverified here.

## Limits

This slice does not switch the running room between themes, restyle consumers, or prove TalkBack, VoiceOver or TV remote focus. Production listening stays on the approved dark theme. Interaction approval stays with #42.
