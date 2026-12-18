# Manual installation and recovery

The repository builds and tests portable artifacts. It does not select a server, contact an operator machine or automate a running installation. Keep private topology, device addresses, credentials and operational evidence in operator-owned documentation outside this repository.

## Local browser reference

Use Node 22 or newer. Configure the server with private environment values based on `env.example`, then run `npm start` and open `http://127.0.0.1:8787`. Plex credentials remain server-side. The API is read-only and retains its Host allowlist. Anyone able to reach the listener can access the configured library; use an appropriately restricted network and do not expose it directly to the internet.

## Local Expo web validation

Run `npm run app:install`, `npm run app:check` and `npm run app:web`. Set `SLEEVE_WEB_ROOT=apps/listener/dist` before `npm start` to serve the exported app and API together. Without that variable, the server serves the browser reference. Use synthetic fixtures for reproducible tests; private-library checks are manual and their data does not belong in commits or CI artifacts.

## Optional container installation

`compose.yaml` is an example with caller-supplied settings, not a deployed stack. It defaults to a loopback bind when used with the example environment. An operator may build an image locally or select a tested registry image by immutable digest. Confirm its source/release evidence before installation. Preserve the Host allowlist, server-only credentials, restricted bind and persistent data.

Before any manual update, retain the previous image reference and privately back up configuration/state. Check health and `/api/ready` after installation. A healthy process alone is not proof of playback. If verification fails, the operator restores the previous image/configuration and compatible state, then repeats checks. Schema compatibility and migrations must be reviewed before relying on rollback. This repository cannot declare a particular installation healthy.

## Android possibility

Use `npm run app:android:export` for an Android JavaScript build check. Actual native builds require the developer's own Android/Expo setup and signing decisions. Emulator/install tests and physical-device interruption/background tests must be recorded separately. No native store submission, credential provisioning or remote update is implied.
