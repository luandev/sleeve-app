# Resume case fixtures

Proposed synthetic resume traces for [#130](https://github.com/luandev/sleeve-app/issues/130). These fixtures give [#17](https://github.com/luandev/sleeve-app/issues/17) invented paused-offset, replacement and missing-queue examples after the [#84](https://github.com/luandev/sleeve-app/issues/84) return paths. They are not a production session store, a browser storage dump, or device evidence. Parent acceptance stays with [#17](https://github.com/luandev/sleeve-app/issues/17). Return paths stay in [listening return paths](listening-return-paths.md).

A paused track, a shorter replacement and a missing queue item share a versioned in-memory snapshot. A compatible snapshot with a valid offset offers paused resume. A negative or over-duration position, an unknown schema version and missing media show a safe reset. Restart makes zero play requests and does not autoplay.

```mermaid
flowchart TD
  A["A paused track, a shorter replacement and a missing queue item"] --> B{"Compatible snapshot and valid offset?"}
  B -->|Yes| C["Offer paused resume"]
  B -->|No| D["Show safe reset"]
```

## Scope

The fixture file is `tests/fixtures/resume-cases.json`. The check is `node --test tests/resume-cases.test.mjs`. The check uses Node built-ins, invented inputs, named cases and explicit expected results. Snapshots stay in memory. It hashes the invented inputs before and after each replay and requires those hashes to stay unchanged. Production resume stays unchanged.

## Cases

A valid offset restores and offers paused resume. A negative offset and an over-duration position show a safe reset. A shorter replacement whose saved offset exceeds the new duration shows a safe reset. A missing queue item shows a safe reset without autoplay. An unknown schema version is rejected. Restart asserts zero play requests.

## Verification

Run `node --test tests/resume-cases.test.mjs`. Mutate one expected field to prove the assertion fails, then restore it. A full checkout reads this document. The browser-image verify stage omits `docs/`, so that reduced tree skips the owning-document check. The fixture rows still run.

## Limits

These fixtures do not restore a live listening session, write browser storage, or prove physical-device playback. Parent [#17](https://github.com/luandev/sleeve-app/issues/17) stays open.
