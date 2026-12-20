# Stream range fixtures

Synthetic byte-range and slow-read examples for [#109](https://github.com/luandev/sleeve-app/issues/109). These fixtures give [#71](https://github.com/luandev/sleeve-app/issues/71) a ten-byte contract for seeking, ignored ranges, unsatisfiable starts, stalled headers, mid-body pauses and cancellation. They are not a production stream proxy, a live library read, or device evidence. Startup and stall measurement stay in [playback measurement](playback-measure.md).

```mermaid
flowchart TD
  A["A generated ten-byte source requested from byte four"] --> B{"Range satisfiable?"}
  B -->|Yes| C["Return requested bytes or full response"]
  B -->|No| D["Return 416"]
  Ignore[Range ignored] --> Full[Whole response 200]
  Stall[Stalled headers] --> Wait[No body bytes yet]
  Pause[Mid-body pause] --> Hold[Headers already delivered]
  Cancel[Cancel request] --> Stop[No further delivered bytes]
```

## Cases

The source is the invented ten-byte string `0123456789`. A request from byte four asks for bytes 4–9. Lengths are bytes. Slow-read times are milliseconds on a fake clock.

| Case | Request | Expected |
| --- | --- | --- |
| range-from-four | `bytes=4-9` | 206, `bytes 4-9/10`, body `456789`, length six |
| range-ignored | Range ignored | 200, whole ten-byte body |
| range-start-ten | `bytes=10-` | 416, no body |
| stalled-headers | Observe before headers | Headers absent, zero body bytes |
| mid-body-pause | Headers, then four body bytes, then pause | Headers present, four body bytes, distinct from stalled headers |
| cancel-stops-bytes | Cancel after four body bytes | Delivered bytes stay at four |

## Scope

The fixture file is `tests/fixtures/stream-ranges.json`. The check is `node --test tests/stream-ranges.test.mjs`. The check validates names, units, explicit input and expected results, then compares the range table with the seeking assertion in `tests/server.test.mjs`. A deliberately mutated expected field must fail, then the original fixture is restored. The check does not change `server.mjs`.

These traces do not prove audible continuity, a slow-read budget, Android install or iOS distribution. Production delivery lives in [stream delivery](stream-delivery.md). Parent #71 still owns continuous delivery under slow reads.
