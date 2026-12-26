# Card selection and pins

Model for [#206](https://github.com/luandev/sleeve-app/issues/206). See the
[six named destinations](album-card-states.md) and the [room redesign](listening-room-redesign.md).

```mermaid
flowchart LR
  Pick[Select destination] --> Page[Open album, stack card or liner page]
  Pin[Pin current destination] --> Album[Restore destination on album change]
  Album --> Pending[Reset content and increment request generation]
  Response[Content response] --> Match{Current request generation?}
  Match -->|Yes| Content[Show content or unavailable placeholder]
  Match -->|No| Drop[Ignore obsolete response]
```

Album opens the stage. Info, Files and Summary open their stack cards.
Artwork and Lyrics open their liner pages. Tracks, Queue and Notes can
also be selected directly. Pins store a destination type. On album change
the reducer opens the pin, or Album if unpinned, and resets content to pending.
Unpin leaves the destination and its content in place. Timer events do not
change selection.

Responses must echo the album, destination and generation from the request.
The generation also rejects late results after leaving and reopening the same
page. Empty results produce an unavailable state while preserving the page.
UI, storage and fetching are left to integration.

Run `node --experimental-strip-types --test apps/listener/tests/card-selection.test.mjs`
to verify the named routes, pin continuity, stale replies and unavailable lyrics.
