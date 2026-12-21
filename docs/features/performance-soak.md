# Listening performance and long sessions

Proposed measurement for [#61](https://github.com/luandev/sleeve-app/issues/61). The [existing clock baseline](playback-budgets.md) and [listening room targets](listening-room-redesign.md) define the comparison.

```mermaid
flowchart TD
  A[Generated albums on loopback] --> B[Replay view changes, record switches and page transitions]
  B --> C[Sample media, frames, memory, queue, cache and workers]
  C --> D{Disruption or budget breach?}
  D -->|Yes| E[Flag regression and repeat without effects]
  D -->|No| F[Retain synthetic evidence only]
  E --> G[Hold physical and audible claims]
  F --> G
```
