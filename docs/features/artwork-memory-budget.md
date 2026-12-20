# Shared artwork and media memory budget

Implemented delivery for [#60](https://github.com/luandev/sleeve-app/issues/60). Parent acceptance stays with [#22](https://github.com/luandev/sleeve-app/issues/22). Grid, current sleeve and visual extraction share one decoded-artwork budget. The initial target is 16 MiB of app-owned decoded RGBA bytes. That number is a starting budget, not a measured device result.

```mermaid
flowchart TD
  Load[Grid, sleeve or visual extraction retains a decoded copy] --> Count[Count width × height × 4 bytes once per asset]
  Count --> Within{Decoded bytes within 16 MiB and no pressure?}
  Within -->|Yes| Keep[Keep the copy and record every consumer]
  Within -->|No| Evict[Evict optional grid, atlas and extraction copies]
  Evict --> Current[Keep current sleeve art]
  Evict --> Audio[Leave the active stream playing]
  Pressure[Memory pressure] --> Evict
  Album[Album change] --> Demote[Previous sleeve becomes optional]
  Demote --> Evict
```

A retained copy is counted from decoded dimensions, not from compressed file size. Two consumers of the same cover count as one decoded allocation. Optional copies leave first. Current art and the active stream stay. An essential cover larger than the budget is kept and reported over budget rather than dropped.

The browser reference accounts covers in `public/artwork-budget.js`. Library cards release off-screen `src` values. The genre atlas keeps images under the shared byte budget instead of a 150-image count. Next-room picks and palette extraction use the same accounting. Hidden pages call `pressure()`, which drops optional copies and leaves playback alone.

The Expo listener uses the same rules from `apps/listener/src/artwork-budget.mjs`. `BudgetedImage` records decoded dimensions from the image load event for the grid, artist cards, current sleeve and next-record picks. Visual extraction keeps only the current cover payload. Look metadata stays capped at 100 entries. Queue accounting keeps the current album and one successor. Media accounting records the active stream and never pauses it.

The check is `node --test tests/artwork-memory-budget.test.mjs`. Synthetic cases cover shared consumers, long scrolling past a small byte limit, album changes, a large optional image, pressure, invalid dimensions and a locally corrupted expected result. The invented playback object stays playing with the same source.

This change does not measure GPU or browser overhead, native heap, or a physical-device memory run. The 16 MiB target stays subject to that later tuning. Browser journeys and Android compilation are separate evidence. Parent [#22](https://github.com/luandev/sleeve-app/issues/22) still owns the release performance gate.
