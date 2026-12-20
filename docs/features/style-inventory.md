# Style inventory fixtures

Proposed hardcoded-color inventory for [#117](https://github.com/luandev/sleeve-app/issues/117). These fixtures give [#14](https://github.com/luandev/sleeve-app/issues/14) a snapshot of Action, TrackRow and Settings colors after the [#79](https://github.com/luandev/sleeve-app/issues/79) role mapping. They are not a production restyle, a theme switch, or device evidence. Parent acceptance stays with [#14](https://github.com/luandev/sleeve-app/issues/14). Current role pairs stay in [semantic role contrast](semantic-role-contrast.md). Adopted tokens stay in [versioned design tokens](design-tokens.md).

Each current foreground and surface maps to an existing role id or an explicit unmapped reason. The native border shortfall stays listed: the earlier Action border `#52645b` on `#101c1a` is 2.77:1 and does not pass the 3 threshold. A missing consumer is rejected. A mapping that marks the 2.77 ratio as passing the 3 threshold is rejected.

```mermaid
flowchart TD
  A["Action, TrackRow and Settings consumers in the listener"] --> B{"Pair mapped and passes threshold?"}
  B -->|Yes| C["Mark mapped pair"]
  B -->|No| D["List unmapped or failing pair"]
```

## Scope

The fixture file is `tests/fixtures/style-inventory.json`. The check is `node --test tests/style-inventory.test.mjs`. The check uses Node built-ins, invented inputs, named cases and explicit expected results. It hashes the invented inputs before and after each mapping and requires those hashes to stay unchanged. Production listening stays unchanged.

The snapshot table records source paths and existing role ids from `tests/fixtures/semantic-roles.json`.

| Consumer | Source path | Value | Role id or unmapped reason |
| --- | --- | --- | --- |
| Action | `apps/listener/src/design-tokens.mjs` | ground `#101c1a` | `surface.ground.native` |
| Action | `apps/listener/src/design.tsx` | primary label `#101c1a` | `text.onAccent.native` |
| Action | `apps/listener/src/design.tsx` | default label `#f4f1e8` | `text.primary.native` |
| Action | `apps/listener/src/design.tsx` | default border `#6d8278` | `action.border.native` |
| Action | `apps/listener/src/design.tsx` | primary fill `#deebbd` | `action.primary.fill.native` |
| Action | `apps/listener/src/design.tsx` | focus border `#b9e6ca` | `focus.ring.native` |
| Action | `apps/listener/src/design-tokens.mjs` | historical border `#52645b` | native border shortfall, 2.77:1 below 3:1 |
| TrackRow | `apps/listener/src/TrackRow.tsx` | name `#f4f1e8` | `text.primary.native` |
| TrackRow | `apps/listener/src/TrackRow.tsx` | number `#bec8c0` | `text.note.native` |
| TrackRow | `apps/listener/src/TrackRow.tsx` | inspected border `#b9e6ca` | `focus.ring.native` |
| TrackRow | `apps/listener/src/TrackRow.tsx` | default border `#344c3e` | unmapped hardcoded border |
| TrackRow | `apps/listener/src/TrackRow.tsx` | active surface `#2a4232` | unmapped hardcoded surface |
| TrackRow | `apps/listener/src/TrackRow.tsx` | active border `#869b68` | unmapped hardcoded border |
| Settings | `apps/listener/src/Settings.tsx` | input text `#f4f1e8` | `text.primary.native` |
| Settings | `apps/listener/src/Settings.tsx` | placeholder `#bec8c0` | `text.note.native` |
| Settings | `apps/listener/src/Settings.tsx` | selected swatch border `#deebbd` | `action.primary.fill.native` |
| Settings | `apps/listener/src/Settings.tsx` | route panel `#16271f` | unmapped hardcoded surface |
| Settings | `apps/listener/src/Settings.tsx` | input and swatch border `#52665b` | unmapped hardcoded border |
| Settings | `apps/listener/src/Settings.tsx` | pigment fallback `#20392d` | unmapped hardcoded surface |
| Settings | `apps/listener/src/Settings.tsx` | pigment label `#fff` | unmapped artwork overlay |
| Settings | `apps/listener/src/Settings.tsx` | pigment shadow `#000` | unmapped artwork overlay |
| Settings | `apps/listener/src/Settings.tsx` | pigment border `#d7ddc7` | unmapped hardcoded border |

## Cases

A complete Action, TrackRow and Settings inventory is accepted. A missing Settings consumer is rejected. A mapping that marks the 2.77 ratio as passing the 3 threshold is rejected. Unmapped hardcoded colors stay listed with an explicit reason.

## Verification

Run `node --test tests/style-inventory.test.mjs`. Mutate one expected field to prove the assertion fails, then restore it. A full checkout reads this document and the Action, TrackRow and Settings sources. The browser-image verify stage omits `docs/` and listener TSX, so that reduced tree skips the owning-document check and the missing source reads. The fixture rows still run.

## Limits

These fixtures do not restyle TrackRow or Settings, switch themes, or prove physical-device contrast. Parent [#14](https://github.com/luandev/sleeve-app/issues/14) stays open.
