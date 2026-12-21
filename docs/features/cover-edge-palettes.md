# Cover edge palettes

Implemented for [#212](https://github.com/luandev/sleeve-app/issues/212): a pure
sampler receives already decoded synthetic or permitted RGBA pixels. It averages
nontransparent pixels along each outer edge, excluding corners when an edge has
interior pixels. Shorter edges include their endpoints. Missing or unusable sides use a neutral fallback. A bounded cache uses a
caller-supplied artwork revision; callers must change the key when artwork
changes. Invalid images are not cached, allowing a later retry. Transparent
pixels are ignored; other pixels contribute equally. Integration with image
loading and the fluid renderer remains planned.

```mermaid
flowchart TD
  A[Artwork revision and RGBA pixels] --> B{Cached revision?}
  B -->|Yes| C[Return cached edge colors]
  B -->|No| D[Average nontransparent outer-edge pixels]
  D --> E{Usable pixels per side?}
  E -->|Yes| F[Return side color]
  E -->|No| G[Use neutral fallback for side]
  F --> H[Cache bounded result]
  G --> I{Valid image?}
  I -->|Yes| H
  I -->|No| J[Return fallback without caching]
```
