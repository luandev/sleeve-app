# Diagnostic canary fixtures

Proposed synthetic privacy traces for [#136](https://github.com/luandev/sleeve-app/issues/136). These fixtures give [#59](https://github.com/luandev/sleeve-app/issues/59) invented access token, path, album, device and query markers in nested errors. They are not a production exporter, a log collector, or a live diagnostic dump. Local measurement stays in [playback measurement](playback-measure.md).

The corpus defines allowed aggregate fields and expected output. All markers disappear, including URL-encoded and mixed-case values. Unknown fields are dropped. Byte and event ceilings hold. A deliberately retained marker must fail.

```mermaid
flowchart TD
  A["Invented access token, path, album, device and query markers in nested errors"] --> B{"Only permitted bounded fields remain?"}
  B -->|Yes| C["Allow sanitized report"]
  B -->|No| D["Reject unsafe output"]
  R[Deliberately retained marker] --> D
```

## Scope

The fixture file is `tests/fixtures/diagnostic-canaries.json`. The check is `node --test tests/diagnostic-canaries.test.mjs`. The check uses a test-local allowlist and invented strings only. It never collects actual logs. Snapshots stay in memory. The check hashes the invented inputs before and after each replay and requires those hashes to stay unchanged. Production export stays in #59.

Allowed aggregate fields are `eventCount`, `stallCount`, `durationMs`, `platform` and `build`. Nested errors may carry invented markers, but those markers must be absent from the sanitized report. URL-encoded and mixed-case values in allowed fields are replaced with `[redacted]`. The report keeps at most 8 events and 1024 bytes.

## Limits

These fixtures do not prove a production diagnostic export, a live device dump, or physical-device playback. Parent acceptance stays with #59.
