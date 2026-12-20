# Semantic alias and fallback fixtures

Proposed synthetic role traces for [#113](https://github.com/luandev/sleeve-app/issues/113). These fixtures give [#13](https://github.com/luandev/sleeve-app/issues/13) invented alias, missing-value and cycle examples. They are not a production theme resolver. Mapping of current colors stays in [semantic role contrast](semantic-role-contrast.md).

The corpus resolves a known dark role, returns an explicit unavailable result for a missing light value, rejects a two-node cycle with the path, and rejects a malformed color without mutating defaults.

```mermaid
flowchart TD
  A["An existing dark role, a missing light value and a cyclic alias"] --> B{"Alias reaches a valid color?"}
  B -->|Yes| C["Resolve semantic value"]
  B -->|No| D["Report missing role or cycle"]
  E["Malformed color"] --> F["Reject without mutating defaults"]
```

## Scope

The fixture file is `tests/fixtures/role-fallback.json`. The check is `node --test tests/role-fallback.test.mjs`. A small local resolver in the test reads invented roles. Snapshots stay in memory. The check hashes the invented defaults before and after each replay and requires those hashes to stay unchanged. Production theme work stays with #13.

A known dark role such as `text.primary.native` resolves to `#f4f1e8`. A missing light value returns `unavailable`. A two-node cycle `amber.a` → `amber.b` → `amber.a` is rejected with that path. A malformed color is rejected and the defaults stay unchanged.

## Limits

These fixtures do not prove runtime theme switching, light-theme production colors, or physical-device contrast. Parent acceptance stays with #13.
