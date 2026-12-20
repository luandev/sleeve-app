# Volume and recovery wireframes

Wireframes for [#87](https://github.com/luandev/sleeve-app/issues/87). This prototypes quick volume, precise listening controls and interruption recovery for [#62](https://github.com/luandev/sleeve-app/issues/62). The inventory inputs are `apps/listener/src/Transport.tsx`, `apps/listener/src/Settings.tsx`, `apps/listener/src/controls.tsx` and `apps/listener/src/SliderControl.web.tsx`. Capability truth stays with [#46](https://github.com/luandev/sleeve-app/issues/46). The production panel stays with [#47](https://github.com/luandev/sleeve-app/issues/47). Recovery measurement stays with [#52](https://github.com/luandev/sleeve-app/issues/52) and [#70](https://github.com/luandev/sleeve-app/issues/70). Transport and volume stay unchanged.

Observed notes come from that source on `main` at `8c76915`. Proposed notes are the later compact and wide paths. No browser journey, native compilation or physical-device measurement is claimed here.

```mermaid
flowchart LR
  A[Hear music] --> B[Reach quick level]
  B --> C[Inspect advanced controls]
  C --> D[Dismiss and resume context]
  B -->|Unavailable| E[Preserve access and listener intent]
  C -->|Retry then pause| F[Keep pause and listener intent]
```

## Where state lives now

| State | Observed owner | Lost when Settings closes? |
| --- | --- | --- |
| Application gain | Preferences `options.volume`, default `0.65` | No. |
| Applied player volume | Player provider `setVolume` | No. |
| Playing, pause, buffering, current track | Player status | No. |
| Settings tab | `Settings` local state | Yes. The sheet unmounts Settings. |
| Error text | Player or catalog | No. |

Volume writes application gain. It does not read or set device level. There is no mute control. Studio `Input sensitivity` is analysis gain for the fluid, not listening volume.

## Observed now

The Expo transport stacks below width 850 and hides inline volume. At width 850 and above, Volume sits beside Previous, Play or Pause, and Next. Seek stays on the transport at every width. Settings, Listening tab, always shows Volume. Compact volume therefore takes an extra Settings step.

The Range label is `Volume`. The value is shown to two decimals unless the control is compact. Seek is compact and commits on complete. Volume commits on change. The web slider uses `aria-label`. Focusing the slider does not by itself change the value. Keyboard arrows on the web slider do change the value.

Buffering appends ` · Buffering…` to the artist line. Volume stays enabled while the track is buffering. At width 850 and above, inline Volume can change while buffering without opening Settings. Below width 850, Volume is reached through Settings. Opening Settings covers the room; the player keeps the current record.

There is no listening EQ, no reset-volume action, and no audio-output route picker. Studio routes map analysis signals to fluid targets. Those routes are not output devices. Native crossfade is marked unsupported in Settings. Crossfade preference can still be saved.

Play failure says `Playback could not start. Press Play to try again.` A media error says `This audio file could not be played. Try another track.` The room shows `p.error` or `catalog.error` as an alert, including the raw message. On web, Pause increments the play generation and pauses the media. A late rejected Play is ignored if that generation changed. Native Pause uses the playlist pause. There is no automatic retry loop. Retry is a later Play.

The browser reference keeps a volume slider on the transport at compact widths. That surface is not the Expo compact path.

## Compact volume path

Synthetic input: `Amber Ledger` by `Copper Ensemble` is playing. Width is 390. Application gain is `0.65`. Device level is unknown.

Annotated compact frame:

```text
[sleeve / listening room]  Library  Immersive  Settings
Amber Ledger · Copper Ensemble
Previous   Play/Pause   Next
elapsed -------- seek -------- duration
Proposed: Volume 0.65   Mute
```

| Step | Proposed walk | Observed now |
| --- | --- | --- |
| Reach quick level | Volume and mute sit on the compact transport when application gain is supported. | Compact transport has no volume. Open Settings, Listening, then Volume. |
| Change while buffering | Volume stays reachable. Buffering stays labelled. | Compact Volume is in Settings and stays enabled. Transport shows `Buffering…`. |
| Open advanced controls | Settings remains one layer deeper for precise values. | Settings is the only compact volume path. |
| Dismiss | Close returns to the same record, pause state and application gain. | Close unmounts Settings. Playback continues. Focus is not restored. |

Unsupported compact capability: if application gain cannot be set, show Volume as unavailable and keep Play, Pause and seek. Do not invent a device-level slider.

## Wide volume path

Synthetic input: same record. Width is 1000. Application gain is `0.65`.

Annotated wide frame:

```text
[sleeve / listening room]           Browse records  Immersive  Settings
Amber Ledger                  On this record     Follow the thread
Previous   Play/Pause   Next   Volume 0.65
elapsed -------- seek -------- duration
```

| Step | Proposed walk | Observed now |
| --- | --- | --- |
| Reach quick level | Inline Volume and mute stay beside transport. | Inline Volume is present at width 850 and above. There is no mute. |
| Precise value | The wide control shows the current application gain. | Range shows the value to two decimals. |
| Advanced controls | Settings still holds precise listening controls. | Settings Listening also has Volume. |

## Precise controls, reset, EQ and routes

| Control | Proposed result | Observed now |
| --- | --- | --- |
| Precise values | Show application gain to two decimals. Keyboard and assistive tech can set the same value. | Volume Range shows two decimals. |
| Incremental changes | Arrow keys or step buttons change gain by `0.01`. Focus alone must not alter values. | Web slider step is `0.01`. Focus alone does not change the value. |
| Reset | Explicit reset restores the last confirmed gain, or `0.65` if none is stored. | No reset-volume action. |
| Unsupported EQ | Mark EQ unsupported. Do not draw a fake equalizer. | No listening EQ. |
| Unavailable routes | If the output route cannot be listed or changed, say so. Keep application gain. | No output-route picker. Studio routes are fluid mappings. |
| Volume, seek and panel drag | Volume, seek and any later panel drag stay separate gestures. | Volume and seek are separate Range controls. There is no panel drag. |

Never suggest boosting a quiet output to diagnose streaming. A quiet or failed stream stays a playback diagnostic, not a volume diagnosis.

Accessible alternatives: named Volume, named Mute, visible value, and keyboard steps. Touch assistive technology uses the same named controls. Focus order on compact proposed transport: Previous, Play or Pause, Next, seek, Volume, Mute. Wide observed order: Previous, Play or Pause, Next, Volume, seek.

## Startup, pause, interruption, buffering, retry and codec failure

Synthetic sequence: start `Amber Ledger`, pause, resume, buffer, fail, retry, then pause while retrying.

| Case | Synthetic input | Proposed result | Observed now |
| --- | --- | --- | --- |
| Startup | Choose `Amber Ledger` | Show loading, then the first track. Volume stays at the stored application gain. | Load clears the queue and calls Play. Transport shows the track title. |
| Intentional pause | Press Pause | Playback stops. Later focus or Settings does not resume it. | Pause stops the playlist. Play is required to resume. |
| Interruption | Output is interrupted | Keep listener intent. Resume only if the listener had not paused. | Audio mode uses `doNotMix`. There is no interruption banner. |
| Buffering | Track not ready | Keep `Buffering…`. Volume remains usable. | Artist line shows `Buffering…`. |
| Retry | Play fails | Offer Play as retry. Keep the error short. | Message asks to Press Play to try again. |
| Codec failure | Unplayable file | Name the failure without a raw codec dump. Keep the queue. | Message says the audio file could not be played. |
| Retry-then-pause | Press Play to retry, then Pause before sound returns | Pause wins. Confirm no surprise restart. | Web Pause increments play generation and pauses media. A late rejected Play is ignored if the generation changed. Native Pause uses the playlist pause. |

Diagnostic entry: proposed copy names the failed action and the next step. Observed alerts can show the raw error string. Do not attach private device details.

## Focus map

Proposed compact focus: header Library, Immersive, Settings, then transport Previous, Play or Pause, Next, seek, Volume, Mute. Settings Listening focus starts at Volume. Close returns to the Settings opener.

Observed: compact transport has no Volume in the tab order. Volume is reached through Settings. Focus alone does not change Volume. Closing Settings does not restore focus.

## Limits

This spike does not implement transport, volume, mute, EQ or recovery. Compact layout, physical remote, device-level mixing, interruption and codec measurement remain unverified. The resettable level walkthrough is the [listening prototype](listening-prototype.md). Handoff is to [#46](https://github.com/luandev/sleeve-app/issues/46) and [#47](https://github.com/luandev/sleeve-app/issues/47).

The local check is `node --test tests/volume-recovery-wireframes.test.mjs`. A full checkout reads this document plus `Transport.tsx`, `Settings.tsx`, `controls.tsx` and `SliderControl.web.tsx`. The browser-image verify stage omits `docs/` and listener TSX, so that reduced tree skips those source checks.
