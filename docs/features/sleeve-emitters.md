# Sleeve emitter geometry

Implemented for [#213](https://github.com/luandev/sleeve-app/issues/213):
a pure mapper consumes the displayed sleeve rectangle and cached
[edge colors](cover-edge-palettes.md). No image reads, animation scheduling or
renderer calls belong here. Immersive renderer integration remains a separate gate.

```mermaid
flowchart LR
  Input[Visible sleeve and renderer bounds plus cached edge colors] --> Valid{Finite positive dimensions and options?}
  Valid -->|No| Empty[Return no emitters]
  Valid -->|Yes| Sample[Sample bounded edge midpoints and rotate around sleeve center]
  Sample --> Clip{Point inside renderer?}
  Clip -->|No| Skip[Skip point]
  Clip -->|Yes| Map[Normalize position and outward velocity with upward renderer Y]
  Map --> Result[Return at most 16 colored emitters]
```

`mapSleeveEmitters` accepts sleeve and renderer rectangles in the same screen-pixel
coordinate space, after layout and aspect-fit letterboxing. The sleeve rectangle
is the displayed unrotated artwork, not its source image dimensions or a rotated
axis-aligned bounding box. A clockwise rotation in degrees applies about its center.
Quarter turns use exact cardinal transforms so roundoff cannot discard samples
that lie precisely on a renderer boundary.
Recompute on geometry, rotation or palette changes; no per-frame sampling is needed.

Positions use bottom-left renderer UV coordinates from zero to one. Velocity uses
the same axes in normalized renderer units per time unit: `speedPixels` is a
positive pixel speed, default one. Dividing each component by its renderer dimension
preserves direction on nonsquare viewports. Colors retain sampler RGB values from
zero to 255 and follow the artwork edge through rotation. A later engine adapter
must convert units if needed; no engine API compatibility or rendered jets is claimed.

Each edge has one midpoint by default, up to four evenly spaced segment midpoints.
The hard limit is sixteen emitters. Invalid dimensions, colors or options return
an empty list. Points outside the renderer are skipped rather than clamped onto
its boundary. Output colors are copied so callers cannot mutate the cached palette.

## Verification

`node --experimental-strip-types --test apps/listener/tests/sleeve-emitters.test.mjs`
checks four exact portrait positions and velocities, offset letterboxing, clockwise
rotation, outward normals across viewport aspect ratios, invalid input, the count
limit, clipping and sampler compatibility. The portrait fixture expects top
`(0.5, 0.625)`, right `(0.75, 0.5)`, bottom `(0.5, 0.375)` and left `(0.25, 0.5)`.
At 90 degrees clockwise the red top edge moves to `(0.75, 0.5)` with rightward velocity.
Zero width or height produces no emitters. These are pure geometry tests; the change
adds no visible UI and does not establish browser rendering or physical-device proof.
