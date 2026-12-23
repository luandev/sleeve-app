# Hardware screenshot scenes

Implemented for [#216](https://github.com/luandev/sleeve-app/issues/216): extend the
[visual fixture registry](visual-scenes.md) with resting, focused, pressed,
missing-data, long-title and enlarged-text hardware scenes. The opt-in gallery
uses real Action and TrackRow components, with injected static cover, disc and
meter illustrations for unfinished integrations. The [hardware board](hardware-board.md)
owns the proposed finishes; this fixture does not promote them to runtime tokens.

```mermaid
flowchart TD
  Registry[Named synthetic hardware scene and fixed readings] --> Render[Render opt-in gallery at compact and wide sizes]
  Render --> State[Apply actual focus or held press and text scale]
  State --> Geometry{Controls, text and focus inside visible bounds?}
  Geometry -->|No| Fail[Reject clipping and retain evidence]
  Geometry -->|Yes| Compare[Capture two clean runs without masks]
  Compare --> Review[Retain frames and assertions for maintainer review]
  Review --> Drill[Temporarily clip row and require geometry rejection]
  Drill --> Restore[Remove mutation and require geometry pass]
```

## Reproduce and review

Run `npm --prefix apps/listener ci`, `npm --prefix e2e ci --ignore-scripts`, then
`node e2e/hardware-scenes.mjs`. The command always exports the current gallery
revision, serves it on loopback, blocks external requests and opens a fresh browser
context for each run. Set `SLEEVE_TEST_BROWSER` to a local Chromium executable when
needed. `PREVIEW_DIR` selects an artifact directory; the default is
`dist/hardware-scenes`. The exporter invokes the installed Expo CLI through Node
so the same command works on Windows and Linux.

The registry is `tests/fixtures/visual-scenes.json`, under `hardware`. Inputs freeze
the disc at 32 degrees, audio at -18 dBFS and visual drive at 65%. Missing data shows
Unavailable and disabled controls. The gallery has no audio owner or meter clock.
The synthetic cover is an inline geometric SVG, with no image fetch. The fixed clock
is inherited from the registry; locale is en-US, timezone UTC, device scale one,
dark color scheme, ready fonts and reduced motion. Browser version and platform
are recorded in `hardware-results.json`; comparisons are within that environment,
not across OS font renderers. This does not pin a particular browser binary.

For each 430×880 compact and 1280×800 wide scene, the command:

1. Applies actual focus or a held pointer press to the shared Action. Enlarged text
   scales text sizes and explicit line heights to 150%, keeping viewport and hit
   targets unchanged. This is a browser fixture, not native font-scale evidence.
2. Measures all three controls (at least 44px), text, page overflow and ancestor
   clipping. Focus outlines must fit. Full-page captures retain vertically scrolling
   content. TrackRow retains its intentional two-line title truncation and full
   accessible name; arbitrary ancestor clipping is rejected.
3. Captures expected/current frames from two fresh contexts, with **no masks**.
   The existing comparison threshold is a summed RGB difference above 12, allowing
   at most 0.1% changed pixels. Geometry checks are independent of pixel tolerance.
4. In each resting scene, temporarily restricts the row to 20px with hidden overflow.
   The measured geometry must fail, and a clipped frame is retained. A `finally`
   restores the original style; geometry must pass again. No mutation persists.

Review `hardware-results.json` for all twelve scene/viewport pairs, two captures per
pair, both rejected clipping drills and both passing restorations. Inspect the
expected/current PNGs side by side, including full compact images below the initial
viewport, the long title, disabled labels, pressed opacity and independent focus.
Check that a rejection is visible in each clipped PNG. Frames and assertion output
are included in CI's `sleeve-visual` artifact with a seven-day retention.

The repository maintainer approves visual changes. The first clean capture is a
repeatability reference, **not an approved historical baseline**. Inspect new images
against the reviewed PR artifact before approving a fixture or component change;
do not treat two identical renders as design approval. Keep approved evidence outside
expired CI artifacts if a later review needs it. No automatic baseline rewrite occurs.

## Limits

Local validation captured all twelve pairs with zero changed pixels. Both deliberately
clipped rows failed geometry, and both restored rows passed. Image review covered
the full compact layout, enlarged text, long-title truncation, unavailable state,
focus and held press. The existing compact/wide gallery regression also passed its
clean comparisons, clipped-label rejection and lost-focus rejection. CI retains
revision-bound assertion output and images; these observations are not baseline approval.

These are synthetic web component scenes. Disc and meter drawings are injected
illustrations for unfinished integrations, not live hardware components or measured
audio output. Current shared controls retain existing tokens. Production routes do
not import the gallery. No physical Android, screen reader, performance or participant
walkthrough evidence is implied. Integration acceptance remains with #78 and its gates.
