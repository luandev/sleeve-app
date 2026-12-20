# Edition conflict fixtures

Synthetic contradictory release evidence for [#120](https://github.com/luandev/sleeve-app/issues/120). These fixtures give [#8](https://github.com/luandev/sleeve-app/issues/8) invented conflict cases. They extend [edition case fixtures](edition-case-fixtures.md). Production matching lives in [edition identity](edition-identity.md). They are not a provider lookup or a private-library export.

```mermaid
flowchart TD
  A["A precise release identifier with a conflicting disc order"] --> B{"Identifier and ordered tracks agree?"}
  B -->|Yes| C["Accept supported match"]
  B -->|No| D["Keep original and flag conflict"]
  Recover[Remove the conflict] --> C
  Track[Change a track id] --> Keep["library album id stays the same"]
```

## Cases

The fixture file is `tests/fixtures/edition-conflicts.json`. The check is `node --test tests/edition-conflicts.test.mjs`. A precise release identifier with a conflicting disc order reports `disc`, preserves the library album id, and does not confirm a release. Removing that conflict recovers one match. Changing a track id must not change the album id. A deliberately mutated expected field must fail, then the original fixture is restored.

## Limits

These checks are fixture evidence only. Production matching, correction and undo live in [edition identity](edition-identity.md). Parent #8 stays open until that mapping is accepted.
