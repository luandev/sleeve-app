# Album preview intent

Pure model for [#207](https://github.com/luandev/sleeve-app/issues/207) and the
[listening room redesign](listening-room-redesign.md). Preview navigation has no transport effect.

```mermaid
flowchart LR
  Browse[Arrow or swipe] --> Neighbor[Select adjacent stable album ID]
  Neighbor --> Cover[Show matching cover or placeholder]
  Back[Return to playing] --> Reset[Discard preview and invalidate its request]
  Play[Explicit Play album] --> Intent[Emit one play intent for this preview]
  Metadata[Artwork reply] --> Match{Current preview request?}
  Match -->|Yes| Cover
  Match -->|No| Drop[Ignore reply]
```

Map arrow and swipe direction to the same single-step event. Collection
order and stable IDs determine neighbors, including when titles match.
At either boundary the state stays put. A null artwork value represents
the placeholder; it never inherits artwork from the playing record.

Play emits once per preview selection. The caller must apply the returned
state before dispatching the intent. Only a confirmed playing snapshot updates
the playing record. Returning to playing or changing selection increments the
generation, so late artwork replies cannot affect a newer preview.

Run `node --experimental-strip-types --test apps/listener/tests/album-preview.test.mjs`.
This model has no gesture, artwork loading or transport integration.
