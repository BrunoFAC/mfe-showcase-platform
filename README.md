# mfe-showcase-platform

Cross-repository tooling and the full specification of the **MFE Showcase**: a production-style micro frontend platform (React 19, Rsbuild, Module Federation 2, Mantine, TanStack Query, MSW) split into five repositories.
> **Demo security notice.** The role is chosen freely on the role selection screen. Authorization in this showcase is only demonstrated, in the client and in the MSW mock API; real enforcement of the rules belongs to the backend ([specification §29](https://github.com/BrunoFAC/mfe-showcase-platform/blob/main/docs/README.md#29-security)).
**Live demo:** <https://brunofac.github.io/mfe-showcase-host/> (no backend: the data comes from the MSW mock API in the browser).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshot-dark.png">
  <img alt="Product list of the live demo" src="docs/screenshot.png">
</picture>

## Architecture

```mermaid
flowchart LR
    browser((Browser)) --> host["host<br/>mfe-showcase-host"]
    host -- "Module Federation" --> shared["shared<br/>mfe-showcase-shared"]
    host -- "Module Federation" --> catalog["catalog<br/>mfe-showcase-catalog"]
    host -- "Module Federation" --> orders["orders<br/>mfe-showcase-orders"]
    catalog --> shared
    orders --> shared
    orders -. "RPC (mock API), never code" .-> catalog
```

Each app builds, tests and deploys on its own GitHub Pages site under `brunofac.github.io`, so the host loads the remotes from the same origin.
## What lives here

- [`docs/README.md`](docs/README.md): the full specification, with architecture, conventions, ADRs (§32), status and changelog (§34).
- `scripts/`: `runAll`, `checkSingletons`, `syncTypes`, `devAll`, `buildPages` (GitHub Pages layout).
- `preview/server.mjs`: single-origin preview of the four builds; `--pages` serves the GitHub Pages layout.
- `e2e/`: Playwright + axe suite; `e2e-pages/`: smoke of the GitHub Pages layout.
- `.github/workflows/e2e.yml`: E2E on the five repositories checked out side by side.

## Run locally

```bash
for repo in platform shared catalog orders host; do
  git clone https://github.com/BrunoFAC/mfe-showcase-$repo $repo
done
cd platform
npm ci
npm run install:all   # npm ci in shared, catalog, orders and host
npm run dev:all       # host http://localhost:3000 (catalog :3001, shared :3002, orders :3003)
npm run check:all     # singleton pins + Biome + TypeScript + cspell in every repo
npm run build:all
npm run test:all
npm run e2e           # build + Playwright against the local preview (http://127.0.0.1:8080)
npm run e2e:pages     # build with the GitHub Pages layout + smoke (http://127.0.0.1:8081)
```

Refresh the screenshot of every README after `npm run build:pages`: `CAPTURE_SCREENSHOT=1 npx playwright test -c playwright.pages.config.ts -g "showcase screenshot"`.
## Repositories

| Repository | Role | Site |
|---|---|---|
| [mfe-showcase-host](https://github.com/BrunoFAC/mfe-showcase-host) | Pure host: session, routing, guards, menu | <https://brunofac.github.io/mfe-showcase-host/> (live demo) |
| [mfe-showcase-shared](https://github.com/BrunoFAC/mfe-showcase-shared) | Platform remote: components, fetch layer, stores, i18n | <https://brunofac.github.io/mfe-showcase-shared/> (remote entry) |
| [mfe-showcase-catalog](https://github.com/BrunoFAC/mfe-showcase-catalog) | Feature remote: products | <https://brunofac.github.io/mfe-showcase-catalog/> (remote entry) |
| [mfe-showcase-orders](https://github.com/BrunoFAC/mfe-showcase-orders) | Feature remote: orders | <https://brunofac.github.io/mfe-showcase-orders/> (remote entry) |
| [mfe-showcase-platform](https://github.com/BrunoFAC/mfe-showcase-platform) | Cross-repo tooling, E2E, full specification | — |

The full specification (architecture, conventions, ADRs, status) is [`docs/README.md` in mfe-showcase-platform](https://github.com/BrunoFAC/mfe-showcase-platform/blob/main/docs/README.md); section references in the code (`§12.5`) point to it.

## License

[MIT](LICENSE) © 2026 BrunoFAC