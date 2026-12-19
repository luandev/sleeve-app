# Sleeve

Personal music discovery room. React Native with Expo in `apps/listener`, a server-only Node/Plex API, and the owner's MIT-licensed WebGL2 engine. Read [Expo boundaries](docs/expo.md) before changing adapters. `public/` remains the verified browser reference until parity gates pass.

Beta direction: [plan.md](plan.md). Follow its accepted product principles, and distinguish proposed work from measured/shipped behavior.
Documentation map: [docs/index.md](docs/index.md). Keep one owning document per decision and link to it.

- Preserve the approved A baseline in `public/defaults.js` unless the user explicitly changes it.
- Do not commit `.env`, private configuration, tokens, library exports or browser storage dumps.
- Keep Plex credentials server-side. Preserve the Host allowlist and fixed read-only API routes; do not add generic proxy endpoints.
- Playback belongs to the root Expo Audio provider on native; never put audio in the visual WebView. Browser reference playback is client-local. Recommendations explain observed metadata connections; do not invent BPM or genre facts.
- Touch targets are at least 44px. The spatial browser retains keyboard and album-grid alternatives. Honor reduced motion.
- `public/vendor/` is an immutable snapshot of fluid-wallpaper; keep its license and manifest. Edit the source project separately for engine changes.
- Run `npm run check`, `npm test`, `npm run app:check` and `npm run app:web` after application changes. Docker builds repeat both. Record browser checks separately from unit-test evidence.
- Deployment: `docs/deployment.md` owns generic manual installation guidance. Keep device inventories, private topology, operational runbooks and host-management code outside this repository. Develop against local web and Android tests with synthetic fixtures.

- Feature diagramming is mandatory before implementation and in final documentation. Follow [development standards](docs/development.md), including the linked diagram and change-record PR gate. Repository skills: [issue](.agents/skills/sleeve-issue/SKILL.md), [develop](.agents/skills/sleeve-develop/SKILL.md), [pull request](.agents/skills/sleeve-pull-request/SKILL.md), [release](.agents/skills/sleeve-release/SKILL.md).

## Repository safety and portability

- This repository owns application code, synthetic fixtures, portable build/test/release workflows and generic documentation. It does not own an operator's machines or running installation.
- Never commit personal machine identifiers, private network endpoints, home directories, deployment inventories, private library exports, browser state, service dashboards or operator-specific runbooks. Use loopback or clearly fictional placeholders in examples.
- Never add SSH/deployment-request workflows, remote workers, host polling, personal-account allowlists or embedded installation targets. An operator installs and recovers releases manually outside this repository.
- Web development tests run locally against synthetic fixtures. Android is the mobile evaluation lane. Keep compilation, emulator/install tests and physical-device proof distinct. CI must not contact a personal server or depend on its library.
- Keep secrets server-side. Do not read/copy private configuration into build contexts, test artifacts or logs. Preserve the Host allowlist and fixed read-only API routes. Publication jobs get only the permissions needed for the artifact; PR execution remains read-only.
- Before a commit or PR, inspect staged paths/diffs and scan tracked content for credentials, personal endpoints and filesystem paths. Run the repository-boundary test plus appropriate application checks. Review issue/PR bodies, screenshots, logs and artifacts for the same private data before uploading them.
- Changes to repository/package visibility, credential scopes, deployment access or public service exposure require explicit owner authorization. A public repository does not authorize publication of private operational data. Never loosen protections or add a bypass to make checks pass.
- Private conversations and operator reports are not source material for public changelogs, issues, PR descriptions or release notes. Describe the product change without quoting or revealing the private report.
- Do not claim that deleting a file removes historical copies or guarantees confidentiality. Keep visibility unchanged unless the owner explicitly authorizes a change; escalate any unresolved history/metadata cleanup privately.

### Required preflight

1. Inspect the working tree and preserve unrelated changes; develop in an isolated checkout.
2. Identify whether the work belongs to portable application/release scope. Keep installation management external.
3. Update the owning diagram before implementation and keep documentation synchronized.
4. Inspect the exact staged diff and publication metadata for private content; run checks and attach only sanitized evidence.
5. Distinguish implemented, tested and still-unverified behavior. Do not publish or merge failing, missing or stale evidence.

For a request to pick a junior task, use [pick-junior-task](.agents/skills/pick-junior-task/SKILL.md) and the [v1.0 queue](docs/v1-release.md). A junior label alone does not indicate readiness.
