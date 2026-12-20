# Edition identity

Production matching rules for [#8](https://github.com/luandev/sleeve-app/issues/8). The matcher uses the invented corpus in [edition case fixtures](edition-case-fixtures.md) and [edition conflict fixtures](edition-conflicts.md). It does not call a metadata provider, mutate Plex, or replace local artwork. Later lookups use the [metadata provider layer](metadata-provider.md).

```mermaid
flowchart TD
  A["Duplicate pressings and conflicting track evidence"] --> B{"Is the edition supported by decisive evidence?"}
  B -->|Yes| C["Confirm that release and keep the library album id"]
  B -->|No| D["Abstain or flag conflict and withhold edition links"]
  Correct[Apply a local correction] --> Rev[New mapping revision]
  Undo[Undo or reset] --> D
  Rev --> C
```

## Identifier hierarchy

Keep these namespaces separate:

1. Library album id
2. Library track id
3. Release-group id
4. Release id
5. Recording id
6. File-part id

A title, artist and year match can suggest shared album-level facts. It cannot confirm a release. The local copy stays identified by the library album id. Raw library title, artist, year and artwork id stay on the result. If the album genre is missing, an artist genre may fill in only when that fallback is labelled.

## Normalization, tolerance and vetoes

Compare titles and artists after Unicode NFC, trim, collapsed whitespace and lower case. Track durations may differ by at most 2000 ms. That figure is a published starting tolerance, not a measured provider result.

Veto a candidate when any of these disagree: release identifier, track count, disc, position, normalized track title, duration beyond tolerance, or artwork id when both sides supply one. A missing library year is not filled from a candidate year. Two candidates with the same decisive evidence stay withheld.

Confirm only when exactly one candidate carries the library release identifier and the ordered tracks agree. Otherwise abstain, or report the first conflicting field when the identifier matches and the tracks do not.

## Confidence and withheld links

Release confidence is `confirmed`, `withheld` or `conflict`. Recording confidence is reported separately for each library track. When the release is not confirmed, withhold release photos, timed lyrics and edition credits. Playback keeps the local copy. Invented album and track credit scopes stay in [credit subject fixtures](credit-subject.md).

## Correction and undo

A local correction may name one candidate release. The correction is accepted only when that candidate's tracks agree. It writes a new mapping revision and still does not change the library album id. Undo or reset restores the automatic decision and writes another revision. Correction and undo do not need provider access. Listener inspect, choose, reset, attribution and local persistence stay in [edition correction](edition-correction.md).

## Limits

The matcher is local and synthetic-fixture tested. It does not prove a live provider lookup, artwork rights, or a physical-device review. Parent acceptance for later cards stays with the issues that consume this mapping.
