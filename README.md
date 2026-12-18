# Sleeve

A listening room for your Plex music collection. Put on an album, explore its artwork, and watch the music move through a fluid canvas of cover-inspired colours.

Sleeve puts the record first. Suggestions offer somewhere to go next without taking over the album. Shape the atmosphere and curate track colours while the music keeps playing.

## What you can do

- Browse albums and filter by genre, mood, year and other available metadata.
- Choose tracks, seek, adjust volume and explore suggestions from different artists.
- Tune the fluid backdrop and save colours for individual tracks.
- Explore the browser reference through its spatial genre browser, keyboard controls or album grid.

Recommendations use the metadata your collection provides. Missing genre or tempo information stays unknown.

## Project status

Sleeve is in active development, before stable 1.0. The original browser application remains the reference implementation. A React Native application built with Expo targets web, Android and iOS, with an album playlist, library filters, settings and overlapping playback on web.

Native audio analysis, overlapping playback and reliable long-running background sessions still need implementation and physical-device verification. A successful JavaScript export does not establish device behavior.

See the [delivery plan](plan.md) and [Expo guide](docs/expo.md) for current capabilities and remaining work.

## Try the browser application

You need Node.js 22 or newer and a Plex server with a music library. The browser reference needs no package installation or build step.

```sh
export PLEX_URL=http://your-plex-host:32400
export PLEX_TOKEN=your-private-token
npm start
```

In PowerShell:

```powershell
$env:PLEX_URL = 'http://your-plex-host:32400'
$env:PLEX_TOKEN = 'your-private-token'
npm start
```

Open [localhost:8787](http://127.0.0.1:8787). Keep real credentials out of source control and the public directory. [env.example](env.example) lists server settings.

Sleeve is designed for a trusted local network. Anyone who can reach its listener can browse and play the connected library; there is no application login. The Plex token stays on the server, and the API does not modify your library. Each browser plays its own audio.

## Work on the Expo application

```sh
npm run app:install
npm run app
```

Follow the [Expo setup guide](docs/expo.md) for API configuration and native development builds. Only the API origin belongs in public Expo configuration; Plex credentials stay server-side.

For a same-origin web preview, run `npm run app:web`, set `SLEEVE_WEB_ROOT` to `apps/listener/dist`, then run `npm start`. Leave that variable unset to serve the browser reference.

## Development and hosting

```sh
npm run check
npm test
npm run app:check
npm run app:web
npm run check:workflow
```

Start with [AGENTS.md](AGENTS.md) and the [development workflow](docs/development.md) before contributing. For containers and trusted-LAN hosting, see the [deployment guide](docs/deployment.md).

Browser codec support affects playback. HTTPS is needed for AudioWorklet on ordinary LAN origins. Personal settings and colours are stored on the device; music and artwork remain on Plex.

The [documentation index](docs/index.md) links architecture, design and feature plans.

## License

MIT. The bundled fluid-wallpaper engine retains its [license](public/vendor/LICENSE) and [provenance](THIRD_PARTY_NOTICES.md).

Releases are independent of any installation. Validate locally on web and, where applicable, Android; server operators review releases and update manually. See the [development and release boundary](docs/features/automated-delivery.md).
