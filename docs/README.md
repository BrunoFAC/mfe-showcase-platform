# Acme MFE Showcase

> **A complete, production-style micro frontend platform built only with open-source libraries.**
> One pure host, one shared remote that provides UI, fetch, state and navigation to the other three apps, and two feature remotes with *hybrid routes*.
>
> **This README is the single source of truth for the architecture.** It is written so that any engineer or AI agent can pick up the project cold, understand every decision, and keep implementing. Whoever changes the architecture updates this file **in the same change** (see [§3](#3-ai-operating-contract-read-first)).

---

## Table of contents

1. [What this project is](#1-what-this-project-is)
2. [Quick start](#2-quick-start)
3. [AI operating contract (read first)](#3-ai-operating-contract-read-first)
4. [Architecture overview](#4-architecture-overview)
5. [Tech stack](#5-tech-stack)
6. [Repository layout](#6-repository-layout)
7. [Coding conventions (mandatory)](#7-coding-conventions-mandatory)
8. [Module Federation setup](#8-module-federation-setup)
9. [Cross-app TypeScript types](#9-cross-app-typescript-types)
10. [The host app (`host`)](#10-the-host-app-host)
11. [The shared remote (`shared`)](#11-the-shared-remote-shared)
12. [Feature remotes and hybrid routes (`catalog`, `orders`)](#12-feature-remotes-and-hybrid-routes-catalog-orders)
13. [Lateral menu composition](#13-lateral-menu-composition)
14. [Navigation across remotes](#14-navigation-across-remotes)
15. [Fetch architecture (TanStack Query)](#15-fetch-architecture-tanstack-query)
16. [State management](#16-state-management)
17. [Forms](#17-forms)
18. [Mock API](#18-mock-api)
19. [Session and roles](#19-session-and-roles)
20. [Error handling and resilience](#20-error-handling-and-resilience)
21. [Version check and runtime updates](#21-version-check-and-runtime-updates)
22. [i18n](#22-i18n)
23. [Theming and UI components](#23-theming-and-ui-components)
24. [Testing](#24-testing)
25. [Linting and formatting (Biome)](#25-linting-and-formatting-biome)
26. [Environment variables](#26-environment-variables)
27. [Build, preview and deploy](#27-build-preview-and-deploy)
28. [CI](#28-ci)
29. [Security](#29-security)
30. [Feature specification](#30-feature-specification)
31. [Implementation plan and definition of done](#31-implementation-plan-and-definition-of-done)
32. [Architecture decision records](#32-architecture-decision-records)
33. [Glossary](#33-glossary)
34. [Implementation status and changelog](#34-implementation-status-and-changelog)

---

## 1. What this project is

**Acme Store Backoffice**: a fictional backoffice for a store, split into independently built and deployed frontends.

| App | Kind | Port | Responsibility |
|---|---|---|---|
| `host` | Pure host (exposes **nothing**) | 3000 | Bootstrap, providers, session, layout, federated router, lateral menu, version check |
| `shared` | Remote (exposes modules, renders no screen of its own) | 3002 | Design-system wrappers (`App*` components), fetch layer, stores, navigation, i18n, modals, drawers, helpers, types |
| `catalog` | Feature remote | 3001 | Products: list, detail, create, edit, delete |
| `orders` | Feature remote | 3003 | Orders: list, detail, create (from a product), change status |

`shared` is consumed by the other three apps. `catalog` and `orders` never import from each other; they communicate through URLs (navigation) only.

---

## 2. Quick start

```bash
# Requirements: Node 22 LTS (verified on Node 24.22.1), npm 10+.
# Five sibling repositories (ADR-013): shared/ catalog/ orders/ host/ platform/
cd platform
npm ci
npm run install:all   # npm ci in shared, catalog, orders and host

npm run dev:all       # host, shared, catalog and orders side by side
# host     → http://localhost:3000
# catalog  → http://localhost:3001  (standalone mode: npm run dev:standalone in catalog/)
# shared   → http://localhost:3002  (remote entry only)
# orders   → http://localhost:3003  (standalone mode: npm run dev:standalone in orders/)

npm run check:all     # singleton pins + Biome + TypeScript + cspell in every repo
npm run test:all      # Vitest in every repo
npm run build:all     # production build of every repo (shared first)
npm run types:sync    # rebuild shared and copy its Module Federation types into the consumers
npm run preview       # single-origin Node preview of the four builds → http://127.0.0.1:8080
npm run e2e           # builds every repo, then Playwright against the local preview
npm run build:pages   # every app built for the GitHub Pages layout (/mfe-showcase-<app>/, ADR-017)
npm run preview:pages # serves that layout on http://127.0.0.1:8081
npm run e2e:pages     # build:pages + Playwright smoke of the published layout```

Each repository also runs `npm run check`, `npm run build` and `npm test` on its own.

The mock API (MSW) is on by default (`PUBLIC_API_MOCKS=true`), so the whole app works with no backend.

---

## 3. AI operating contract (read first)

These rules apply to **any agent (human or AI)** working on this repository.

### 3.1 Work loop: do not stop until done

1. Read this README end to end before changing anything.
2. Pick the first unfinished phase in [§31](#31-implementation-plan-and-definition-of-done) and the [§34](#34-implementation-status-and-changelog) status table.
3. Implement it **following [§7](#7-coding-conventions-mandatory) exactly**.
4. Run, in this order, and read the output:
   1. `npm run check:all` in `platform/` (singleton pins, then Biome + `tsc --noEmit` + cspell in every repo)
   2. `npm run build:all`
   3. `npm run test:all`
   4. `npm run e2e`, from Phase 9 onwards
5. Any red result: fix the cause, never the symptom. Never weaken a check, a test or a Biome rule. Never use `any`, `@ts-ignore`, `@ts-expect-error`, the non-null `!` or `biome-ignore`.
6. Green: update [§34](#34-implementation-status-and-changelog) (status and changelog) and any README section the change affected, then move to the next phase.
7. **Keep going until every phase is done and every command in step 4 is green.** Do not stop to ask questions. When information is missing, choose the best-supported option, leave a `// DECISION: <what was assumed>` comment, and list it under "Open decisions" in §34.

### 3.2 README maintenance rules

- **Any change** to architecture, folder layout, conventions, scripts, environment variables, contracts, routes or dependencies updates the matching section **in the same commit**.
- New screen or route → update [§30](#30-feature-specification) and the route tables in [§12](#12-feature-remotes-and-hybrid-routes-catalog-orders).
- New dependency → update [§5](#5-tech-stack) and say why it was added.
- New architectural decision → add an ADR to [§32](#32-architecture-decision-records).
- The README is written in **English**. User-facing copy in the app goes through i18n (`pt` and `en`).

### 3.3 Hard rules

- Only open-source, public npm packages. No private registries.
- Do not add a dependency when an existing one, or a few lines of code, does the job.
- Reuse existing helpers before creating new ones; search `shared/` first.
- No magic strings or numbers in code, except styling values: name them as constants.
- One React component per file.
- Files over **150 lines** are split.
- Never commit secrets. The only tokens in this project are fake mock tokens.

---

## 4. Architecture overview

```
                           ┌────────────────────────────────────────────┐
  Browser ────────────────▶│ host  :3000  (pure host, exposes nothing)  │
                           │  bootstrap → RootProvider → ConfigureApp   │
                           │  → useFederatedRouter → RouterProvider     │
                           └──────┬───────────────┬───────────────┬─────┘
                       static     │   dynamic     │   dynamic     │
                       imports    │   import()    │   import()    │
                 ┌────────────────▼───┐  ┌────────▼───────┐  ┌────▼──────────┐
                 │ shared  :3002      │  │ catalog :3001  │  │ orders :3003  │
                 │ exposes:           │  │ exposes:       │  │ exposes:      │
                 │ ./components       │◀─┤ ./shared       │  │ ./shared      │
                 │ ./fetch ./stores   │◀─┤ (routes, menu) │  │ (routes,menu) │
                 │ ./navigation ...   │  └────────────────┘  └───────────────┘
                 └────────────────────┘           ▲                  ▲
                          ▲                       └── import shared ─┘
                          └── imported by host, catalog and orders
```

### 4.1 Golden rules

1. **The host is pure.** It exposes nothing and owns no business screen. It owns only cross-cutting screens (select role, error, not found, remote unavailable).
2. **`shared` is the platform.** Everything reused by two or more apps lives there: UI wrappers, the fetch layer, stores, navigation, i18n setup, modals, drawers, helpers and types.
3. **Feature remotes expose one module: `./shared`.** It exports `<remote>Routes` (a `ScreensRecord`) and `<remote>MenuBuilders` (`FederatedMenuBuilder[]`). Mirroring the reference architecture, the exposed folder in a feature remote is literally called `src/shared/`.
4. **Hybrid routes.** Remotes declare **relative** route segments; the host applies the remote's **boundary** (`/catalog`, `/orders`) to build the absolute router paths. Menus and cross-remote links use **absolute** paths built with `to<Remote>Path()`. See [§12.2](#122-hybrid-routes-explained).
5. **Feature remotes never import each other.**
6. **Singletons.** `react`, `react-dom`, `react-router`, `zustand`, `@tanstack/react-query`, `i18next`, `react-i18next`, `@mantine/core`, `@mantine/notifications` and `msw` are shared as `singleton: true`. One instance per page.
7. **Async bootstrap everywhere.** Every app's `src/index.ts` is only `import("./bootstrap");`, so Module Federation can negotiate shared dependencies before React loads.
8. **Failure isolation.** A remote that fails to load never crashes the app: its routes render `RemoteUnavailableScreen`, its menu disappears, and navigation into it is blocked.

### 4.2 Request lifecycle (one example)

```
User opens /catalog/product-detail?productId=42
 → host router matches "/catalog" boundary + "product-detail" segment (from catalog/shared)
 → ProductDetailScreen (catalog) → useProductDetailHelper()
 → useRetrieveProduct({ productId: 42 })       (catalog/src/hooks)
 → useFetchQuery({ key, namespace, path, ... }) (shared/fetch, TanStack Query)
 → executeRequest → handlers.onRequestPrepare   (host: token + language)
 → fetch POST /api/rpc/RetrieveProduct          (MSW in dev/preview)
 → success: cache [key, data] → mapper → blocks render
 → error: hook onError returns true → host global handler → error toast with correlation id
```

---

## 5. Tech stack

| Concern | Library | Notes |
|---|---|---|
| Language | TypeScript 5 (`strict`, `noUncheckedIndexedAccess`) | |
| UI | React 19 | |
| Bundler | Rsbuild (Rspack) | Webpack-compatible API, fast builds, HMR |
| Federation | Module Federation 2.0: `@module-federation/rsbuild-plugin` | `mf-manifest.json`, singletons |
| Routing | React Router 7 (`react-router`) | `createBrowserRouter` built at runtime by the host |
| Server state | TanStack Query 5 | Wrapped by the `shared/fetch` layer (§15) |
| Client state | Zustand 5 + `immer` + `devtools` | Stores created through `StoreHelper.createStore` |
| Forms | React Hook Form + zod + `@hookform/resolvers` | `*.model.ts` hooks (§17) |
| Design system | Mantine 8 (`@mantine/core`, `@mantine/notifications`, `@mantine/dates`) | Wrapped as `App*` components in `shared` |
| Icons | `@tabler/icons-react` | |
| i18n | `i18next` + `react-i18next` | One namespace per app |
| Dates | `dayjs` | |
| Mock API | MSW 2 | Browser worker (dev and preview) and Node server (tests) |
| Unit tests | Vitest + Testing Library + `@testing-library/user-event` + jsdom | |
| E2E | Playwright + `@axe-core/playwright` | |
| Lint and format | **Biome** (no ESLint, no Prettier) | |
| Spelling | cspell + `@cspell/dict-pt-pt` | The Portuguese dictionary checks the `i18n.pt.ts` catalogues |
| Repositories | Five sibling repositories, npm with exact pins (ADR-013) | Each app builds and deploys on its own |
| Git hooks | husky + lint-staged | |
| Preview server | Node static server (`platform/preview/server.mjs`) | Single-origin topology; production uses any static server with the §27.3 rules |

---

## 6. Repository layout

```
<workspace>/                        # five sibling repositories (ADR-013)
├─ shared/                          # platform remote (components, fetch, stores, standalone, mocks…)
├─ catalog/                         # feature remote
├─ orders/                          # feature remote
├─ host/                            # pure host (exposes nothing)
│    each app: src/, config/rsbuild/ (ports, remote URLs, singletons, dev server), @mf-types/
│    (consumers), rsbuild.config.ts, vitest.config.ts, Biome, cspell, husky and .github/workflows/ci.yml
├─ platform/                        # cross-repo tooling
│  ├─ scripts/                      # runAll, checkSingletons, syncTypes, devAll, repos
│  ├─ preview/server.mjs            # single-origin Node preview, the only preview (ADR-014)
│  ├─ e2e/                          # Playwright specs (+ axe)
│  ├─ playwright.config.ts
│  └─ .github/workflows/e2e.yml
   (this file: platform/docs/README.md, the source of truth)
```

Paths written `apps/<app>/…` in the subsections below map to `<app>/…`; `packages/config-*` content now lives in each app's `config/` and root configs (ADR-013).

### 6.1 `apps/host`

```
apps/host/
├─ public/
│  ├─ index.html
│  └─ mockServiceWorker.js            # generated by `msw init public` (committed)
├─ scripts/generateManifest.mjs       # writes dist/manifest.json { name, version, buildDate }
├─ src/
│  ├─ index.ts                        # import("./bootstrap");
│  ├─ bootstrap.tsx                   # createRoot + <RootProvider/> + version check
│  ├─ app.tsx                         # <RouterProvider/> once the router is ready
│  ├─ configureApp.tsx                # FetchProvider (handlers) + MSW start + <App/>
│  ├─ versionCheck.ts                 # fetchVersions + syncVersionsAndCheckUpdate
│  ├─ versionCheck.test.ts
│  ├─ components/
│  │  ├─ _layout/{rootLayout.tsx,authenticatedRootLayout.tsx,sessionGate.tsx,index.ts}
│  │  ├─ appErrorBoundary/{appErrorBoundary.tsx,index.ts}
│  │  ├─ lateralMenuProvider/{lateralMenuProvider.tsx,index.ts}
│  │  └─ index.ts
│  ├─ configs/{envConfigs.ts,index.ts}
│  ├─ i18n/{i18n.pt.ts,i18n.en.ts,index.ts}
│  ├─ mocks/{browser.ts,index.ts}     # MSW worker = shared handlers + remote handlers
│  ├─ providers/{rootProvider.tsx,index.ts}
│  ├─ router/
│  │  ├─ remotes.tsx                  # remote registry + loaders + buildRemoteRoutes
│  │  ├─ remotes.test.tsx
│  │  ├─ useFederatedRouter.tsx
│  │  ├─ buildRoutesFromScreens.tsx
│  │  ├─ resolveLateralMenu.ts
│  │  ├─ resolveLateralMenu.test.ts
│  │  └─ index.ts
│  ├─ routes/{routes.ts,index.ts}     # host screens (select role, errors)
│  ├─ screens/
│  │  ├─ selectRole/{selectRoleScreen.tsx,selectRole.model.ts,blocks/,index.ts}
│  │  ├─ error/{criticalErrorScreen.tsx,remoteUnavailableScreen.tsx,notFoundScreen.tsx,index.ts}
│  │  ├─ loader/{loaderScreen.tsx,index.ts}
│  │  └─ index.ts
│  ├─ tests/{test.component.tsx,test.setup.ts,index.ts}
│  └─ types/federation.d.ts           # declare module "shared/*", "catalog/shared", "orders/shared"
├─ rsbuild.config.ts
├─ vitest.config.ts
├─ tsconfig.json
└─ package.json
```

### 6.2 `apps/shared`

```
apps/shared/
├─ src/
│  ├─ index.ts                        # import("./bootstrap");
│  ├─ bootstrap.tsx                   # renders an empty root (remote entry only)
│  ├─ components/                     # exposed as ./components
│  │  ├─ appBox/ appButton/ appText/ appInput/ appSelect/ appTable/ appTag/
│  │  ├─ appCard/ appEmptyState/ appSkeleton/ appPagination/ appLoader/
│  │  ├─ lateralMenu/{lateralMenu.block.tsx,lateralMenuItems.block.tsx,lateralMenu.types.ts,index.ts}
│  │  ├─ queryState/{queryState.tsx,index.ts}   # loading / error / empty switch for queries
│  │  └─ index.ts
│  ├─ constants/{api.constants.ts,feedback.constants.ts,index.ts}
│  ├─ drawers/{appDrawers.tsx,genericDrawer/,index.ts}
│  ├─ fetch/                          # exposed as ./fetch (§15)
│  │  ├─ fetch.types.ts
│  │  ├─ fetchError.ts
│  │  ├─ fetchRegistry.ts
│  │  ├─ executeRequest.ts
│  │  ├─ executeRequest.test.ts
│  │  ├─ fetchProvider.tsx
│  │  ├─ useFetchQuery.ts
│  │  ├─ useFetchQuery.test.ts
│  │  ├─ useFetchMutation.ts
│  │  ├─ useFetchMutation.test.ts
│  │  └─ index.ts
│  ├─ helpers/
│  │  ├─ fetchErrorHelper/{fetchErrorHelper.ts,fetchErrorHelper.test.ts,index.ts}
│  │  ├─ storeHelper/{storeHelper.ts,index.ts}
│  │  └─ index.ts
│  ├─ hooks/                          # exposed as ./hooks
│  │  ├─ useDrawer/ useLoader/ useModal/ useToast/ useTranslationShared/
│  │  └─ index.ts
│  ├─ i18n/{i18nInstance.ts,registerNamespace.ts,i18n.pt.ts,i18n.en.ts,index.ts}
│  ├─ icons/index.ts                  # re-exports of @tabler/icons-react used by the apps
│  ├─ mocks/{shared.handlers.ts,mockResponse.ts,index.ts}   # MSW helpers + session handlers
│  ├─ modals/{appModals.tsx,genericModal/,genericErrorModal/,index.ts}
│  ├─ navigation/
│  │  ├─ navigation.paths.ts          # ModuleBoundary, Paths, RemoteRegistry
│  │  ├─ navigation.helper.ts         # navigation middleware registry
│  │  ├─ useNavigation.hook.ts
│  │  ├─ useNavigation.hook.test.ts
│  │  └─ index.ts
│  ├─ store/                          # exposed as ./stores
│  │  ├─ session.store.ts remote.store.ts lateralMenu.store.ts
│  │  ├─ navigation.store.ts loader.store.ts modal.store.ts drawer.store.ts
│  │  └─ index.ts
│  ├─ theme/{theme.ts,index.ts}
│  ├─ types/{federation.types.ts,api.types.ts,index.ts}  # AppScreen, ScreensRecord, FederatedMenuBuilder, envelopes
│  └─ utils/{logger.ts,formatters.ts,index.ts}
├─ rsbuild.config.ts
├─ vitest.config.ts
├─ tsconfig.json
└─ package.json                       # name: "@acme/shared", "exports" for types (§9)
```

### 6.3 `apps/catalog` (and `apps/orders`, same anatomy)

```
apps/catalog/
├─ src/
│  ├─ index.ts                        # import("./bootstrap");
│  ├─ bootstrap.tsx                   # standalone mode: mounts catalog routes under its boundary
│  ├─ shared/                         # ← EXPOSED as "./shared" (name kept from the reference architecture)
│  │  ├─ index.ts                     # export { catalogMenuBuilders } / { catalogRoutes } / { catalogMockHandlers }
│  │  ├─ menu.ts
│  │  ├─ routes.ts
│  │  └─ mocks.ts
│  ├─ modules/
│  │  ├─ module.catalog.ts            # ScreensRecord: { productList: { path, Component: lazyScreen(...) }, ... }
│  │  └─ index.ts
│  ├─ apiClient/{contracts.ts,index.ts}   # request/response DTO types of this remote's endpoints
│  ├─ blocks/                         # blocks reused by 2+ screens of this remote
│  ├─ components/                     # components reused by 2+ screens of this remote
│  ├─ constants/index.ts
│  ├─ hooks/                          # one folder per endpoint (§15.5) + local hooks
│  │  ├─ useRetrieveProducts/{useRetrieveProducts.ts,useRetrieveProducts.test.ts,index.ts}
│  │  ├─ useRetrieveProduct/ useCreateProduct/ useUpdateProduct/ useDeleteProduct/
│  │  ├─ useTranslationCatalog/
│  │  └─ index.ts
│  ├─ i18n/{i18n.pt.ts,i18n.en.ts,index.ts}
│  ├─ mocks/{catalog.handlers.ts,catalog.fixtures.ts,catalog.db.ts,index.ts}
│  ├─ screens/
│  │  ├─ productList/
│  │  │  ├─ productListScreen.tsx
│  │  │  ├─ productList.helper.ts       # useProductListHelper()
│  │  │  ├─ productList.mapper.ts
│  │  │  ├─ productList.mapper.test.ts
│  │  │  ├─ productList.types.ts
│  │  │  ├─ blocks/{productFilters.block.tsx,productTable.block.tsx,index.ts}
│  │  │  ├─ models/productFilters.model.ts
│  │  │  └─ index.ts
│  │  ├─ productDetail/ productCreate/ productEdit/
│  │  └─ index.ts
│  ├─ store/{productList.store.ts,index.ts}
│  ├─ tests/{test.component.tsx,test.setup.ts,index.ts}
│  ├─ types/federation.d.ts
│  └─ utils/{paths.ts,index.ts}         # Paths (relative segments), toCatalogPath, relatedPaths*
├─ rsbuild.config.ts
├─ vitest.config.ts
├─ tsconfig.json
└─ package.json                         # name: "@acme/catalog", "exports": { "./shared": ... } for types
```

### 6.4 Path aliases (every app)

```jsonc
// apps/<app>/tsconfig.json → compilerOptions.paths
{
	"@apiClient": ["./src/apiClient"],
	"@blocks": ["./src/blocks"],
	"@components": ["./src/components"],
	"@configs": ["./src/configs"],
	"@constants": ["./src/constants"],
	"@helpers": ["./src/helpers"],
	"@hooks": ["./src/hooks"],
	"@i18n": ["./src/i18n"],
	"@mocks": ["./src/mocks"],
	"@modules": ["./src/modules"],
	"@providers": ["./src/providers"],
	"@router": ["./src/router"],
	"@routes": ["./src/routes"],
	"@screens": ["./src/screens"],
	"@screens/*": ["./src/screens/*"],
	"@store": ["./src/store"],
	"@tests": ["./src/tests"],
	"@types": ["./src/types"],
	"@utils": ["./src/utils"]
}
```

Only the aliases whose folder exists in that app are declared. Federated imports (`shared/...`, `catalog/shared`, `orders/shared`) are **not** aliases: they are resolved by Module Federation at runtime and typed by [§9](#9-cross-app-typescript-types).

---

## 7. Coding conventions (mandatory)

These conventions are **not suggestions**. Biome enforces some of them; review enforces the rest.

### 7.1 Function style: when to use `function` and when to use an arrow `const`

| What | Style | Example |
|---|---|---|
| React component (screen, block, wrapper, provider, layout) | **`export function`** declaration, named export | `export function ProductListScreen() { … }` |
| Query hook (fetch, read) | **`export const` arrow** | `export const useRetrieveProducts = (data?: …) => { … }` |
| Mutation hook (fetch, write) | **`export function`** declaration | `export function useUpdateProduct() { … }` |
| Any other hook (screen helper, model, store selector, UI hook) | **`export const` arrow** | `export const useProductListHelper = () => { … }` |
| Mapper, formatter, util, helper, guard | **`export const` arrow** | `export const toProductRow = (dto: ProductDto): ProductRow => ({ … })` |
| Internal (non-exported) helper inside a file | **`const` arrow** | `const formatPrice = (value?: number \| null) => …` |
| Class | Only for errors (`FetchError extends Error`) | no classes for models or services |

Additional rules:

- **Named exports only.** No `export default`, except where a tool requires it (none in this project). `React.lazy` consumes named exports with `.then((module) => ({ default: module.X }))`.
- **No `React.FC` / `FC`.** Type the props parameter instead.
- **Props:** `export type <Component>Props = { … }` (or `PropsWithChildren<{ … }>`) above the component, destructured in the signature, defaults in the destructuring.
- **`type`, not `interface`**, for object shapes. `interface` only when declaration merging is required (module augmentation).
- **Enumerations:** `as const` objects plus a derived union type. **No TS `enum`.**

  ```ts
  export const PRODUCT_STATUS = {
  	active: "active",
  	archived: "archived",
  } as const;

  export type ProductStatus = (typeof PRODUCT_STATUS)[keyof typeof PRODUCT_STATUS];
  ```

- **Constants:** `SCREAMING_SNAKE_CASE` for module-level constants (`RETRIEVE_PRODUCTS_QUERY_KEY`, `DEFAULT_PAGE_SIZE`). No magic strings or numbers except styling values.
- **JSDoc:** a one-line `/** … */` on exported functions, hooks and types whose name does not say everything. Comments explain *why*, never *what*.
- **`import type`** for type-only imports (Biome `useImportType`).
- **`undefined` and `null`** handled explicitly. No non-null `!`. Optional chaining plus explicit fallbacks.

### 7.2 Canonical examples

**Component**

```tsx
import { AppBox, AppText } from "shared/components";
import type { PropsWithChildren } from "react";

export type SectionCardProps = PropsWithChildren<{
	subtitle?: string;
	title: string;
}>;

/** Card with a title and optional subtitle used to group a screen section. */
export function SectionCard({ children, subtitle, title }: SectionCardProps) {
	return (
		<AppBox p="lg" radius="md" withBorder>
			<AppText fw={600} size="lg">
				{title}
			</AppText>
			{subtitle && <AppText c="dimmed">{subtitle}</AppText>}
			{children}
		</AppBox>
	);
}
```

**Mapper**

```ts
import { EMPTY_VALUE_PLACEHOLDER } from "shared/constants";
import { formatCurrency } from "shared/utils";
import type { ProductDto } from "@apiClient";
import type { ProductRow } from "./productList.types";

const formatStock = (stock?: number | null) =>
	stock === null || stock === undefined ? EMPTY_VALUE_PLACEHOLDER : String(stock);

/** Maps a product from the service into a table row, already formatted for display. */
export const toProductRow = (product: ProductDto): ProductRow => ({
	id: product.id,
	name: product.name ?? EMPTY_VALUE_PLACEHOLDER,
	price: formatCurrency(product.price),
	stock: formatStock(product.stock),
});
```

### 7.3 File and folder naming

- **camelCase** for files and folders (`productList/`, `productListScreen.tsx`). React components are PascalCase **inside** the file.
- **Suffixes** (they say what a file contains):

| Suffix | Contains | Exported style |
|---|---|---|
| `xScreen.tsx` | A route-level screen: composition only, no data logic | `export function XScreen()` |
| `x.block.tsx` | A section of a screen (one component) | `export function XBlock()` |
| `x.helper.ts` | The screen's orchestration hook `useXHelper` (queries, mutations, store, handlers) | `export const useXHelper = () =>` |
| `x.mapper.ts` | Pure functions DTO → UI model | `export const toX = () =>` |
| `x.types.ts` | Types and `as const` id objects of that scope | `export type`, `export const X_IDS` |
| `x.model.ts` | Form hook (React Hook Form + zod): schema, defaults, `useXModel` | `export const useXModel = () =>` |
| `x.utils.ts` | Pure helpers of that scope | arrow `const` |
| `x.constants.ts` | Constants of that scope | `SCREAMING_SNAKE_CASE` |
| `x.store.ts` | A Zustand store | `export const useXStore` |
| `x.handlers.ts` | MSW handlers | `export const xHandlers` |
| `x.fixtures.ts` | Mock data | `export const X_FIXTURES` |
| `x.test.ts(x)` | Vitest tests, **next to** the file under test | — |
| `useX.ts` | A hook in its own file | see §7.1 |

- **One React component per file.** Supporting components go to their own files (in `blocks/`).
- **Every folder has an `index.ts` barrel** made of `export * from "./file";` lines, sorted. Consumers import from the folder (`@hooks`, `./blocks`), never from deep files.
- **Hooks that call an endpoint live in their own folder:** `src/hooks/useRetrieveProducts/{useRetrieveProducts.ts, useRetrieveProducts.test.ts, index.ts}`.
- **Scope rule:** used by one screen → stays in the screen folder; used by 2+ screens of one remote → `src/blocks` / `src/components` of that remote; used by 2+ apps → `shared`.
- **Dependency direction:** screens → remote `blocks`/`components`/`hooks` → `shared`. Never the other way round. `shared` never imports from an app.
- **Max 150 lines per file.** Split by responsibility (extract a block, a mapper or a hook).

### 7.4 Screen anatomy (feature remotes)

```
screens/productList/
├─ productListScreen.tsx      # composition: layout + blocks; reads only from the helper
├─ productList.helper.ts      # useProductListHelper(): queries, store, handlers, derived data
├─ productList.mapper.ts      # DTO → rows
├─ productList.mapper.test.ts
├─ productList.types.ts       # ProductRow, PRODUCT_LIST_COLUMN_IDS
├─ blocks/
│  ├─ productFilters.block.tsx
│  ├─ productTable.block.tsx
│  └─ index.ts
├─ models/
│  └─ productFilters.model.ts # useProductFiltersModel()
└─ index.ts                   # export * from "./productListScreen"; export * from "./productList.types";
```

```tsx
// productListScreen.tsx
import { AppPageLayout, QueryState } from "shared/components";
import { useTranslationCatalog } from "@hooks";
import { ProductFiltersBlock, ProductTableBlock } from "./blocks";
import { useProductListHelper } from "./productList.helper";

const resources = {
	title: "screens.productList.title",
	empty: "screens.productList.empty",
} as const;

export function ProductListScreen() {
	const { t } = useTranslationCatalog();
	const { filtersModel, onSubmitFilters, productsQuery, rows, onOpenProduct } =
		useProductListHelper();

	return (
		<AppPageLayout title={t(resources.title)}>
			<ProductFiltersBlock model={filtersModel} onSubmit={onSubmitFilters} />
			<QueryState emptyTitle={t(resources.empty)} isEmpty={rows.length === 0} query={productsQuery}>
				<ProductTableBlock onOpenProduct={onOpenProduct} rows={rows} />
			</QueryState>
		</AppPageLayout>
	);
}
```

> The `resources` object holding i18n keys at the top of a screen follows the reference architecture: keys are named once, never repeated inline.

### 7.5 Imports

- Biome `organizeImports` decides the order. Do not hand-sort.
- Federated (`shared/...`), then packages, then aliases (`@hooks`), then relative imports. Biome groups them.
- Never import another remote's source. Never `import ... from "@acme/catalog"` in runtime code: those workspace packages exist **only for types** (§9).

---

## 8. Module Federation setup

### 8.1 Shared helpers (`packages/config-rsbuild`)

```ts
// packages/config-rsbuild/src/ports.ts
export const PORTS = {
	host: 3000,
	catalog: 3001,
	shared: 3002,
	orders: 3003,
} as const;

export type AppName = keyof typeof PORTS;
```

```ts
// packages/config-rsbuild/src/remoteUrl.ts
import { type AppName, PORTS } from "./ports";

const PROD_BASE_PATH = "/mfe";

/**
 * Base URL of a remote: env override first, then localhost:<port> in development,
 * then the single-origin production path (/mfe/<name>/).
 */
export const getRemoteBaseUrl = (name: AppName, isDev: boolean): string => {
	const override = process.env[`PUBLIC_${name.toUpperCase()}_REMOTE_URL`];
	if (override) return override.endsWith("/") ? override : `${override}/`;
	return isDev ? `http://localhost:${PORTS[name]}/` : `${PROD_BASE_PATH}/${name}/`;
};

export const getRemoteEntry = (name: AppName, isDev: boolean) =>
	`${name}@${getRemoteBaseUrl(name, isDev)}mf-manifest.json`;
```

```ts
// packages/config-rsbuild/src/sharedDependencies.ts
import rootPackage from "../../../package.json" with { type: "json" };

const SINGLETON_PACKAGES = [
	"react",
	"react-dom",
	"react-router",
	"zustand",
	"@tanstack/react-query",
	"i18next",
	"react-i18next",
	"@mantine/core",
	"@mantine/hooks",
	"@mantine/notifications",
	"msw",
] as const;

type SingletonPackage = (typeof SINGLETON_PACKAGES)[number];

const getVersion = (name: SingletonPackage) => {
	const version = rootPackage.dependencies[name];
	if (!version) throw new Error(`Singleton "${name}" missing from root package.json dependencies`);
	return version;
};

/** Every app shares these as singletons, at the version pinned in the root package.json. */
export const sharedDependencies = Object.fromEntries(
	SINGLETON_PACKAGES.map((name) => [
		name,
		{ singleton: true, requiredVersion: getVersion(name), strictVersion: false },
	]),
);
```

> **Why the root `package.json`?** Shared library versions are declared **once** at the monorepo root (`dependencies`), and every app inherits them. That makes version drift between apps impossible: there is no per-app copy of "the shared versions".

### 8.2 `host`

```ts
// apps/host/rsbuild.config.ts
import { getRemoteEntry, PORTS, sharedDependencies } from "@acme/config-rsbuild";
import { pluginModuleFederation } from "@module-federation/rsbuild-plugin";
import { defineConfig } from "@rsbuild/core";
import { pluginReact } from "@rsbuild/plugin-react";

const isDev = process.env.NODE_ENV === "development";

export default defineConfig({
	plugins: [
		pluginReact(),
		pluginModuleFederation({
			name: "host",
			remotes: {
				shared: getRemoteEntry("shared", isDev),
				catalog: getRemoteEntry("catalog", isDev),
				orders: getRemoteEntry("orders", isDev),
			},
			shared: sharedDependencies,
			dts: false, // types come from workspace packages (§9)
		}),
	],
	server: { port: PORTS.host, historyApiFallback: true },
	html: { template: "./public/index.html" },
	source: { entry: { index: "./src/index.ts" } },
});
```

### 8.3 `shared`

```ts
// apps/shared/rsbuild.config.ts (plugin section)
pluginModuleFederation({
	name: "shared",
	exposes: {
		"./components": "./src/components/index.ts",
		"./constants": "./src/constants/index.ts",
		"./drawers": "./src/drawers/index.ts",
		"./fetch": "./src/fetch/index.ts",
		"./helpers": "./src/helpers/index.ts",
		"./hooks": "./src/hooks/index.ts",
		"./i18n": "./src/i18n/index.ts",
		"./icons": "./src/icons/index.ts",
		"./mocks": "./src/mocks/index.ts",
		"./modals": "./src/modals/index.ts",
		"./navigation": "./src/navigation/index.ts",
		"./stores": "./src/store/index.ts",
		"./theme": "./src/theme/index.ts",
		"./types": "./src/types/index.ts",
		"./utils": "./src/utils/index.ts",
	},
	shared: sharedDependencies,
	dts: false,
}),
```

Server (both remotes and `shared`):

```ts
server: {
	port: PORTS.shared,
	headers: { "Access-Control-Allow-Origin": `http://localhost:${PORTS.host}` }, // never "*"
},
dev: { assetPrefix: true },  // chunks resolve against the remote's own origin in dev
output: { assetPrefix: "auto" }, // verified with Rsbuild 2: build:all and e2e:pages pass on "auto"
```

### 8.4 `catalog` / `orders`

```ts
pluginModuleFederation({
	name: "catalog",
	exposes: { "./shared": "./src/shared/index.ts" },
	remotes: { shared: getRemoteEntry("shared", isDev) },
	shared: sharedDependencies,
	dts: false,
}),
```

### 8.5 Async bootstrap (every app)

```ts
// src/index.ts
import("./bootstrap");

export {};
```

`shared/src/bootstrap.tsx` renders nothing meaningful (it only exists so the app can be served on its own); `catalog`/`orders` bootstraps implement **standalone mode** (§12.6).

---

## 9. Cross-app TypeScript types

Federated specifiers (`shared/fetch`, `catalog/shared`) do not exist on disk, so TypeScript needs declarations.

**Approach (monorepo):** every app is also a workspace package with an `exports` map pointing at its **source**, used **only by `.d.ts` files**.

```jsonc
// apps/shared/package.json (excerpt)
{
	"name": "@acme/shared",
	"private": true,
	"exports": {
		"./components": "./src/components/index.ts",
		"./fetch": "./src/fetch/index.ts",
		"./stores": "./src/store/index.ts"
		// ...one entry per exposed module, same keys as federation "exposes"
	}
}
```

```ts
// apps/catalog/src/types/federation.d.ts
declare module "shared/components" {
	export * from "@acme/shared/components";
}
declare module "shared/fetch" {
	export * from "@acme/shared/fetch";
}
declare module "shared/stores" {
	export * from "@acme/shared/stores";
}
// ...one block per exposed module used by this app
```

```ts
// apps/host/src/types/federation.d.ts (excerpt)
declare module "catalog/shared" {
	export * from "@acme/catalog/shared";
}
declare module "orders/shared" {
	export * from "@acme/orders/shared";
}
```

- `@acme/shared`, `@acme/catalog` and `@acme/orders` are `devDependencies` (`"workspace:*"`) of their consumers.
- Because they appear **only** in `.d.ts` files, the bundler never bundles their source; at runtime the import goes through Module Federation.
- **Vitest** has no Module Federation, so `vitest.config.ts` aliases federated specifiers to source: `{ find: /^shared\/(.*)$/, replacement: path.resolve(__dirname, "../shared/src/$1") }`. Tests that need isolation still `vi.mock("shared/fetch", ...)`.
- A guard test (`federation.contract.test.ts` in `shared`) asserts that every key in the federation `exposes` has a matching `package.json` `exports` entry, so the two lists cannot drift.

> In a polyrepo, replace this with Module Federation's `dts` option (types zipped by each remote and downloaded by consumers). ADR-006 explains the choice.

---

## 10. The host app (`host`)

### 10.1 Boot sequence

```
index.ts
 └─ import("./bootstrap")
     ├─ createRoot(#root).render(<StrictMode><RootProvider/></StrictMode>)
     │   RootProvider:
     │    ├─ AppErrorBoundary type="root"     (static fallback, no providers needed)
     │    ├─ MantineProvider(theme from shared/theme) + Notifications
     │    ├─ I18nextProvider(instance from shared/i18n)
     │    └─ AppErrorBoundary type="app" → ConfigureApp
     │        ├─ starts MSW when PUBLIC_API_MOCKS=true (awaits worker.start)
     │        ├─ FetchProvider (namespace "acmeApi", handlers: prepare/error/loader)
     │        └─ App → useFederatedRouter() → <RouterProvider/>  (LoaderScreen until ready)
     └─ startVersionCheck()  (§21)
```

### 10.2 Remote registry and loaders

```tsx
// apps/host/src/router/remotes.tsx
import { ModuleBoundary } from "shared/navigation";
import type { AppScreen, FederatedMenuBuilder, ScreensRecord } from "shared/types";
import type { RequestHandler } from "msw";

export type RemoteModule = {
	handlers: RequestHandler[];
	menu: FederatedMenuBuilder[];
	routes: ScreensRecord;
};

const loadCatalogModule = async (): Promise<RemoteModule> => {
	const module = await import("catalog/shared");
	return {
		handlers: module.catalogMockHandlers,
		menu: module.catalogMenuBuilders,
		routes: module.catalogRoutes,
	};
};

const loadOrdersModule = async (): Promise<RemoteModule> => {
	const module = await import("orders/shared");
	return {
		handlers: module.ordersMockHandlers,
		menu: module.ordersMenuBuilders,
		routes: module.ordersRoutes,
	};
};

/**
 * Remotes known by the host. Each remote exposes RELATIVE routes only;
 * the host applies the boundary to compose absolute paths.
 */
export const remotes = {
	catalog: { boundary: ModuleBoundary.catalog, load: loadCatalogModule },
	orders: { boundary: ModuleBoundary.orders, load: loadOrdersModule },
} as const;

export type RemoteName = keyof typeof remotes;

/** Order matters for route registration and menu composition. */
export const REMOTE_DEFINITIONS: readonly RemoteName[] = ["catalog", "orders"];

const REMOTE_LOAD_TIMEOUT_MS = 10_000;

/** Rejects when the remote does not answer in time, so one slow remote never blocks the app. */
export const withTimeout = <T,>(promise: Promise<T>, ms = REMOTE_LOAD_TIMEOUT_MS) =>
	Promise.race([
		promise,
		new Promise<never>((_, reject) => {
			setTimeout(() => reject(new Error(`Remote timed out after ${ms}ms`)), ms);
		}),
	]);

/** Joins a boundary with a relative segment ("" = remote home). */
export const joinPaths = (base: string, sub: string) => {
	const left = base.endsWith("/") ? base.slice(0, -1) : base;
	const right = sub.startsWith("/") ? sub.slice(1) : sub;
	return right ? `${left}/${right}` : left;
};

export const buildRemoteRoutes = (screens: Record<string, AppScreen>, boundary: string) =>
	Object.values(screens).map(({ path, Component }) => ({
		path: joinPaths(boundary, path),
		Component,
	}));
```

### 10.3 `useFederatedRouter`

```tsx
// apps/host/src/router/useFederatedRouter.tsx (shape)
export const useFederatedRouter = () => {
	const [router, setRouter] = useState<ReturnType<typeof createBrowserRouter> | null>(null);
	const setMenuBuilders = useLateralMenuStore((store) => store.setMenuBuilders);
	const setRemoteLoaded = useRemoteStore((store) => store.setLoaded);

	useEffect(() => {
		const init = async () => {
			// Remotes load IN PARALLEL; a failing remote does not block the others.
			const results = await Promise.allSettled(
				REMOTE_DEFINITIONS.map((name) => withTimeout(remotes[name].load())),
			);

			const loaded = REMOTE_DEFINITIONS.flatMap((name, index) => {
				const result = results[index];
				const isLoaded = result?.status === "fulfilled";
				setRemoteLoaded(name, isLoaded);
				return isLoaded ? [{ name, module: result.value }] : [];
			});

			await registerMockHandlers(loaded.flatMap(({ module }) => module.handlers));
			setMenuBuilders(loaded.flatMap(({ module }) => module.menu));

			const remoteRoutes = REMOTE_DEFINITIONS.flatMap((name) => {
				const entry = loaded.find((item) => item.name === name);
				const { boundary } = remotes[name];
				return entry
					? buildRemoteRoutes(entry.module.routes, boundary)
					: [{ path: `${boundary}/*`, element: <RemoteUnavailableScreen remote={name} /> }];
			});

			setRouter(
				createBrowserRouter([
					{
						element: (
							<SessionGate>
								<RootLayout />
							</SessionGate>
						),
						errorElement: <CriticalErrorScreen />,
						children: [
							...buildRoutesFromScreens(hostScreens),
							...remoteRoutes.map(wrapProtectedRoute),
							{ path: "/", element: <Navigate replace to={Paths.catalog} /> },
							{ path: "*", element: <NotFoundScreen /> },
						],
					},
				]),
			);
		};

		init();
	}, [setMenuBuilders, setRemoteLoaded]);

	return router;
};
```

`wrapProtectedRoute` wraps each remote route in `AuthenticatedRootLayout` + `Suspense(LoaderScreen)` + a route-level `errorElement` (`RemoteErrorScreen`), mirroring `buildRoutesFromScreens`.

### 10.4 Layout

- `SessionGate`: no role selected and not on `/select-role` → `<Navigate to="/select-role" replace />`.
- `AuthenticatedRootLayout`: guards protected routes. It shows the loader while the session initialises and the generic error with "try again" when it is invalid.
- `RootLayout`: renders `GlobalLoader`, `AppModals`, `AppDrawers` and `LateralMenuProvider` (hidden on `/select-role`), plus `<Outlet key={location.key} />`. It scrolls to top on `pathname` change and resolves the lateral menu on every `pathname`, role or language change (§13).

---

## 11. The shared remote (`shared`)

### 11.1 Exposed modules

| Module | Main exports |
|---|---|
| `shared/components` | `AppBox`, `AppButton`, `AppText`, `AppTitle`, `AppStack`, `AppGroup`, `AppSimpleGrid`, `AppInput`, `AppNumberInput`, `AppSelect`, `AppDateInput`, `AppTable`, `AppTag`, `AppCard`, `AppEmptyState`, `AppSkeleton`, `AppPagination`, `AppPageLayout`, `AppLoader`, `GlobalLoader`, `LateralMenu`, `QueryState` |
| `shared/fetch` | `FetchProvider`, `useFetchQuery`, `useFetchMutation`, `FetchError`, `executeRequest`, `toRpcPath`, fetch types |
| `shared/stores` | `useSessionStore`, `useRemoteStore`, `useLateralMenuStore`, `useNavigationStore`, `useLoaderStore`, `useModalStore`, `useDrawerStore`, `ROLES` |
| `shared/navigation` | `ModuleBoundary`, `Paths`, `RemoteRegistry`, `useNavigation`, `resolvePath`, `shouldBreakNavigation`, `NavigationHelper` |
| `shared/hooks` | `useLoader`, `useModal`, `useDrawer`, `useToast`, `useTranslationShared`, `useRetrieveApplicationData` |
| `shared/modals` | `AppModals` (host), `GenericModal`, `GenericErrorModal`, `ConfirmModal` |
| `shared/drawers` | `AppDrawers` (host), `GenericDrawer` (header/content/footer) |
| `shared/i18n` | `i18nInstance`, `registerNamespace`, `SUPPORTED_LANGUAGES`, `AppLanguage` |
| `shared/helpers` | `StoreHelper`, `getErrorToastContent`, `getErrorDetails`, `shouldShowErrorToast` |
| `shared/constants` | `API_NAMESPACE`, `EMPTY_VALUE_PLACEHOLDER`, `DEFAULT_PAGE_SIZE`, `FEEDBACK_STATUS` |
| `shared/types` | `AppScreen`, `ScreensRecord`, `FederatedMenuBuilder`, `MenuBuilderContext`, `RequestMessage<T>`, `ResponseMessage<T>`, `Pagination` |
| `shared/utils` | `Logger`, `formatCurrency`, `formatDate`, `formatNumber` |
| `shared/mocks` | `sharedHandlers`, `rpcHandler`, `mockResponse`, `mockError`, `mockValidationError`, `MOCK_DELAY_MS`, `MOCK_ERROR_PARAM`, `SHARED_OPERATIONS` |
| `shared/theme` | `appTheme` (Mantine theme), `AppThemeProvider` (Mantine root + design-system CSS) |
| `shared/icons` | Curated `@tabler/icons-react` re-exports |

### 11.2 Federation contracts (`shared/src/types/federation.types.ts`)

```ts
import type { ComponentType, LazyExoticComponent } from "react";
import type { AppLanguage } from "../i18n";
import type { Role } from "../store";

/** A route a remote declares: a RELATIVE path segment and its (lazy) screen component. */
export type AppScreen = {
	Component: ComponentType | LazyExoticComponent<ComponentType>;
	path: string;
};

export type ScreensRecord = Record<string, AppScreen>;

export type MenuBuilderContext = {
	language: AppLanguage;
	pathname: string;
	role: Role | null;
};

export type LateralMenuSubItem = {
	/** Absolute paths that keep this entry highlighted (e.g. detail/edit screens). */
	relatedPaths: string[];
	text: string;
	url: string;
};

export type LateralMenuItem = {
	icon: ComponentType<{ size?: number }>;
	/** Globally unique across remotes; the host validates it. */
	identifier: string;
	subMenu?: { blocks: LateralMenuSubItem[] };
	text: string;
	url?: string;
};

export type LateralMenuConfig = {
	isMenuStatic: boolean;
	items: { block?: string; items: LateralMenuItem[] }[];
};

export type FederatedMenuBuilder = {
	build: (context: MenuBuilderContext) => LateralMenuConfig;
	id: string;
	match: (context: MenuBuilderContext) => boolean;
};
```

### 11.3 Navigation paths (`shared/src/navigation/navigation.paths.ts`)

```ts
export const ModuleBoundary = {
	catalog: "/catalog",
	orders: "/orders",
} as const;

export type ModuleBoundaryValue = (typeof ModuleBoundary)[keyof typeof ModuleBoundary];

/** Absolute paths owned by the host, plus the remote boundaries. */
export const Paths = {
	notFound: "/not-found",
	screenError: "/screen-error",
	selectRole: "/select-role",
	catalog: ModuleBoundary.catalog,
	orders: ModuleBoundary.orders,
} as const;

/** Single source of truth: which remote owns each URL prefix. */
export const RemoteRegistry = {
	[ModuleBoundary.catalog]: { name: "catalog" },
	[ModuleBoundary.orders]: { name: "orders" },
} as const;

export type RemoteBoundary = keyof typeof RemoteRegistry;
export type RemoteName = (typeof RemoteRegistry)[RemoteBoundary]["name"];
```

`useRemoteStore`'s initial state is **derived** from `RemoteRegistry` (`Object.values(RemoteRegistry)` → `{ catalog: false, orders: false }`), never hand-written, so adding a remote is a one-line change here plus a loader in the host.

### 11.4 Stores pattern (`StoreHelper.createStore`)

```ts
// apps/shared/src/helpers/storeHelper/storeHelper.ts
import { create, type StateCreator } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";

type StoreOptions = { name: string };

/** Creates a Zustand store with immer and Redux DevTools (dev only), named "<App> | <Store>". */
export const createStore = <T extends object>(
	initializer: StateCreator<T, [["zustand/devtools", never], ["zustand/immer", never]]>,
	{ name }: StoreOptions,
) => create<T>()(devtools(immer(initializer), { enabled: import.meta.env.DEV, name }));

export const StoreHelper = { createStore };
```

```ts
// apps/shared/src/store/remote.store.ts
import { StoreHelper } from "../helpers";
import { type RemoteName, RemoteRegistry } from "../navigation";

export type RemoteState = { loaded: Record<RemoteName, boolean> };

type RemoteStore = RemoteState & {
	/** Tracks which remotes loaded, so navigation can block unloaded ones. */
	setLoaded: (name: RemoteName, value: boolean) => void;
};

const IDENTIFIER = "remote-store";

export const initialRemoteState: RemoteState = {
	loaded: Object.fromEntries(
		Object.values(RemoteRegistry).map(({ name }) => [name, false]),
	) as Record<RemoteName, boolean>,
};

export const useRemoteStore = StoreHelper.createStore<RemoteStore>(
	(set) => ({
		...initialRemoteState,
		setLoaded: (name, value) =>
			set(
				(state) => {
					state.loaded[name] = value;
				},
				false,
				`${IDENTIFIER}/setLoaded`,
			),
	}),
	{ name: "Shared | Remote" },
);
```

Action names follow `<identifier>/<action>` so they read well in Redux DevTools.

### 11.5 UI wrappers

- Wrappers are **thin**: they fix conventions (`onClick` naming, default sizes, `data-testid`, accessibility props), never re-implement Mantine.
- Remotes **never** import `@mantine/*` directly; they import `shared/components`. This keeps the design system swappable. The only exception is the Mantine `Notifications` mount in the host's `RootProvider`.

---

## 12. Feature remotes and hybrid routes (`catalog`, `orders`)

### 12.1 What a feature remote exposes

```ts
// apps/catalog/src/shared/index.ts
export { catalogMenuBuilders } from "./menu";
export { catalogMockHandlers } from "./mocks";
export { catalogRoutes } from "./routes";
```

```ts
// apps/catalog/src/shared/routes.ts
import type { ScreensRecord } from "shared/types";
import { catalogModule } from "@modules";

export const catalogRoutes: ScreensRecord = { ...catalogModule };
```

### 12.2 Hybrid routes explained

"Hybrid" means a remote works with **two kinds of path at once**:

| Kind | Format | Who uses it | Why |
|---|---|---|---|
| **Relative route segments** | `Paths.productDetail = "product-detail"`; `Paths.home = ""` (the remote home, mounted at the boundary) | The remote's route declarations (`module.catalog.ts`) and in-remote navigation (`navigate(Paths.productEdit)`) | The remote does not know **where** it is mounted. The host decides the boundary (`/catalog`). |
| **Absolute paths** | `toCatalogPath(Paths.productDetail)` → `"/catalog/product-detail"` | Lateral menu `url` and `relatedPaths`; links **into** this remote from elsewhere | The menu is rendered by the host, and `pathname` is already absolute there. |

The same remote therefore runs unchanged:

- in **development**, with multiple ports and the host on `:3000`;
- in **production**, on a single origin with the remote's assets under `/mfe/catalog/`;
- in **standalone mode**, mounted under the same `/catalog` boundary by its own bootstrap (§12.6).

F5 and deep links always work, because the host registers absolute routes (`/catalog/product-detail`) at boot.

### 12.3 `utils/paths.ts`

```ts
// apps/catalog/src/utils/paths.ts
import { ModuleBoundary } from "shared/navigation";

/**
 * Route segments used INSIDE the catalog remote. They must NOT start with "/".
 * Empty string = the remote home, mounted at the boundary.
 */
export const Paths = {
	home: "",
	productCreate: "product-create",
	productDetail: "product-detail",
	productEdit: "product-edit",
} as const;

export type CatalogPath = (typeof Paths)[keyof typeof Paths];

/**
 * Prefixes a remote-local segment with the catalog boundary.
 * Used by the menu and by links into the catalog from other apps.
 */
export const toCatalogPath = (path: CatalogPath) =>
	path ? `${ModuleBoundary.catalog}/${path}` : ModuleBoundary.catalog;

/** Screens that keep "Products" highlighted in the lateral menu. */
export const RELATED_PATHS_PRODUCTS: readonly CatalogPath[] = [
	Paths.home,
	Paths.productCreate,
	Paths.productDetail,
	Paths.productEdit,
];
```

Query parameters carry identifiers (`/catalog/product-detail?productId=42`), so routes stay flat and every route is a plain segment. This follows the reference architecture, where detail, edit and validate screens are sibling segments that read their id from the URL or the store.

### 12.4 `modules/module.catalog.ts`

```ts
// apps/catalog/src/modules/module.catalog.ts
import type { AppScreen } from "shared/types";
import { lazy } from "react";
import { Paths } from "../utils";

type CatalogModule = {
	home: AppScreen;
	productCreate: AppScreen;
	productDetail: AppScreen;
	productEdit: AppScreen;
};

type ScreenKey = keyof typeof import("@screens");

/** Lazy-loads a named export of the screens barrel as a route component. */
const lazyScreen = <T extends ScreenKey>(screenName: T) =>
	lazy(() =>
		import("@screens").then((module) => ({
			default: module[screenName],
		})),
	);

export const catalogModule: CatalogModule = {
	home: { path: Paths.home, Component: lazyScreen("ProductListScreen") },
	productCreate: { path: Paths.productCreate, Component: lazyScreen("ProductCreateScreen") },
	productDetail: { path: Paths.productDetail, Component: lazyScreen("ProductDetailScreen") },
	productEdit: { path: Paths.productEdit, Component: lazyScreen("ProductEditScreen") },
};
```

> `lazyScreen` must only receive keys whose export is a component. A contract test (§24.3) renders every route of the module to prove it.

### 12.5 Route tables

**`catalog` (boundary `/catalog`)**

| Key | Segment | Absolute URL | Screen | `minRole` |
|---|---|---|---|---|
| `home` | `""` | `/catalog` | `ProductListScreen` | viewer+ |
| `productDetail` | `product-detail` | `/catalog/product-detail?productId=:id` | `ProductDetailScreen` | viewer+ |
| `productCreate` | `product-create` | `/catalog/product-create` | `ProductCreateScreen` | operator+ |
| `productEdit` | `product-edit` | `/catalog/product-edit?productId=:id` | `ProductEditScreen` | operator+ |

**`orders` (boundary `/orders`)**

| Key | Segment | Absolute URL | Screen | `minRole` |
|---|---|---|---|---|
| `home` | `""` | `/orders` | `OrderListScreen` | viewer+ |
| `orderDetail` | `order-detail` | `/orders/order-detail?orderId=:id` | `OrderDetailScreen` | viewer+ |
| `orderCreate` | `order-create` | `/orders/order-create?productId=:id` | `OrderCreateScreen` | operator+ |

**`host`**

| URL | Screen |
|---|---|
| `/` | redirects to `/catalog` |
| `/select-role` | `SelectRoleScreen` |
| `/screen-error` | `CriticalErrorScreen` |
| `/not-found` and `*` | `NotFoundScreen` |
| `/<boundary>/<unknown segment>` (remote loaded) | `NotFoundScreen` (host's global `*` route) |
| `/<boundary>/*` when that remote failed | `RemoteUnavailableScreen` |

Access rules (§29, ADR-015, ADR-016):

1. **Unknown route.** Any URL that neither the host nor a loaded remote registers, including unknown segments under `/catalog/*` and `/orders/*`, renders `NotFoundScreen` (404) with a "Back to home" action to `/`. Remotes register no catch-all of their own, so these fall through to the host's global `*` route; a failed remote keeps `/<boundary>/*` → `RemoteUnavailableScreen`.
2. **Route above the role.** Every `AppScreen` declares `minRole` (column above). The host's protected-route wrapper (`AuthenticatedRootLayout`) redirects a lower role with `<Navigate replace to="/" />` (→ `/catalog`) before the screen or its data hooks mount, and re-checks on every role switch. Actions the role cannot perform stay hidden, not just disabled.
3. **Missing or not-owned resource.** A missing or invalid id, an unknown id or another employee's order renders the shared `NotFoundState` (404) through `ResourceGuard`; the screen never reveals whether the resource exists.
4. **Ids from the URL** are parsed as positive integers (`toPositiveInteger` / `toProductId`); anything else is a 404 without a request.

### 12.6 Standalone mode

`catalog/src/bootstrap.tsx` and `orders/src/bootstrap.tsx` call `mountStandaloneRemote` (`shared/standalone`) when `PUBLIC_STANDALONE=true`, which `.env.standalone` sets. That mounts a minimal router with only the remote's routes under its `ModuleBoundary` (anything else → the boundary), a fake session (the mock employee as `operator`, with a real mock token), `FetchProvider`, MSW with `sharedHandlers` plus the remote's handlers (`public/mockServiceWorker.js`), the Mantine theme and toasts. Run it with `npm run dev:standalone` in `catalog/` or `orders/`; it still needs `shared` on `:3002`. Without the flag the remote's own page stays empty: the host composes the remote through `./shared`. This is for fast feature work; the composed app remains the reference.

---

## 13. Lateral menu composition

```ts
// apps/catalog/src/shared/menu.ts
import type { FederatedMenuBuilder } from "shared/types";
import { IconPackage } from "shared/icons";
import { ROLES } from "shared/stores";
import { localI18n } from "@i18n";
import { Paths, RELATED_PATHS_PRODUCTS, toCatalogPath } from "@utils";

const MENU_ROLES = [ROLES.viewer, ROLES.operator, ROLES.admin] as const;

/** Catalog lateral menu. URLs are absolute (boundary-prefixed) because the host renders the menu. */
export const catalogMenuBuilders: FederatedMenuBuilder[] = [
	{
		id: "catalog",
		match: ({ role }) => MENU_ROLES.some((allowed) => allowed === role),
		build: ({ language }) => {
			const dictionary = localI18n[language];

			return {
				isMenuStatic: false,
				items: [
					{
						items: [
							{
								identifier: "catalog-products",
								icon: IconPackage,
								text: dictionary["lateralMenu.products"],
								subMenu: {
									blocks: [
										{
											text: dictionary["lateralMenu.products.list"],
											url: toCatalogPath(Paths.home),
											relatedPaths: RELATED_PATHS_PRODUCTS.map(toCatalogPath),
										},
									],
								},
							},
						],
					},
				],
			};
		},
	},
];
```

Host side (`router/resolveLateralMenu.ts`), mirroring the reference host:

1. Keep builders whose `match(context)` is true.
2. `build(context)` each; drop empty menus.
3. If no block is named, flatten all items into one block; otherwise keep the blocks.
4. `isMenuStatic` = every menu static.
5. Validate that `identifier`s are unique across remotes: **throw in development, log in production**.
6. Store the result in `useLateralMenuStore`; `LateralMenu` (shared) renders it, highlighting the entry whose `url` or `relatedPaths` match `pathname`.

The menu uses `localI18n` (plain dictionaries) instead of hooks, because `build` is a plain function called outside React.

---

## 14. Navigation across remotes

```ts
// apps/shared/src/navigation/useNavigation.hook.ts (key parts)

/** Resolves a relative segment against the boundary of the current URL. Absolute paths pass through. */
export const resolvePath = (input: string): string => {
	if (input.startsWith("/")) return input;

	const { pathname } = window.location;
	const boundary = Object.values(ModuleBoundary)
		.sort((a, b) => b.length - a.length) // longest first: safe with overlapping prefixes
		.find((value) => pathname === value || pathname.startsWith(`${value}/`));

	if (!boundary) {
		Logger.error("Navigation", "Unable to resolve boundary", { input, pathname });
		return Paths.screenError;
	}

	return input ? `${boundary}/${input}` : boundary;
};

/** True when the destination belongs to a remote that did not load. */
export const shouldBreakNavigation = (
	destination: string,
	loadedRemotes: Record<string, boolean>,
): boolean => {
	const boundary = Object.keys(RemoteRegistry)
		.sort((a, b) => b.length - a.length)
		.find((value) => destination === value || destination.startsWith(`${value}/`));

	if (!boundary) return false;

	const remoteName = RemoteRegistry[boundary as RemoteBoundary].name;
	return !loadedRemotes[remoteName];
};

export const useNavigation = () => {
	const reactNavigate = useNavigate();
	const loadedRemotes = useRemoteStore((store) => store.loaded);

	const navigate = async (input: string, options?: NavigateOptions) => {
		const destination = resolvePath(input);

		if (shouldBreakNavigation(destination, loadedRemotes)) {
			reactNavigate(Paths.screenError);
			return;
		}

		if (!(await NavigationHelper.runMiddleware(destination))) return;

		reactNavigate(destination, options);
	};

	return { back: () => reactNavigate(-1), navigate };
};
```

- In-remote: ``navigate(`${Paths.productDetail}?productId=${id}`)`` → `/catalog/product-detail?productId=42`.
- Cross-remote: ``navigate(`${ModuleBoundary.orders}/order-create?productId=${id}`)``. The catalog only knows the **boundary** and the **segment string** of `orders`; it never imports orders code. The segment literal is defined once in `catalog/src/constants` as `ORDERS_CREATE_PATH`.
- **Middleware:** a screen with unsaved form changes calls `NavigationHelper.registerMiddleware(id, fn)` on mount (returning `false` opens a confirm modal and cancels the navigation) and unregisters it on unmount.

---

## 15. Fetch architecture (TanStack Query)

This is the most important layer to copy exactly. It mirrors the reference architecture: **one `FetchProvider` configured once in the host** with global handlers, plus **one hook per endpoint** built on `useFetchQuery` / `useFetchMutation`. Here it is implemented with **TanStack Query + native `fetch`** inside `shared/fetch`.

### 15.1 Principles

1. **One hook per endpoint**, in its own folder, named after the RPC operation (`useRetrieveProducts`, `useCreateProduct`, `useUpdateOrderStatus`).
2. **Every hook exports its key constant**: `RETRIEVE_PRODUCTS_QUERY_KEY` for queries, `UPDATE_PRODUCT_KEY` for mutations. Invalidation and `setQueryData` use those constants, never string literals.
3. **RPC style:** `POST /api/rpc/<Operation>` with an envelope body `{ data: <input> }`. The response is `{ data: <output>, metadata: { correlationId, errors? } }`.
4. **Queries guard their own `enabled`**: no request until the required inputs exist, and `data` is sent as `undefined` while disabled.
5. **Errors bubble to one global handler**: hooks pass `onError: () => true` to propagate to the host's toast. A screen that handles an error itself returns `false`.
6. **Global concerns live in the provider handlers**, not in hooks: auth header, language, error toast, global loader.
7. **Mutations expose a stable `mutateAsync`** (ref + `useCallback`), so it is safe in effect dependencies and memoised callbacks.
8. **Server state stays in the TanStack Query cache.** Zustand stores never hold server responses (§16).

### 15.2 Types (`fetch.types.ts`)

```ts
import type { UseQueryOptions } from "@tanstack/react-query";
import type { FetchError } from "./fetchError";

export type FetchMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchCacheConfig = {
	/** Seconds a query stays in memory after its last observer unmounts. */
	cacheTime: number;
	/** Seconds data is considered fresh. */
	staleTime: number;
};

export type FetchConfigs = {
	baseUrl: string;
	cache: FetchCacheConfig;
	headers?: Record<string, string>;
};

export type FetchRequestParts = {
	body: unknown;
	headers: Record<string, string>;
};

export type FetchLoadingInfo = { showLoading: boolean };

export type FetchHandlers = {
	onError?: (error: FetchError) => void;
	onRequestEnd?: (info: FetchLoadingInfo) => void;
	onRequestPrepare?: (parts: FetchRequestParts) => FetchRequestParts;
	onRequestStart?: (info: FetchLoadingInfo) => void;
};

/** Return true to propagate the error to the global FetchProvider onError handler. */
export type FetchErrorCallback = (error: FetchError) => boolean;

export type FetchRequest<TInput> = {
	data?: TInput;
	method: FetchMethod;
	namespace: string;
	path: string;
	showLoading?: boolean;
};

export type UseFetchQueryInput<TInput, TOutput> = FetchRequest<TInput> & {
	key: string;
	onError?: FetchErrorCallback;
	options?: Omit<UseQueryOptions<TOutput, FetchError>, "queryFn" | "queryKey" | "meta">;
};

export type UseFetchMutationInput = Omit<FetchRequest<never>, "data"> & {
	key: string;
	onError?: FetchErrorCallback;
};

export type FetchMeta = {
	onError?: FetchErrorCallback;
};
```

```ts
// Typed meta for TanStack Query (module augmentation)
import type { FetchMeta } from "./fetch.types";

declare module "@tanstack/react-query" {
	interface Register {
		mutationMeta: FetchMeta;
		queryMeta: FetchMeta;
	}
}
```

### 15.3 Registry, request and error

```ts
// fetchRegistry.ts — namespaces configured by FetchProvider (module state in the shared singleton)
import type { FetchConfigs, FetchHandlers } from "./fetch.types";

type FetchNamespace = { configs: FetchConfigs; handlers: FetchHandlers };

const namespaces = new Map<string, FetchNamespace>();

export const registerNamespace = (name: string, namespace: FetchNamespace) => {
	namespaces.set(name, namespace);
};

export const getNamespace = (name: string): FetchNamespace => {
	const namespace = namespaces.get(name);
	if (!namespace) throw new Error(`Fetch namespace "${name}" is not registered by a FetchProvider`);
	return namespace;
};
```

```ts
// fetchError.ts
export class FetchError extends Error {
	readonly body: unknown;
	readonly status: number;

	constructor(status: number, body: unknown) {
		super(`Request failed with status ${status}`);
		this.name = "FetchError";
		this.status = status;
		this.body = body;
	}
}
```

```ts
// executeRequest.ts
import { FetchError } from "./fetchError";
import { getNamespace } from "./fetchRegistry";
import type { FetchRequest } from "./fetch.types";

const JSON_HEADERS = { Accept: "application/json", "Content-Type": "application/json" };

const readBody = async (response: Response): Promise<unknown> => {
	const text = await response.text();
	if (!text) return undefined;
	try {
		return JSON.parse(text);
	} catch {
		return text;
	}
};

/** Runs one request through the namespace handlers: prepare → loader → fetch → error envelope. */
export const executeRequest = async <TInput, TOutput>(
	{ data, method, namespace, path, showLoading = false }: FetchRequest<TInput>,
	signal?: AbortSignal,
): Promise<TOutput> => {
	const { configs, handlers } = getNamespace(namespace);
	const initial = { body: { data }, headers: { ...JSON_HEADERS, ...configs.headers } };
	const { body, headers } = handlers.onRequestPrepare?.(initial) ?? initial;

	handlers.onRequestStart?.({ showLoading });
	try {
		const response = await fetch(`${configs.baseUrl}${path}`, {
			body: method === "GET" ? undefined : JSON.stringify(body),
			headers,
			method,
			signal,
		});
		const responseBody = await readBody(response);
		if (!response.ok) throw new FetchError(response.status, responseBody);
		return responseBody as TOutput;
	} finally {
		handlers.onRequestEnd?.({ showLoading });
	}
};
```

> Unlike the reference fetch module (where the toast had to re-read an unread error body), `FetchError` already carries the parsed body, so the global handler can read the correlation id synchronously.

### 15.4 Provider and hooks

```tsx
// fetchProvider.tsx
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type PropsWithChildren, useState } from "react";
import { FetchError } from "./fetchError";
import { registerNamespace } from "./fetchRegistry";
import type { FetchConfigs, FetchHandlers } from "./fetch.types";

const MS_PER_SECOND = 1000;

export type FetchProviderProps = PropsWithChildren<{
	configs: FetchConfigs;
	handlers: FetchHandlers;
	namespace: string;
}>;

const propagate = (handlers: FetchHandlers, error: unknown, onError?: (e: FetchError) => boolean) => {
	if (error instanceof FetchError && onError?.(error)) handlers.onError?.(error);
};

/** Registers a fetch namespace and owns the single QueryClient of the page. */
export function FetchProvider({ children, configs, handlers, namespace }: FetchProviderProps) {
	registerNamespace(namespace, { configs, handlers });

	const [queryClient] = useState(
		() =>
			new QueryClient({
				queryCache: new QueryCache({
					onError: (error, query) => propagate(handlers, error, query.meta?.onError),
				}),
				mutationCache: new MutationCache({
					onError: (error, _variables, _context, mutation) =>
						propagate(handlers, error, mutation.meta?.onError),
				}),
				defaultOptions: {
					queries: {
						gcTime: configs.cache.cacheTime * MS_PER_SECOND,
						retry: 1,
						staleTime: configs.cache.staleTime * MS_PER_SECOND,
					},
					mutations: { retry: 0 },
				},
			}),
	);

	return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
```

> `MutationCache` `onError` receives `(error, variables, context, mutation)` in TanStack Query 5; verify the signature against the installed version and adjust if a newer minor adds arguments. The test in `useFetchMutation.test.ts` pins this behaviour.

```ts
// useFetchQuery.ts
import { useQuery } from "@tanstack/react-query";
import { executeRequest } from "./executeRequest";
import type { FetchError } from "./fetchError";
import type { UseFetchQueryInput } from "./fetch.types";

/** TanStack useQuery bound to a fetch namespace; the query key is [key, data]. */
export const useFetchQuery = <TInput, TOutput>({
	data,
	key,
	method,
	namespace,
	onError,
	options,
	path,
	showLoading,
}: UseFetchQueryInput<TInput, TOutput>) =>
	useQuery<TOutput, FetchError>({
		...options,
		meta: { onError },
		queryFn: ({ signal }) =>
			executeRequest<TInput, TOutput>({ data, method, namespace, path, showLoading }, signal),
		queryKey: [key, data],
	});
```

```ts
// useFetchMutation.ts
import { useMutation } from "@tanstack/react-query";
import { executeRequest } from "./executeRequest";
import type { FetchError } from "./fetchError";
import type { UseFetchMutationInput } from "./fetch.types";

/** TanStack useMutation bound to a fetch namespace. */
export const useFetchMutation = <TInput, TOutput>({
	key,
	method,
	namespace,
	onError,
	path,
	showLoading,
}: UseFetchMutationInput) =>
	useMutation<TOutput, FetchError, TInput>({
		meta: { onError },
		mutationFn: (data) =>
			executeRequest<TInput, TOutput>({ data, method, namespace, path, showLoading }),
		mutationKey: [key],
	});
```

### 15.5 Endpoint hooks (feature remotes)

**Query hook: arrow `const`, guards `enabled`**

```ts
// apps/catalog/src/hooks/useRetrieveProduct/useRetrieveProduct.ts
import { API_NAMESPACE } from "shared/constants";
import { useFetchQuery } from "shared/fetch";
import type { RequestMessage, ResponseMessage } from "shared/types";
import type { RetrieveProductInputDto, RetrieveProductOutputDto } from "@apiClient";

export const RETRIEVE_PRODUCT_QUERY_KEY = "retrieveProduct";

export const useRetrieveProduct = (data?: RetrieveProductInputDto) => {
	const hasProductId = Boolean(data?.productId);
	const requestData = hasProductId ? data : undefined;

	return useFetchQuery<
		RequestMessage<RetrieveProductInputDto>,
		ResponseMessage<RetrieveProductOutputDto>
	>({
		data: requestData,
		key: RETRIEVE_PRODUCT_QUERY_KEY,
		method: "POST",
		namespace: API_NAMESPACE,
		options: { enabled: hasProductId },
		path: "/api/rpc/RetrieveProduct",
		onError: () => true,
	});
};
```

**Mutation hook: `function` declaration, stable `mutateAsync`, cache update and success toast**

```ts
// apps/catalog/src/hooks/useUpdateProduct/useUpdateProduct.ts
import { API_NAMESPACE } from "shared/constants";
import { useFetchMutation } from "shared/fetch";
import { useToast } from "shared/hooks";
import type { RequestMessage, ResponseMessage } from "shared/types";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef } from "react";
import type { UpdateProductInputDto, UpdateProductOutputDto } from "@apiClient";
import { useTranslationCatalog } from "../useTranslationCatalog";
import { RETRIEVE_PRODUCT_QUERY_KEY } from "../useRetrieveProduct";
import { RETRIEVE_PRODUCTS_QUERY_KEY } from "../useRetrieveProducts";

export const UPDATE_PRODUCT_KEY = "updateProduct";

type UpdateProductInput = RequestMessage<UpdateProductInputDto>;

/** Saves a product; refreshes its detail from the response and invalidates the list. */
export function useUpdateProduct() {
	const queryClient = useQueryClient();
	const toast = useToast();
	const { t } = useTranslationCatalog();

	const mutation = useFetchMutation<UpdateProductInput, ResponseMessage<UpdateProductOutputDto>>({
		key: UPDATE_PRODUCT_KEY,
		method: "POST",
		namespace: API_NAMESPACE,
		path: "/api/rpc/UpdateProduct",
		showLoading: true,
		onError: () => true,
	});

	const mutateAsyncRef = useRef(mutation.mutateAsync);
	mutateAsyncRef.current = mutation.mutateAsync;

	const mutateAsync = useCallback(
		async (input: UpdateProductInput) => {
			const response = await mutateAsyncRef.current(input);
			queryClient.setQueryData(
				[RETRIEVE_PRODUCT_QUERY_KEY, { data: { productId: input.data.productId } }],
				response,
			);
			void queryClient.invalidateQueries({ queryKey: [RETRIEVE_PRODUCTS_QUERY_KEY] });
			toast.show({ feedbackStatus: "success", title: t("toasts.productSaved") });
			return response;
		},
		[queryClient, t, toast],
	);

	return { ...mutation, mutateAsync };
}
```

> `void queryClient.invalidateQueries(...)` uses the JavaScript `void` operator: it starts the refetch on purpose without awaiting it (fire and forget), and tells Biome the floating promise is intentional.
>
> **Query key shape:** `useFetchQuery` builds `[key, data]` where `data` is the request input. `setQueryData` must use the same shape, and invalidation by `[key]` matches every variant through prefix matching.

### 15.6 Host configuration (`configureApp.tsx`)

```tsx
export function ConfigureApp({ children, language }: ConfigureAppProps) {
	const globalLoader = useLoader("global");
	const toast = useToast();
	const { t } = useTranslationShared();
	const token = useSessionStore((store) => store.token);
	const tokenRef = useRef(token);

	useEffect(() => {
		tokenRef.current = token;
	}, [token]);

	return (
		<FetchProvider
			namespace={API_NAMESPACE}
			configs={{
				baseUrl: ApiConfig.url,
				cache: { cacheTime: CACHE_TIME_SECONDS, staleTime: STALE_TIME_SECONDS }, // 30 min / 5 min
				headers: { ...ApiConfig.headers },
			}}
			handlers={{
				onRequestPrepare: ({ body, headers }) => ({
					body: { ...(body as object), metadata: { languageCode: language.toUpperCase() } },
					headers: { ...headers, Authorization: `Bearer ${tokenRef.current ?? ""}` },
				}),
				onError: (error) => {
					if (!shouldShowErrorToast(error)) return;
					toast.show({ ...getErrorToastContent(error.body, t), feedbackStatus: "error" });
				},
				onRequestStart: ({ showLoading }) => {
					if (showLoading) globalLoader.open();
				},
				onRequestEnd: ({ showLoading }) => {
					if (showLoading) globalLoader.close();
				},
			}}
		>
			{children}
		</FetchProvider>
	);
}
```

- `tokenRef` keeps the handler stable while always sending the **latest** token.
- `shouldShowErrorToast` skips aborted requests and 401s, because the session layer handles those.
- `getErrorToastContent(body, t)` (shared helper): service error message as title, `errorCode` and `correlationId` in the description, generic copy as fallback.

### 15.7 Consuming data in a screen helper

```ts
// apps/catalog/src/screens/productDetail/productDetail.helper.ts
export const useProductDetailHelper = () => {
	const [searchParams] = useSearchParams();
	const productId = toProductId(searchParams.get(PRODUCT_ID_PARAM));
	const productQuery = useRetrieveProduct({ productId });
	const deleteProduct = useDeleteProduct();
	const { navigate } = useNavigation();

	const product = productQuery.data?.data ? toProductDetail(productQuery.data.data) : undefined;

	const onEdit = () => navigate(`${Paths.productEdit}?${PRODUCT_ID_PARAM}=${productId}`);
	const onCreateOrder = () =>
		navigate(`${ModuleBoundary.orders}/${ORDERS_CREATE_PATH}?${PRODUCT_ID_PARAM}=${productId}`);

	return { deleteProduct, onCreateOrder, onEdit, product, productQuery };
};
```

`QueryState` (shared) renders loading (skeleton), error (`AppEmptyState` with retry → `query.refetch()`), empty and content consistently on every screen.

---

## 16. State management

| State | Where | Tool |
|---|---|---|
| Server data | Endpoint hooks | TanStack Query cache |
| Session (user, roles, active role, token, language) | `shared/stores` → `useSessionStore` | Zustand (singleton) |
| Loaded remotes, lateral menu, navigate-to | `shared/stores` | Zustand |
| Global loader, modals, drawers | `shared/stores` + `useLoader` / `useModal` / `useDrawer` | Zustand |
| UI state that must survive navigation (list filters, page, page size) | Remote `src/store/<screen>.store.ts` | Zustand |
| Form state | `*.model.ts` | React Hook Form |
| Ephemeral component state | Component | `useState` |

Rules:

- **Never copy server data into a store.** Derive it in the helper and memoise only when profiling says so.
- Stores expose actions only (`setX`, `reset`), selected with `useStore((store) => store.x)`; never select the whole store.
- Every remote store has a `reset` action, called when the user logs out or switches role (`useSessionStore.subscribe` in the remote's module init).

---

## 17. Forms

```ts
// apps/catalog/src/screens/productCreate/models/product.model.ts
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

const NAME_MAX_LENGTH = 80;
const MIN_PRICE = 0;

const resources = {
	nameRequired: "forms.product.name.required",
	priceInvalid: "forms.product.price.invalid",
} as const;

export const productSchema = z.object({
	categoryId: z.string().min(1, resources.nameRequired),
	name: z.string().trim().min(1, resources.nameRequired).max(NAME_MAX_LENGTH),
	price: z.number().min(MIN_PRICE, resources.priceInvalid),
	stock: z.number().int().min(0),
});

export type ProductForm = z.infer<typeof productSchema>;

export const PRODUCT_FORM_DEFAULTS: ProductForm = { categoryId: "", name: "", price: 0, stock: 0 };

export const useProductModel = (defaultValues: ProductForm = PRODUCT_FORM_DEFAULTS) =>
	useForm<ProductForm>({ defaultValues, mode: "onTouched", resolver: zodResolver(productSchema) });
```

- Error messages are **i18n keys**; the field component translates them (`t(error.message)`).
- Inputs come from `shared/components` (`AppInput`, `AppSelect`) through `Controller`.
- Errors are announced: each wrapper sets `aria-invalid` and `aria-describedby`.
- Unsaved changes register a navigation middleware (§14).

---

## 18. Mock API

### 18.1 Contract

All endpoints are `POST /api/rpc/<Operation>`.

```ts
// shared/src/types/api.types.ts
export type RequestMessage<T> = { data: T };

export type ResponseMetadata = {
	correlationId: string;
	errors?: { code: string; message: string }[];
};

export type ResponseMessage<T> = { data?: T; metadata: ResponseMetadata };

export type Pagination = { pageNumber: number; pageSize: number; totalItems: number };
```

| Operation | Owner | Input | Output |
|---|---|---|---|
| `RetrieveApplicationData` | shared | — | `{ categories, orderStatuses, roles }` |
| `RetrieveEmployeeData` | shared | — | `{ name, roles: { id, label }[] }` |
| `RetrieveProducts` | catalog | `{ search?, categoryId?, status?, pagination }` | `{ items: ProductDto[], pagination }` |
| `RetrieveProduct` | catalog | `{ productId }` | `ProductDto` |
| `CreateProduct` | catalog | `ProductInputDto` | `ProductDto` |
| `UpdateProduct` | catalog | `{ productId } & ProductInputDto` | `ProductDto` |
| `DeleteProduct` | catalog | `{ productId }` | `{ deleted: true }` |
| `RetrieveOrders` | orders | `{ status?, productId?, pagination }` | `{ items: OrderDto[], pagination }` |
| `RetrieveOrder` | orders | `{ orderId }` | `OrderDto` |
| `CreateOrder` | orders | `{ productId, quantity, customerName }` | `OrderDto` |
| `UpdateOrderStatus` | orders | `{ orderId, status }` | `OrderDto` |

### 18.2 Implementation

- **Handlers live with their owner:** `shared/src/mocks/shared.handlers.ts`, `catalog/src/mocks/catalog.handlers.ts` and `orders/src/mocks/orders.handlers.ts`. Feature remotes expose theirs through `./shared` (`catalogMockHandlers`).
- **Host:** `mocks/browser.ts` creates `setupWorker(...sharedHandlers)` and starts it before rendering the router. After the remotes load, `registerMockHandlers(handlers)` calls `worker.use(...handlers)`.
- **In-memory DB per remote** (`catalog.db.ts`): a seeded array (20 products, from `catalog.fixtures.ts`) with CRUD helpers, so create, edit and delete persist during the session.
- **Realism:** `MOCK_DELAY_MS` latency; every response carries a fresh `correlationId`; validation errors return `400` with `metadata.errors`; a `?mockError=<Operation>` query parameter forces a `500` on that operation, to exercise the error toast in manual and E2E testing.
- **Tests:** `setupServer` from `msw/node` with the same handlers (in each app's `test.setup.ts`).
- `msw` is a federation singleton, so handlers created in a remote work with the host's worker.

---

## 19. Session and roles

- **No real identity provider.** The app is a showcase, so it uses a **mock session**:
  1. On boot, the host calls `RetrieveEmployeeData` (mock) → `{ name, roles }`.
  2. One role → selected automatically. Several → `/select-role` (`SelectRoleScreen`, radio list plus confirm).
  3. `useSessionStore.setSession({ activeRole, employeeId, token, user })`. The mock token `mock.<employeeId>.<role>` (`encodeSessionToken`, `shared/stores`) is kept **in memory** and re-issued by `setActiveRole`. It is sent as `Authorization: Bearer`, and the mock API reads the employee and the active role from it (§29). With several roles, no token exists until a role is chosen.
- **Roles:** `ROLES = { viewer, operator, admin } as const` in `shared/stores`. `hasRoleAtLeast(role, ROLES.operator)` lives in `shared/helpers`.
- **Language:** `?language=en|pt`, then the stored preference, then `pt`. It is changed through the profile menu (`useSessionStore.setLanguage` → `i18nInstance.changeLanguage`).
- **Switch role:** the profile menu clears remote stores (`reset`) and the query cache (`queryClient.clear()`), then navigates to `/select-role`.
- **Optional future phase:** replace the mock session with OIDC (`oidc-client-ts` + a Keycloak instance). Only `host/src/providers` and `useSessionStore.token` change. See ADR-009.

---

## 20. Error handling and resilience

| Layer | Mechanism | User sees |
|---|---|---|
| Root | `AppErrorBoundary type="root"` (outside providers) | Static, untranslated-safe message (no `dangerouslySetInnerHTML`) |
| App | `AppErrorBoundary type="app"` | `CriticalErrorScreen` with "Reload" |
| Router | `errorElement` on the root route | `CriticalErrorScreen` |
| Remote route | `errorElement` per remote route | `RemoteErrorScreen`; menu and other remotes keep working |
| Remote failed to load | `Promise.allSettled` + timeout, `useRemoteStore.loaded[name] = false` | `/<boundary>/*` → `RemoteUnavailableScreen` with retry (full reload); menu entries hidden |
| Navigation into an unloaded remote | `shouldBreakNavigation` | Redirect to `/screen-error` |
| Request error | Hook `onError: () => true` → global handler | Error toast with message, error code and correlation id |
| Screen-handled request error | Hook `onError: () => false` + `QueryState` | Inline error with retry |
| Resource missing or not the user's (404 on a detail query) | Detail hooks return `false` from `onError` for 404/403; `ResourceGuard` | `NotFoundState` (404), no toast |
| Role below the operation (403 on a detail query) | `ResourceGuard` | Redirect to `/` |
| Role below the route's `minRole` | `AuthenticatedRootLayout` | Redirect to `/` before the screen mounts |
| Missing chunk after a deploy (`ChunkLoadError`) | Caught in `RemoteErrorScreen` | One automatic reload (guarded by a `sessionStorage` flag against loops) |

Logging: `Logger` (`shared/utils`) with `log`, `warn` and `error`, tagged by area (`App`, `Route`, `Navigation`, `Fetch`). The level comes from `PUBLIC_LOG_LEVEL`. Tokens and personal data are never logged.

---

## 21. Version check and runtime updates

- Every app writes `dist/manifest.json` at build time (`scripts/generateManifest.mjs`): `{ "name": "<app>", "version": "<package.json version>", "buildDate": "<ISO>" }`.
- `host/src/versionCheck.ts`:
  - `fetchVersions({ isDevelopment })` fetches the four manifests with `cache: "no-store"`. URLs use the same base-URL resolution as Module Federation.
  - `syncVersionsAndCheckUpdate(versions)` compares them with `sessionStorage` (`version_<app>`). The first visit stores the versions; a different version returns `true`.
  - Runs on startup, every **5 minutes** (`VERSION_POLL_INTERVAL_MS`) and on `visibilitychange` to visible.
- On update, a persistent toast "A new version is available" offers an "Update" button. **No silent reload.** If a navigation middleware is active (unsaved changes), the reload asks for confirmation first.
- The static server serves `manifest.json`, `mf-manifest.json` and `index.html` with `Cache-Control: no-cache`, and hashed assets as immutable (§27.3).

---

## 22. i18n

- `shared/i18n` owns the single `i18next` instance (singleton), with `pt` (default) and `en`.
- Each app has `src/i18n/{i18n.pt.ts, i18n.en.ts, index.ts}`:

  ```ts
  // i18n.pt.ts
  export const i18nPt = {
  	"lateralMenu.products": "Produtos",
  	"screens.productList.title": "Produtos",
  } as const;

  // i18n.en.ts — typed by the pt file, so missing keys fail type-checking
  import type { i18nPt } from "./i18n.pt";
  export const i18nEn: Record<keyof typeof i18nPt, string> = {
  	"lateralMenu.products": "Products",
  	"screens.productList.title": "Products",
  };

  // index.ts
  export const localI18n = { en: i18nEn, pt: i18nPt } as const;
  ```

- The remote registers its namespace when its `./shared` module is evaluated: `registerNamespace("catalog", localI18n)`.
- Each app has its translation hook: `useTranslationCatalog = () => useTranslation("catalog")` (and `useTranslationOrders`, `useTranslationHost`, `useTranslationShared`).
- Keys are flat, dot-separated: `screens.<screen>.<element>`, `forms.<form>.<field>.<rule>`, `toasts.<event>`, `lateralMenu.<entry>`, `general.<key>`.
- **Every user-facing literal goes through i18n.** Technical identifiers, codes and logs do not.

---

## 23. Theming and UI components

- `shared/theme/theme.ts` holds the Mantine `createTheme` with primary colour, radius scale, spacing scale and font families.
- Components use theme tokens (`c="dimmed"`, `p="lg"`, `radius="md"`). No hard-coded colours. Styling numbers (px) are allowed inline per the project rules, but prefer tokens.
- Accessibility (WCAG 2.2 AA): native elements first, every control with an accessible name, visible focus, errors announced, `prefers-reduced-motion` respected, target size at least 24×24.
- Responsive: the lateral menu collapses below `md`; tables become stacked cards below `sm`.

---

## 24. Testing

### 24.1 Stack and location

- Vitest + jsdom + Testing Library + user-event, with tests **next to** the code (`x.test.ts`).
- `src/tests/test.component.tsx` exports `TestProviders` (Mantine, i18n, a fresh `QueryClient` with `retry: false`, `MemoryRouter`) and `renderWithProviders(ui, { route })`.
- `src/tests/test.setup.ts`: `@testing-library/jest-dom/vitest`, MSW `setupServer`, `afterEach(cleanup + server.resetHandlers)`.

### 24.2 What every kind of file gets

| File | Test focus |
|---|---|
| `*.mapper.ts` | Every branch: null and undefined inputs, formatting, fallbacks (`it.each` rows) |
| Endpoint hook | Calls `useFetchQuery` / `useFetchMutation` with the exact `key`, `method`, `namespace` and `path`; `enabled` on both sides of the guard; `onError()` returns `true`; mutations: stable `mutateAsync` across rerenders, cache update and invalidation |
| `*.helper.ts` | Derived data and handlers with mocked endpoint hooks |
| Screen / block | Renders states (loading, error, empty, content), user interactions by role and label, role-based visibility |
| Store | Actions and `reset` |
| `shared/fetch` | Prepare handler applied, loader start/end, `FetchError` with parsed body, global `onError` only when the hook returns `true` |
| `shared/navigation` | `resolvePath` (absolute, relative, home, unknown boundary, overlapping prefixes); `shouldBreakNavigation` |

Endpoint hook test (pattern):

```ts
const mocks = vi.hoisted(() => ({ useFetchQuery: vi.fn() }));

vi.mock("shared/fetch", () => ({ useFetchQuery: mocks.useFetchQuery }));

describe("useRetrieveProduct", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mocks.useFetchQuery.mockReturnValue({});
	});

	it.each([
		[{ productId: 8 }, true],
		[{ productId: 0 }, false],
		[{ productId: undefined }, false],
		[undefined, false],
	] as const)("enables the query only when the product id exists (%o)", (data, enabled) => {
		renderHook(() => useRetrieveProduct(data));
		const queryOptions = mocks.useFetchQuery.mock.calls[0]?.[0];
		expect(queryOptions.options.enabled).toBe(enabled);
		expect(queryOptions.data).toEqual(enabled ? data : undefined);
	});

	it("propagates errors to the global toast handler", () => {
		renderHook(() => useRetrieveProduct({ productId: 8 }));
		expect(mocks.useFetchQuery.mock.calls[0]?.[0].onError()).toBe(true);
	});
});
```

### 24.3 Contract tests

- **Feature remote module:** every route segment is relative (no leading `/`); every `lazyScreen` key resolves to a component; menu `identifier`s are unique and prefixed with the remote name; every menu `url` and `relatedPaths` entry starts with the remote boundary.
- **Shared:** federation `exposes` keys equal `package.json` `exports` keys (§9).
- **Host:** `resolveLateralMenu` throws on duplicate identifiers in development; `useFederatedRouter` with one remote rejecting still builds the router and renders `RemoteUnavailableScreen` for that boundary.

### 24.4 E2E (Playwright, `e2e/`)

Runs against the single-origin Node preview (`platform/preview/server.mjs`, the §27.3 rules, ADR-014), started by Playwright's `webServer` after `npm run e2e` in `platform/` builds the four apps:

1. Boot → role selection (operator) → lands on `/catalog`.
2. Filter products, open detail, edit, save → success toast; list reflects the change.
3. Create a product → appears in the list.
4. From a product detail, "Create order" → `/orders/order-create?productId=…` (cross-remote) → submit → order detail.
5. Change order status → status tag updates.
6. Viewer role → no create, edit or delete actions.
7. Deep link plus F5 on `/catalog/product-detail?productId=1` works.
8. `?mockError=RetrieveProducts` → error toast with correlation id.
9. Remote down (Playwright blocks `/mfe/orders/**`) → `/orders` shows `RemoteUnavailableScreen`; catalog still works.
10. Accessibility: `@axe-core/playwright`, no `serious` or `critical` violations on the list, detail and form screens.
11. Unknown segment under a loaded boundary (`/catalog/does-not-exist`) → 404; "Back to home" → `/catalog` (`e2e/security.spec.ts`).
12. Viewer deep-linking `/catalog/product-create` → lands on `/catalog`.
13. `/orders/order-detail?orderId=1011` (another employee's order) → 404, without its data.
14. `/catalog/product-detail?productId=abc` → 404.
15. Dark scheme persists across reloads and is on `<html>` at `DOMContentLoaded` (`e2e/colorScheme.spec.ts`).
16. axe `color-contrast` zero in both schemes on the main screens and the open theme menu (`e2e/contrast.spec.ts`).
17. Unchecked radio outlines reach 3:1 against the card in both schemes (`e2e/controlOutline.spec.ts`).
18. CSP `<meta>` present and no CSP violations across the app (`e2e/csp.spec.ts`; the `e2e:pages` smoke asserts the same on the Pages layout).

---

## 25. Linting and formatting (Biome)

Biome is the **only** linter and formatter. There is no ESLint and no Prettier.

```jsonc
// biome.json (root)
{
	"$schema": "https://biomejs.dev/schemas/2.0.0/schema.json",
	"vcs": { "enabled": true, "clientKind": "git", "useIgnoreFile": true },
	"files": {
		"includes": ["apps/**/src/**/*.{ts,tsx}", "packages/**/src/**/*.ts", "e2e/**/*.ts", "!**/mockServiceWorker.js"],
		"ignoreUnknown": true
	},
	"formatter": { "enabled": true, "indentStyle": "tab", "lineEnding": "lf", "lineWidth": 100 },
	"assist": { "actions": { "source": { "organizeImports": "on" } } },
	"linter": {
		"enabled": true,
		"rules": {
			"recommended": true,
			"a11y": { "noSvgWithoutTitle": "off" },
			"correctness": {
				"useHookAtTopLevel": "error",
				"useExhaustiveDependencies": "warn",
				"noUnusedImports": "error",
				"noUnusedVariables": "error"
			},
			"style": {
				"useImportType": "error",
				"noNonNullAssertion": "error",
				"useConst": "error",
				"noDefaultExport": "error",
				"useEnumInitializers": "error"
			},
			"suspicious": {
				"noExplicitAny": "error",
				"noConsole": "warn",
				"noDebugger": "error",
				"noAlert": "warn"
			}
		}
	},
	"overrides": [
		{
			"includes": ["**/rsbuild.config.ts", "**/vitest.config.ts", "**/playwright.config.ts"],
			"linter": { "rules": { "style": { "noDefaultExport": "off" } } }
		}
	],
	"javascript": { "formatter": { "quoteStyle": "double" } }
}
```

> Match `$schema` to the installed Biome version (`npx biome migrate` updates it). Config files require `export default`, hence the override.

Scripts (each app repository):

| Script | Runs |
|---|---|
| `npm run lint` | `biome lint .` |
| `npm run format` | `biome format --write .` |
| `npm run fix` | `biome check --write .` |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run check` | `biome check . && npm run typecheck && cspell --no-progress "src/**/*.{ts,tsx}"` |
| `npm test` | `vitest run` |

In `platform/`, `npm run check:all` runs `check:singletons`, then `npm run check` in every repository.

Hooks:

- `.husky/pre-commit`: `npx lint-staged`, which runs `biome check --write --no-errors-on-unmatched` and `cspell --no-progress --no-must-find-files` on staged `*.{ts,tsx}` files.
- `.husky/pre-push`: `npm run check && npm test`.

---

## 26. Environment variables

Rsbuild exposes only variables prefixed with `PUBLIC_` to client code (`import.meta.env.PUBLIC_*`). Each app validates them with zod in `src/configs/envConfigs.ts` at boot; an invalid configuration renders `CriticalErrorScreen` with the variable name (in development).

| Variable | Apps | Default | Meaning |
|---|---|---|---|
| `PUBLIC_API_URL` | host, remotes (standalone) | `""` (same origin) | Base URL for `/api/rpc/*` |
| `PUBLIC_API_MOCKS` | host, remotes (standalone) | `true` | Start MSW |
| `PUBLIC_LOG_LEVEL` | all | `debug` in dev, `error` in prod | Logger level |
| `PUBLIC_SHARED_REMOTE_URL` | build of host/catalog/orders | dev `http://localhost:3002/`, prod `/mfe/shared/` | Override the shared base URL |
| `PUBLIC_CATALOG_REMOTE_URL` | build of host | dev `:3001`, prod `/mfe/catalog/` | |
| `PUBLIC_ORDERS_REMOTE_URL` | build of host | dev `:3003`, prod `/mfe/orders/` | |
| `PUBLIC_BASE_PATH` | build of host | `/` | Path the host is served under (GitHub Pages: `/mfe-showcase-host/`): assets, router `basename`, MSW worker, host manifest (ADR-017) |
| `PUBLIC_SITE_URL` | build of host | `http://localhost:3000<base path>` | Absolute URL of the published host (Pages: `https://brunofac.github.io/mfe-showcase-host/`): canonical link, `og:url`, `og:image` (ADR-019). Set by `deploy.yml` and `npm run e2e:pages`; not listed in `.env.example` |
| `PUBLIC_STANDALONE` | dev of catalog/orders | unset | `true` (set by `npm run dev:standalone`) mounts the remote on its own page (§12.6) |

`.env.example` documents all of them. `.env*` files, except `.env.example`, are git-ignored.

---

## 27. Build, preview and deploy

### 27.1 Builds

Each repository builds with `npm run build` (Rsbuild). `npm run build:all` in `platform/` runs them in order: shared, catalog, orders, host.

Builds have **no runtime dependency between apps**: federated imports resolve at runtime, and consumer type-checks use the committed `@mf-types/` declarations, refreshed by `npm run types:sync`. Every app can be built and deployed alone.

### 27.2 Production topology (single origin)

```
https://acme.example.com/               → host
https://acme.example.com/mfe/shared/    → shared  (mf-manifest.json, remoteEntry, chunks)
https://acme.example.com/mfe/catalog/   → catalog
https://acme.example.com/mfe/orders/    → orders
https://acme.example.com/api/rpc/*      → API (mocked by MSW in this showcase)
```

### 27.3 Static server rules

Production needs **any static server with these rules**:

- **Layout:** host `dist/` at `/`; each remote's `dist/` at `/mfe/<app>/`.
- **SPA fallback:** an unknown host path serves `/index.html` (F5 on any route). Under `/mfe/`, a missing file is a 404, never the fallback.
- **Cache:**
  - `index.html`, `manifest.json`, `mf-manifest.json` and `mockServiceWorker.js` and `colorScheme.js` → `Cache-Control: no-cache`;
  - hashed `js`, `css`, `woff2`, `png` and `svg` → `Cache-Control: public, max-age=31536000, immutable`.
- **Headers:**
  - `Content-Security-Policy: base-uri 'self'; connect-src 'self'; default-src 'self'; font-src 'self'; form-action 'self'; frame-ancestors 'none'; img-src 'self' data:; object-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; worker-src 'self'` (the host page also carries the same policy, minus `frame-ancestors`, as a `<meta>`, ADR-019)
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`

> `style-src 'unsafe-inline'` is needed because Mantine injects CSS variables at runtime. Tighten it with nonces if the design system changes.

### 27.4 Local preview

`npm run preview` (in `platform/`) serves the four builds through `preview/server.mjs` at http://127.0.0.1:8080. It applies the layout, SPA fallback and cache rules above. `npm run e2e` builds every repo and runs Playwright against it (ADR-014). There is no container image.

### 27.6 GitHub Pages (public showcase)

Each app repository publishes its `dist/` with `.github/workflows/deploy.yml` to `https://brunofac.github.io/mfe-showcase-<app>/` (ADR-017). All four sites share one origin, so there is no CORS.

- **Triggers:** push to `main` and `workflow_dispatch`.
- **Gates:** Node 22, `npm ci`, then `npm run check`, `npm test` and `npm run build`; only then `actions/upload-pages-artifact` and `actions/deploy-pages`.
- **Permissions:** `contents: read`, `pages: write`, `id-token: write`. No secrets.
- **Host build:**
  - `PUBLIC_BASE_PATH=/mfe-showcase-host/` sets the assets, the router `basename` and the MSW worker script and scope;
  - `PUBLIC_API_MOCKS=true` keeps the mock API, because the demo has no backend;
  - `PUBLIC_*_REMOTE_URL=/mfe-showcase-<app>/` points at the remotes;
  - the build writes `dist/404.html`, a copy of `index.html`, which Pages serves for deep links;
  - `PUBLIC_SITE_URL=https://brunofac.github.io/mfe-showcase-host/` builds the canonical link and the Open Graph URLs (`og-image.png` is a copy of `docs/screenshot.png`);
  - Pages cannot send headers, so the CSP is the `<meta>` in `index.html` (ADR-019); `frame-ancestors` does not apply to a `<meta>` policy.
- **Remotes:** they keep `assetPrefix: "auto"`, so their chunks and `mf-manifest.json` resolve from their own site.
- **Local proof:** `npm run e2e:pages` in `platform/` builds that layout, serves it with the Pages 404 behaviour (`preview/server.mjs --pages`) and runs the smoke in `e2e-pages/`.
### 27.5 Independent deploys

Each app's `dist/` can be published on its own to its `/mfe/<app>/` path. The host picks up the new remote on the next load (manifests are `no-cache`), and the version check (§21) prompts users already on the page.

**Compatibility rules**

- A change to an exposed API of `shared` must be **backward compatible** (add, never remove or rename, within a release). Breaking changes require a coordinated release of the consumers first.
- A singleton's **major** upgrade is done in the root `package.json` for every app at once, in one PR.

---

## 28. CI

Each app repository has its own workflow. Consumer repositories also check out `../shared`, the source their Vitest config aliases federated imports to.

```yaml
# <app>/.github/workflows/ci.yml (shared shown)
name: ci
on:
  pull_request:
  push:
    branches: [main]

jobs:
  quality:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: shared
    steps:
      - uses: actions/checkout@v4
        with:
          path: shared
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
          cache-dependency-path: shared/package-lock.json
      - run: npm ci
      - run: npm run check
      - run: npm test
      - run: npm run build
      - run: npm audit --omit=dev --audit-level=high
```

`platform/.github/workflows/e2e.yml` checks out the five repositories side by side, then runs these steps:
- `npm ci` and `npm run install:all`;
- `npm run check:singletons`;
- `npx playwright install --with-deps chromium`;
- `npm run e2e`, which builds the four apps, starts `preview/server.mjs` and runs Playwright.

---

## 29. Security

- **No `dangerouslySetInnerHTML`, `eval` or `new Function`.** If HTML from data is ever needed, render it with `AppSafeHtml` (shared), which uses DOMPurify.
- **URLs** built from data allow only relative paths or `https:`; never `javascript:`.
- **Tokens** live in memory only. Nothing sensitive goes to `localStorage`, `sessionStorage`, URLs or logs. `sessionStorage` holds only app versions and the reload guard.
- **Remotes** load only from the build-time configured URLs, which are same-origin in production; never from query strings.
- **CORS in development** is restricted to the host dev origins, `http://localhost:3000` and `http://127.0.0.1:3000` (the address the dev servers bind).
- **CSP** and security headers on the static server (§27.3); on GitHub Pages, the CSP `<meta>` in the host page (ADR-019, no clickjacking protection there).
- **Dependencies:** lockfile committed, `npm audit --omit=dev` in CI, Dependabot for updates (`.github/dependabot.yml` in every repository: npm and GitHub Actions, weekly).
- **Service responses** are validated (zod) in mappers before they reach the UI, wherever the shape matters for behaviour.
- **Route and resource access** (§12.5): unknown routes → 404; routes above the role → redirect home before the screen mounts; missing, invalid or not-owned resources → the same 404, so the UI never reveals whether a resource exists.
- **Client-side guards are UX, not security.** The mock API enforces the same rules. Handlers decode the session from the `Authorization` token (`requireRole`, `shared/mocks`) and answer:
  - **401** without a valid token;
  - **403** for a role below the operation's minimum (reads: viewer; create and update: operator; delete product: admin);
  - **404** for missing or not-owned orders (`viewer` and `operator` see only their own orders, `admin` sees all).

  **Real enforcement belongs to the backend**; the mock only mirrors it.
- **Ownership:** orders carry `createdBy` (employee id) inside the mock DB only; it never leaves the API. Products are catalogue-wide.

---

## 30. Feature specification

### 30.1 Host

| ID | Feature | Acceptance |
|---|---|---|
| H1 | Boot with loader, error boundaries and providers | App renders the loader, then the router; a thrown error in a screen shows the app-level error screen |
| H2 | Mock session and role selection | Several roles → `/select-role`; one role → auto-selected; role shown in the profile menu |
| H3 | Federated router (parallel load, timeout, isolation) | With `orders` down, `/catalog/*` works and `/orders/*` shows `RemoteUnavailableScreen` |
| H4 | Lateral menu composition with unique-id validation | Menu shows the Products and Orders sections according to role; duplicate ids throw in dev |
| H5 | Profile menu: language switch, role switch | Switching language re-renders menu and screens; switching role clears caches and stores |
| H6 | Version check with update toast | Changing a remote's `manifest.json` version shows the toast within one poll or tab focus |

### 30.2 Shared

| ID | Feature | Acceptance |
|---|---|---|
| S1 | `App*` wrappers + `AppPageLayout` + `QueryState` | Used by every screen; no direct `@mantine/*` import in remotes |
| S2 | Fetch layer (§15) | Unit tests for provider, request, query and mutation pass |
| S3 | Stores, navigation and middleware | `resolvePath` and `shouldBreakNavigation` fully tested |
| S4 | Modals (generic, confirm, error) and drawers (generic) | Opened via `useModal` / `useDrawer`; focus trapped and restored |
| S5 | Toasts (`useToast`) and global loader | Global loader shown for `showLoading` requests |
| S6 | i18n instance and namespaces | `pt` and `en` complete; type-checked key parity |

### 30.3 Catalog

| ID | Feature | Acceptance |
|---|---|---|
| C1 | Product list: search, category and status filters, pagination; filters persist when coming back from detail | Filters stored in `productList.store`; list uses `RetrieveProducts` |
| C2 | Product detail | Shows fields, status tag, actions by role; "Create order" navigates to orders |
| C3 | Create product (operator+) | Validated form; success toast; redirects to the detail of the new product |
| C4 | Edit product (operator+) | Prefilled form; unsaved-changes guard; cache updated from the response |
| C5 | Delete product (admin) | Confirm modal; success toast; back to the list, which no longer shows it |

### 30.4 Orders

| ID | Feature | Acceptance |
|---|---|---|
| O1 | Order list: status filter, pagination; optional `productId` filter from the URL | Uses `RetrieveOrders` |
| O2 | Order detail with status timeline | Uses `RetrieveOrder` |
| O3 | Create order (operator+) from `?productId=` | Product summary fetched by **orders' own** `RetrieveProductSummary` call to the catalog API endpoint (no catalog code import); validated quantity; success → order detail |
| O4 | Change status (operator+): `pending → confirmed → shipped → delivered`, or `cancelled` | Only valid transitions offered; cache updated from the response |

### 30.5 Route and resource security

| ID | Rule | Acceptance |
|---|---|---|
| SEC1 | Unknown route → 404 | Any unregistered URL, including unknown segments under a loaded boundary, shows `NotFoundScreen` with "Back to home" (`/`) |
| SEC2 | Route above the role → home | Each `AppScreen` declares `minRole`; a lower role is redirected to `/` (→ `/catalog`) before the screen or its hooks mount, also after a role switch |
| SEC3 | Missing or not-owned resource → 404 | A missing, unknown or other employee's resource shows the same not-found state; nothing reveals that it exists |
| SEC4 | Ownership | Orders have `createdBy`; viewer and operator list and open only their own; admin sees all |
| SEC5 | API enforcement | Mock handlers answer 401 (no or invalid token), 403 (role below the operation) and 404 (missing or not owned); a 404 on a detail query shows the not-found screen, a 403 redirects home, neither shows a toast |
| SEC6 | URL id validation | Ids that are not positive integers → 404 without a request |

---

## 31. Implementation plan and definition of done

Each phase is done only when **`npm run check:all`, `npm run build:all` and `npm run test:all`** (in `platform/`) are green (plus `npm run e2e` from Phase 9), the phase's acceptance criteria hold, and §34 is updated.

| Phase | Scope | Done when |
|---|---|---|
| 0 | Repositories and tooling: Biome, cspell, husky, four empty apps with async bootstrap, Rsbuild + MF config, `platform` scripts | `npm run dev:all` serves the four apps; host imports a trivial export from `shared/constants`; all checks green |
| 1 | `shared` foundations: theme, `App*` wrappers (S1), `StoreHelper`, stores, i18n (S6), Logger, types | Host renders an `AppButton` from `shared/components` with translated text |
| 2 | `shared/fetch` (S2) + host `ConfigureApp` + MSW in host + `shared.handlers` | A host call to `RetrieveApplicationData` succeeds through the full handler chain; fetch unit tests green |
| 3 | Host router, layout, guards, error screens (H1, H3) and `catalog` skeleton (`./shared`, `Paths`, `module.catalog.ts`, empty `ProductListScreen`) | `/catalog` renders; F5 on `/catalog` works; killing catalog shows `RemoteUnavailableScreen` |
| 4 | Navigation + menu (S3, H4) + `orders` skeleton | Menu shows both remotes; cross-remote navigation works; contract tests green |
| 5 | Session and roles (H2, H5) | Role selection, role-based menu and actions, language switch |
| 6 | Catalog features C1–C5 | All catalog acceptance criteria; mapper, hook and screen tests |
| 7 | Orders features O1–O4 | All orders acceptance criteria; tests |
| 8 | Modals, drawers, toasts, loader polish (S4, S5); unsaved-changes guard | Guard blocks navigation with unsaved changes; focus management verified |
| 9 | Version check (H6); single-origin Node preview; Playwright E2E + axe | `npm run preview` serves the four builds; `npm run e2e` green |
| 10 | CI workflow, standalone mode for both remotes, final README pass | CI green on a clean clone; README matches the code |

---

## 32. Architecture decision records

| ADR | Decision | Alternatives | Rationale |
|---|---|---|---|
| 001 | Module Federation 2.0 on Rsbuild (Rspack) | Webpack 5 MF; Vite plus a federation plugin; single-spa; iframes | Webpack-compatible API with much faster builds, working HMR, first-class MF 2.0 support |
| 002 | Pure host that exposes nothing | Host that also exposes modules | Clear ownership: the host composes, remotes provide; no circular federation |
| 003 | `shared` as a **remote**, not an npm package | Publishing a UI/fetch library | One deploy updates every consumer; no republishing of four apps for a fix. Cost: backward compatibility discipline (§27.5) |
| 004 | Hybrid routes: relative segments declared by remotes, absolute paths composed by the host; absolute paths for the menu | Remotes declaring absolute routes; nested routers per remote | Remotes stay mount-point agnostic; deep links and F5 work in dev, prod and standalone; the menu can match `pathname` directly |
| 005 | Flat segments plus query-string ids (`product-detail?productId=`) | Nested params (`products/:id/edit`) | Matches the reference architecture; simple relative segment lists and `relatedPaths` |
| 006 | Types through workspace packages (`@acme/<app>` `exports` + `declare module`) | MF `dts` type download | Deterministic type-checking in CI without running remotes; `dts` remains the polyrepo option |
| 007 | One `FetchProvider` with global handlers + one hook per endpoint on TanStack Query | Calling `useQuery` directly in screens; a generic `useApi(path)` | Mirrors the reference fetch architecture: global concerns in one place, endpoints discoverable and testable one by one |
| 008 | Singletons declared once in the root `package.json` | Per-app shared versions | Version drift is impossible inside the monorepo |
| 009 | Mock session instead of OIDC | Keycloak plus `oidc-client-ts` | Keeps the showcase self-contained; OIDC kept as an optional phase with a small, isolated change |
| 010 | Parallel remote loading with `allSettled` and a timeout | Sequential loading | Faster boot; one slow or broken remote does not block the others |
| 011 | Update prompt instead of an automatic reload | `location.reload()` on version change | Never lose unsaved work |
| 012 | Biome only | ESLint + Prettier | One fast tool, one config, matching the reference projects |
| 013 | Polyrepo: `shared`, `catalog`, `orders`, `host` and `platform` as sibling repositories, npm with exact pins, MF `dts` types synced by `platform/scripts/syncTypes.mjs` | The pnpm/Turborepo monorepo | Each app builds, tests and deploys on its own, as in production. Supersedes ADR-006 (types) and ADR-008 (singletons are pinned per repo and checked by `platform` `check:singletons`) |
| 014 | No Docker: Node static preview server (`platform/preview/server.mjs`), used locally and by Playwright; production uses any static server with the §27.3 rules | A Docker/nginx preview image | The user ruled out Docker; the Node server reproduces the single-origin topology (host at `/`, remotes under `/mfe/<app>/`, SPA fallback, cache headers) |
| 015 | Route access by `minRole` per `AppScreen`, enforced once by the host's protected route with a redirect home; unknown segments under a loaded boundary fall through to the host's global 404 | `AppEmptyState` permission screens per route; a catch-all per boundary | One place to enforce; a disallowed role never runs the screen or its data hooks; deep links cannot reach forbidden screens; one 404 mechanism |
| 016 | Resource access: order ownership (`createdBy`), the same 404 for "missing" and "not yours", and the mock API enforcing 401/403/404 from a mock token `mock.<employeeId>.<role>` | Client-only checks; 403 for not-owned resources | Client guards are UX; the API is the boundary. A uniform 404 does not disclose other users' resources |
| 017 | GitHub Pages, one site per app repository on one origin. Only the host takes a base path (`PUBLIC_BASE_PATH`, default `/`: assets, router `basename`, MSW worker, host manifest); remotes keep `assetPrefix: "auto"`. `404.html` = `index.html` for deep links. The published build keeps the MSW mock API (`PUBLIC_API_MOCKS=true`, set explicitly by `deploy.yml`) | A custom domain with a single static server; a hash router; a backend for the demo | Free public hosting without CORS; deep links and F5 keep working; dev, local preview and E2E unchanged because every default stays `/` |
| 018 | Dark mode: Light / Dark / System (default System) in localStorage (`COLOR_SCHEME_STORAGE_KEY`), one `MantineProvider` so host and remotes switch together; theme menu in the header; scheme-aware text tokens in the CSS variables resolver (light: dimmed and placeholder gray 7, tinted text shade 9; dark: `#a3a3a3`, tinted text shade 2), `primaryShade { light: 8, dark: 7 }`; no-flash boot script `host/public/colorScheme.js` (external, CSP allows no inline script), `color-scheme` and `theme-color` | An inverted theme; a `variantColorResolver` with fixed shades; an inline `ColorSchemeScript` | Designed for both schemes with measured contrast (axe `color-contrast` zero in both, scenario 16); tinted text shade 3 measured 4.15:1 on striped rows, so shade 2. Design fixes (1.4.1): unchecked radio outlines use `--app-radio-border` (light gray 6, dark dark 2; Mantine's gray 4 / dark 4 measured 1.49:1 / 1.35:1 against the card, below WCAG 1.4.11), timeline bullets are filled with the card surface in dark and the current step with the primary color (`--app-timeline-bullet`, `--app-timeline-current-bullet`), the open theme menu is part of the axe scan (scenario 16) and outlines are measured by scenario 17 |
| 019 | Published CSP as a `<meta http-equiv="Content-Security-Policy">` in the host `index.html`, generated per environment by `host/config/rsbuild/contentSecurityPolicy.ts` (production/Pages: same origin only; dev: plus the remotes' dev servers and HMR sockets). Absolute site URLs (canonical, Open Graph) derive from `PUBLIC_SITE_URL` | HTTP headers (GitHub Pages cannot send them); a hand-written static meta | The only CSP Pages can carry; one source for dev, preview and Pages. A `<meta>` policy ignores `frame-ancestors`, `report-uri` and `sandbox`: the published demo has no clickjacking protection, which is accepted and not worked around; the Node preview still sends `frame-ancestors 'none'` as a header |

---

## 33. Glossary

| Term | Meaning |
|---|---|
| **Host** | The app that boots the page and composes remotes (`host`) |
| **Remote** | An app whose modules are loaded at runtime by others (`shared`, `catalog`, `orders`) |
| **Boundary** | URL prefix owned by a feature remote (`/catalog`, `/orders`) |
| **Segment** | A relative route path declared by a remote (`product-detail`; `""` = home) |
| **Hybrid routes** | Relative segments for routing plus absolute paths for the menu and cross-links |
| **Exposed module** | A module a remote publishes through federation (`./shared`, `./fetch`) |
| **Singleton** | A shared dependency guaranteed to have one instance per page |
| **Namespace (fetch)** | A named API configuration registered by `FetchProvider` (`acmeApi`) |
| **Endpoint hook** | A hook wrapping one RPC operation (`useRetrieveProducts`) |
| **Helper (screen)** | The `useXHelper` hook that orchestrates a screen |
| **Block** | A section component of a screen (`*.block.tsx`) |

---

## 34. Implementation status and changelog

> **Agents update this section at the end of every phase.**

### Status

| Phase | Status | Notes |
|---|---|---|
| 0 — Repositories and tooling | ☑ Done | Five sibling repositories (ADR-013): Biome, cspell (+ `pt-PT` dictionary for `i18n.pt.ts`), husky + lint-staged and CI per repo, four apps with async bootstrap and MF config. `npm run dev:all` serves 3000–3003; the host imports `shared/constants`. |
| 1 — Shared foundations | ☑ Done | `AppThemeProvider` + theme, `App*` wrappers (plus `AppTitle`, `AppStack`, `AppGroup`, `AppSimpleGrid`, `AppNumberInput`, so remotes never import Mantine), `AppTable` with stacked cards below `sm`, `StoreHelper`, stores, i18n instance + `registerNamespace`, `Logger`, formatters, federation and API types, shared test utilities. |
| 2 — Fetch layer | ☑ Done | `shared/fetch` (registry, `executeRequest`, `FetchProvider`, `useFetchQuery`, `useFetchMutation`, `toRpcPath`, `prepareApiRequest`), error-toast helpers, `useToast`, `QueryState`, MSW helpers (`rpcHandler`, `mockResponse`, `mockError`, `createMockWorker`, `?mockError=`) and `sharedHandlers`; host `envConfigs` (zod), MSW worker, `ConfigureApp`. |
| 3 — Host router and catalog skeleton | ☑ Done | Remote registry with runtime contract check, parallel `allSettled` loading with timeout, `buildAppRoutes`, error boundaries and screens with one-time chunk reload, catalog skeleton. |
| 4 — Navigation, menu, orders skeleton | ☑ Done | `NavigationHelper`, `resolvePath`, `shouldBreakNavigation`, `useNavigation`, `joinPaths`; lateral menu composition with unique-id validation; menu contract tests for both remotes. |
| 5 — Session and roles | ☑ Done | Mock session bootstrap, `SessionGate`, `AuthenticatedRootLayout`, `SelectRoleScreen`, profile menu (language and role switch), role helpers, language preference. |
| 6 — Catalog features | ☑ Done | C1–C5 with mappers, model, endpoint hooks, store, handlers and screen tests; confirm modal and unsaved-changes guard pulled forward. |
| 7 — Orders features | ☑ Done | O1 list (status and `productId` filters, pagination), O2 detail with timeline, O3 create from `?productId=` (orders' own product-summary call to the catalog endpoint), O4 status changes (valid transitions only). |
| 8 — UI polish and guards | ☑ Done | Generic, confirm and error modals, generic drawer (`useModal`, `useDrawer`), toasts, global loader, focus trap and restore (`useRestoreFocus`), unsaved-changes guard; focus tests. |
| 9 — Version check, preview, E2E | ☑ Done | `dist/manifest.json` per app (`generateManifest.mjs`), version check with update toast, Node single-origin preview (ADR-014), Playwright E2E + axe. |
| 10 — CI, standalone, final pass | ☑ Done | `ci.yml` per app repo and `platform/.github/workflows/e2e.yml`; standalone mode for both remotes (`shared/standalone`, `npm run dev:standalone`); README pass. |
| Security — route and resource access | ☑ Done | §12.5 rules, §29, §30.5 (SEC1–SEC6), ADR-015 and ADR-016: `minRole` per `AppScreen` with a host redirect, global 404 for unknown segments, `ResourceGuard` + `NotFoundState`, order ownership, mock API 401/403/404, URL id validation; unit tests and E2E scenarios 11–14 (§24.4). |
| Performance — optimistic updates, screen chunks, reference cache | ☑ Done | `applyOptimisticUpdate` (`shared/fetch`): `useUpdateProduct` and `useUpdateOrderStatus` update detail and cached list pages before the request, roll back on error, invalidate both when settled; one lazy chunk per screen (direct dynamic imports, no `@screens` barrel in the route modules); `REFERENCE_DATA_STALE_TIME_MS` (30 min) on `useRetrieveApplicationData`. |
| Public showcase — GitHub Pages | ☑ Done | ADR-017, §27.6: `PUBLIC_BASE_PATH` for the host (assets, router `basename`, MSW worker, host manifest); `404.html` fallback; `deploy.yml` per app repository; real repository names (`BrunoFAC/mfe-showcase-*`) in every workflow; `npm run e2e:pages` smoke; showcase README, MIT `LICENSE` and screenshot per repository; specification moved to `platform/docs/README.md`; demo-security note on the role screen; Inter bundled (`@fontsource/inter`). |
| Dark mode | ☑ Done | ADR-018: Light/Dark/System with System by default, persisted; `AppColorSchemeMenu` in the header; scheme-aware dimmed, placeholder and tinted-variant tokens; primary shade 7 in dark; no-flash boot script; standalone applies the stored scheme before rendering; unit tests, E2E 15 (persists, applied at DOMContentLoaded) and 16 (axe `color-contrast` in both schemes); light and dark README screenshots; radio outlines at 3:1 in both schemes (E2E 17), timeline bullets on the card surface in dark, theme menu in the axe scan. |
| Pre-publication hardening | ☑ Done | ADR-019: CSP `<meta>` in the host page (same origin only on Pages), E2E 18 and the Pages smoke assert zero CSP violations; `.github/dependabot.yml` (npm and GitHub Actions, weekly) in every repository; description, canonical, Open Graph and `twitter:card` from `PUBLIC_SITE_URL` with `og-image.png` in `host/public`; `<title>` and `<html lang>` from the host i18n default; `DECISION:` markers replace the former decision markers. |Legend: ☐ not started · ◐ in progress · ☑ done (all checks green)

### Environment notes

- **Node 24.22.1** is used locally (the README targets 22 LTS; 24 is what the reference machine has). `engines.node` is `>=22`; CI uses Node 22.
- **npm with exact pins** per repository (ADR-013); repo-wide commands run from `platform/`: `npm run check:all`, `npm run build:all`, `npm run test:all`, `npm run e2e`, `npm run preview`.
- The reference network intercepts TLS: run installs (and `playwright install`) with `NODE_USE_SYSTEM_CA=1`, so Node trusts the Windows certificate store.
- **Dev servers compile everything up front** (`dev.lazyCompilation: false` in shared, catalog and orders): with Rsbuild's default lazy compilation the first visit to each screen waited 6.5–15 s for an on-demand compile.
- IPv6 loopback (`::1`) is unreachable on the reference host, so dev servers bind to `127.0.0.1`; URLs stay `http://localhost:<port>`.
- The only preview is `npm run preview` (`preview/server.mjs`, ADR-014).

### Version adaptations

- The latest majors on npm are newer than the README targets (React Router 8, Mantine 9, MSW 3, TypeScript 7). The majors named by the README and the brief are pinned: React Router 7, Mantine 8, MSW 2, TypeScript 5. Everything else is latest stable: Rsbuild 2, `@module-federation/rsbuild-plugin` 2.9, Biome 2.6, Vitest 5, Zod 4, i18next 27, react-i18next 18, `@hookform/resolvers` 7, jsdom 31, cspell 10, lint-staged 17, Playwright 1.66.
- Biome 2.6 reports `linter.rules.recommended` as deprecated (info only); it is kept as written in §25.
- Module Federation types come from the plugin's `dts` generation (`@mf-types/`, synced by `npm run types:sync`) instead of workspace packages (ADR-013 supersedes ADR-006).

### Last verification

| Command (in `platform/`) | Result | Date |
|---|---|---|
| `npm run check:all` | ✅ exit 0 (singletons + check in shared, catalog, orders, host) | 2026-12-24 |
| `npm run build:all` | ✅ exit 0 | 2026-12-24 |
| `npm run test:all` | ✅ exit 0: shared 213, catalog 128, orders 114, host 78 tests | 2026-12-24 |
| `npm run e2e` | ✅ exit 0: 22 passed (scenarios 15–18 included) | 2026-12-24 |
| `npm run e2e:pages` | ✅ exit 0: 2 passed (Pages layout smoke, CSP meta, OG URLs, zero CSP violations) | 2026-12-24 |

### Open decisions

| File:line | Assumption |
|---|---|
| `shared/tsconfig.json:2` | `shared` source uses relative imports only (no `@x` aliases), because consumers run its source in their tests. |
| `shared/src/fetch/fetch.types.ts:38` | `data` is the raw input DTO; `executeRequest` wraps it in the `{ data }` envelope. |
| `shared/src/i18n/languagePreference.ts:6` | The language preference (not sensitive) is kept in `localStorage`. |
| `shared/src/store/sessionToken.ts:12` | The mock token is a readable `mock.<employeeId>.<role>`, re-issued on every role change; a real backend issues signed tokens. |
| `shared/src/standalone/mountStandaloneRemote.tsx:21` | Standalone mode signs in the mock employee with a fixed role (operator) instead of role selection. |
| `shared/config/rsbuild/serverConfig.ts:10`, `catalog/config/rsbuild/serverConfig.ts:10`, `orders/config/rsbuild/serverConfig.ts:10`, `host/config/rsbuild/serverConfig.ts:10` | Dev servers bind to `127.0.0.1` because `::1` is unreachable on the reference host. |
| `host/config/rsbuild/basePath.ts:1` | Only the host takes a base path; the remotes keep `assetPrefix: "auto"`, which already resolves from the site that serves them. The published demo keeps the MSW mock API through the existing `PUBLIC_API_MOCKS` (default `true`), set explicitly in `deploy.yml` (ADR-017). |
| `shared/src/fetch/applyOptimisticUpdate.ts:6` | Only updates are optimistic; creating a product or order stays pessimistic (server-side pagination, id generated by the backend). |
| `shared/src/theme/colorScheme.ts:4` | The color scheme choice (not sensitive) is kept in `localStorage` (`acme.colorScheme`), like the language; `host/public/colorScheme.js` repeats the key, checked by a host test. |
| `platform/preview/server.mjs:1` | The Node server is the only preview, locally and in Playwright; production uses any static server with the §27.3 rules (ADR-014). |
| `host/config/rsbuild/contentSecurityPolicy.ts:17` | GitHub Pages sends no headers, so the published CSP is a `<meta>`; `frame-ancestors` is ignored there and not worked around (ADR-019). Mantine needs `style-src 'unsafe-inline'`. |
| `host/config/rsbuild/siteUrl.ts:9` | Without `PUBLIC_SITE_URL` (dev, local preview, E2E) the absolute URLs point at the local host origin; only the Pages build sets the public URL. |

### Changelog

- **1.5.0 (Pre-publication hardening)**: CSP `<meta>` for the published host (ADR-019; no CSP violations asserted in `e2e` scenario 18 and the `e2e:pages` smoke), Dependabot in all five repositories (npm and GitHub Actions, weekly), description/canonical/Open Graph/`twitter:card` built from `PUBLIC_SITE_URL` (`og-image.png`), `<title>`/`<html lang>` from the host i18n default (`app.title`, `app.description`), `DECISION:` markers instead of the former decision markers, `assetPrefix: "auto"` confirmed with Rsbuild 2, `npm audit`: 0 vulnerabilities in every repository.
- **1.4.1 (Dark mode design fixes)**: unchecked radio outlines at 3:1 against the card in both schemes (`--app-radio-border`: light gray 6, dark dark 2; E2E 17), timeline bullets filled with the card surface in dark and the current step in the primary color, open theme menu added to the axe scan (scenario 16).
- **1.4.0 (Dark mode)**: Light/Dark/System theme (ADR-018), theme menu in the header, scheme-aware contrast tokens measured with axe in both schemes, no-flash boot script, `color-scheme`/`theme-color`, E2E scenarios 15–16, light and dark README screenshots.
- **1.3.2 (Dev)**: `dev.lazyCompilation: false` in shared, catalog and orders. Rsbuild 2 enables lazy compilation for single-entry apps, so each screen compiled on its first request in dev (6.5–15 s per first visit); measured cold after the change: 0.8–0.9 s per page, initial compile unchanged (6.5–6.8 s per remote).
- **1.3.1 (UI)**: small-screen table cards align their label/value pairs (vertical table, fixed row height); shape-matched loading skeletons: `AppTableSkeleton` (stacked cards below `sm`) for the lists, `AppCardSkeleton` for detail, edit and create screens (`QueryState` `skeleton` prop).
- **1.3.0 (Public showcase)**: GitHub Pages deployment per app repository (ADR-017, §27.6): host base path, `404.html` fallback, MSW worker under the base path, `deploy.yml`, real repository names, Pages-layout smoke (`npm run e2e:pages`); showcase READMEs with screenshot, MIT licenses, specification moved to `platform/docs/README.md`; demo-security note on the role screen; Inter bundled with the app.
- **1.2.0 (Performance)**: optimistic updates with rollback for product edit and order status (`applyOptimisticUpdate`, `shared/fetch`), tests that fail without them; one JS chunk per screen in catalog and orders (direct dynamic imports); 30-minute `staleTime` for reference data (categories, statuses, roles).
- **1.1.1 (Follow-up)**: removed `platform/infra/` and the container preview script (ADR-014: Node preview only, any static server in production); unknown segments under a loaded boundary use the global 404 (per-boundary catch-all removed, pinned by a test that fails without it); README rewritten for npm and the `platform` scripts (the earlier pnpm/Turborepo monorepo is history, ADR-013).
- **1.1.0 (Security)**: route and resource access rules: `minRole` redirect, 404 for unknown segments, `ResourceGuard`/`NotFoundState`, order ownership, mock API 401/403/404, URL id validation, E2E scenarios 11–14.
- **1.0.0 (Phase 10)**: CI workflows (per repo + platform e2e), standalone mode for both remotes, README pass.
- **0.10.0 (Phase 9)**: version check with update toast, Node single-origin preview, Playwright E2E + axe.
- **0.9.0 (Phase 8)**: modals, drawers, toasts, global loader, focus management.
- **0.8.0 (Phase 7)**: orders features O1–O4; polyrepo split with npm exact pins and MF `dts` types (ADR-013).
- **0.7.0 (Phase 6)**: catalog features C1–C5, confirm modal, unsaved-changes guard, permission gate.
- **0.6.0 (Phase 5)**: mock session, role selection, profile menu (language and role switch), role helpers.
- **0.5.0 (Phase 4)**: navigation (hybrid routes, middlewares, unloaded-remote guard), lateral menu composition, orders skeleton, menu contract tests.
- **0.4.0 (Phase 3)**: federated router (parallel load, timeout, isolation), layouts, error boundaries and screens, catalog skeleton.
- **0.3.0 (Phase 2)**: fetch layer (TanStack Query), error toasts, `QueryState`, MSW mock API with shared handlers, host `ConfigureApp`.
- **0.2.0 (Phase 1)**: shared foundations: theme, `App*` wrappers, stores, i18n, Logger, formatters, types, test utilities.
- **0.1.0 (Phase 0)**: monorepo, tooling and four empty federated apps.
- **0.0.0**: README created: architecture, conventions, fetch layer, hybrid routes, plan.