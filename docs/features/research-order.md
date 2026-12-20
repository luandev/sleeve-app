# Research order fixtures

Proposed synthetic overnight and live research traces for [#123](https://github.com/luandev/sleeve-app/issues/123). These fixtures give [#73](https://github.com/luandev/sleeve-app/issues/73) invented skip, restart, preload, aged-job and disabled-provider examples after the [#91](https://github.com/luandev/sleeve-app/issues/91) cache fixtures and the [research contract](research-contract.md). They are not a production scheduler, a provider lookup, or device evidence. Parent acceptance stays with [#73](https://github.com/luandev/sleeve-app/issues/73).

An overnight job, a recent addition, a preload and a confirmed play share one job per subject and provider. Confirmed live intent promotes that unique active job to foreground. A preload never marks a listen and stays at low priority. Skip and restart keep one job and the completed evidence. An aged job runs. A disabled provider makes zero calls. Ordering uses a fake timezone, a retry clock and a deterministic rank.

```mermaid
flowchart TD
  A["An overnight job, a recent addition, a preload and a confirmed play"] --> B{"Live intent confirmed?"}
  B -->|Yes| C["Promote unique active job"]
  B -->|No| D["Keep preload at low priority"]
```

## Scope

The fixture file is `tests/fixtures/research-order.json`. The check is `node --test tests/research-order.test.mjs`. The check uses Node built-ins, invented inputs, named cases and explicit expected results. It hashes the invented inputs before and after each replay and requires those hashes to stay unchanged. Production scheduling stays unchanged.

The fake timezone is `configured-local`. The overnight window is 01:00–05:00 in that zone. The retry clock uses integer milliseconds. Deterministic ordering prefers foreground, then recent addition, then overnight, then preload, then subject id.

## Cases

A confirmed play promotes the unique active job. A preload never marks a listen. Skip and restart keep one job per subject and provider, foreground preference and retained completed evidence. An aged job runs. A disabled provider makes zero calls. Overnight and live demand keep the deterministic order.

## Verification

Run `node --test tests/research-order.test.mjs`. Mutate one expected field to prove the assertion fails, then restore it. A full checkout reads this document. The browser-image verify stage omits `docs/`, so that reduced tree skips the owning-document check. The fixture rows still run.

## Limits

These fixtures do not run a live scheduler, call a metadata provider, or prove physical-device playback. Parent [#73](https://github.com/luandev/sleeve-app/issues/73) stays open.
