# Deterministic meter fixtures

Verification slice for [#199](https://github.com/luandev/sleeve-app/issues/199), supplying evidence for [#46](https://github.com/luandev/sleeve-app/issues/46). The [Listening Room design](listening-room-redesign.md#05--audio-control) owns the product intent. This verifies signal expectations with synthetic inputs; it does not connect to a live meter, an EQ tap, or speaker volume.

```mermaid
flowchart LR
  P[Injected PCM window] --> A{Samples present?}
  A -->|Yes| R[Measure stereo RMS and clamp to dBFS scale]
  A -->|No| U[Audio reading unavailable]
  D[Injected final visual drive] --> V{Finite value?}
  V -->|Yes| C[Clamp to 0 to 100 percent]
  V -->|No| W[Visual reading unavailable]
```

Use a 1,024-sample window at 48 kHz. A 1.5 kHz tone completes exactly 32 cycles. Send the same samples into both channels of the existing stereo analyser. For this fixture, clamp audio display values to -60 to 0 dBFS. A missing window is unavailable, not a silent window. Clamp the separately injected final visual drive to 0–100%; it is not derived from PCM RMS.

| Synthetic input | Expected result |
| --- | --- |
| Present window with all zeros | -60 dBFS floor |
| Full-amplitude / half-amplitude sine | -3.01 / -9.03 dBFS within 0.1 dB |
| Absent PCM window | Unavailable, not -60 dBFS |
| Visual drive -0.1 / 0.5 / 1.2 | 0 / 50 / 100%, including when PCM is absent |
| Absent or non-finite visual drive | Unavailable, without suppressing valid PCM |

Run `node --test tests/meter-signals.test.mjs`. These are Node fixture results only; native availability and UI readings remain unverified.
