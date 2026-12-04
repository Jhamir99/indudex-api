# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**Read `AGENTS.md` first.** It holds the product context, the privacy rules, the contracts with the processor and the web, and the open decisions. This file only adds Claude Code specifics and does not repeat them.

## Status

API of Indudex, created on 2026-12-02 from the Hono starter that `indudex-scrapper` carried since it was named `indudex-api` (`001-service`): `GET /health`, `GET /openapi.json`, CORS for the web's origins, Dockerfile and `docker-compose.yml` with the web. `002-published-dataset` serves indudex-scrapper's published dataset read-only (`/pile`, `/pile/status`, `/pile/{version}/…`), and `003-catalogues` each version's catalogues (`/pile/{version}/catalogues/{file}`: the seven positional ones, and since `004-cv-titles` `family-titles.json`, the job titles the web's CV reader reads, keyed by family id), and since `005-company-directory` `activities.json`; `005` also serves the web's Index: the directory, each country's register companies and the cards by file; features in `features/README.md`. Update this file as real architecture emerges.

## Core conventions

Full rules are in `AGENTS.md`. The ones to keep in mind on every change:

- Code, comments and docs in English.
- Simple code, descriptive names, comments only where they add something.
- Read `MEMORY.md` at the start of a task and update it at the end (see "Memory" in `AGENTS.md`).

## Commands

```bash
pnpm install
pnpm dev        # tsx watch src/index.ts (http://localhost:4000)
pnpm build      # tsc -p tsconfig.build.json → dist/ (src only, no tests)
pnpm start      # node dist/index.js
pnpm typecheck  # tsc --noEmit over src and config files
pnpm test       # vitest in watch mode
pnpm test:run   # vitest once (use this to verify a change)
pnpm vitest run src/app.test.ts   # a single test file
pnpm lint       # oxlint --deny-warnings
pnpm format     # prettier --write .   (format:check in CI)
pnpm schemas:check   # the copies in src/shared/published/ and src/shared/catalogues/ against ../indudex-scrapper (or SCRAPPER_DIR); CI checks out the scrapper for it. Both copies are in .prettierignore: never format them
PUBLISHED_DIR=<folder> pnpm dev   # serve another dataset (default published/ at the repo root, git-ignored)
docker compose up --build   # API on :4000 + web on :3000 (expects ../indudex-web)
```

Before calling a change done, run what CI runs: `pnpm lint && pnpm format:check && pnpm typecheck && pnpm test:run && pnpm build && pnpm schemas:check`. Run them one by one or with `&&` and no pipe: `pnpm lint | tail` hides a failure.

TypeScript config is split: `tsconfig.json` type-checks everything and emits nothing; `tsconfig.build.json` extends it and compiles only `src/` (excluding `*.test.ts` and the tests' helpers `test-*.ts`) into `dist/`.

Tests live next to the code they test (`src/**/*.test.ts`). Test routes with `createApp({ dataset, log })` from `src/app.ts` and `app.request(...)`; never start a server in tests. `src/shared/dataset/test-dataset.ts` writes a small dataset into a temporary folder.

pnpm is pinned via `packageManager` in `package.json`. Node 25+ no longer bundles corepack, so pnpm is installed globally with `npm i -g pnpm`. Never use `npm install` here: it would create a `package-lock.json` next to `pnpm-lock.yaml`.

Tooling (the same as indudex-scrapper's):

- **Linter: oxlint** (`.oxlintrc.json`), not ESLint: typescript-eslint does not support TypeScript 7. oxlint has no type-aware rules; `pnpm typecheck` covers types.
- **Prettier** with default options, the same style as the other two repos.
- **Pre-commit hook** (husky + lint-staged, config in `package.json`): oxlint and Prettier on staged files. Never bypass it with `--no-verify`.
- **CI** (`.github/workflows/ci.yml`): lint, format check, typecheck, tests and build on every push to `main` and every PR; a second job checks out indudex-scrapper and runs `pnpm schemas:check`. Node version from `.nvmrc`, pnpm from `packageManager`.
- **Docker**: `Dockerfile` builds `dist/` and runs it with production dependencies only. `docker-compose.yml` runs the API and indudex-web (cloned next to this repo) together. It mounts the processor's `published/` read-only (`PUBLISHED_DIR_HOST`, default `../indudex-scrapper/published`). Env vars: see `.env.example` (`PORT`, `CORS_ORIGIN`, `PUBLISHED_DIR`, `PUBLISHED_DIR_HOST`).

## Stack

- Node 26, **TypeScript 7** (strict, ESM / `NodeNext`, `verbatimModuleSyntax`), `tsx` for development. `tsx` and Vitest strip types without checking them: run `pnpm typecheck`.
- Hono 4 served by `@hono/node-server`.
- Zod 4 + `@hono/zod-openapi` 1. Import `z` from `@hono/zod-openapi` (it adds `.openapi()`), not from `zod`. `src/app.ts` is an `OpenAPIHono` app: routes are `createRoute` + `app.openapi(...)`, schemas are named with `.openapi('Name')` so they land in `components.schemas`, and `app.doc31('/openapi.json', ...)` serves the spec. Current routes: `GET /health`, `GET /openapi.json`, `GET /pile`, `GET /pile/status`, `GET /pile/{version}/{index,places,regions,today}.json`, `GET /pile/{version}/offers/{file}`, `GET /pile/{version}/words/{file}`, `GET /pile/{version}/catalogues/{file}`, `GET /pile/{version}/companies.json`, `GET /pile/{version}/companies/{file}`, `GET /pile/{version}/cards/{file}`. A parameter followed by text in a path (`{name}.json`) does not work: Hono reads it as one parameter named `name.json`; use the whole file name as the parameter. A published file is streamed as stored, never parsed: `storedJson` (`src/shared/dataset/answers.ts`) types its bytes as the route's JSON, because @hono/zod-openapi accepts only `c.json`'s typed answers (the one cast). A route's parameters that fail their pattern answer 404 through the sub-app's `defaultHook`.
- Vitest 5 (`vitest.config.ts`, Node environment).

## Intended structure

Feature-first (rules in `AGENTS.md`, "Features"). Adjust here when it changes:

```
features/NNN-<feature>/   # spec.md, plan.md, tasks.md; features/README.md is the index
src/
  index.ts            # starts the server (PORT, default 4000) over PUBLISHED_DIR
  app.ts              # createApp({ dataset, log }): request log, CORS, compress, health, the pile's routes, /openapi.json
  bin/schemas-check.ts   # pnpm schemas:check
  features/published-dataset/   # 002: routes.ts (pileRoutes), file-names.ts (offers and words names)
  shared/dataset/     # what the routes to a version's files share: dataset-folder.ts (DatasetFolder, the only reader
                      # of the folder), pointer.ts (current.json, checked every 10 s), answers.ts (ApiError, cache rules,
                      # storedJson, failure), version-file.ts (versionFile, storedFile), parameters.ts (VersionParameter,
                      # notFoundOnBadParameters), test-dataset.ts
  features/catalogues/      # 003, 004 and 005: routes.ts (catalogueRoutes, CATALOGUE_FILES: nine, activities.json since 005, family-titles.json last)
  features/company-directory/  # 005: routes.ts (companyRoutes: companies.json, companies/<cc>.json, cards/<n>.json 0-511), file-names.ts
  features/offer-detail/       # 006: routes.ts (offerRoutes: lookup/<n>.json 0-4095, the offers by id and the gone ones), file-names.ts
  shared/catalogues/  # the copy of indudex-scrapper's src/shared/catalogues/{schemas,header}.ts, byte for byte
  shared/schemas-check.ts   # compareFolders, for pnpm schemas:check
  shared/published/   # the copy of indudex-scrapper's src/shared/schemas/published/ (offer, dataset, words), byte for byte
  shared/request-log.ts   # one JSON line per request: method, route pattern, status, ms
```

## Legacy and sibling reference

- `indudex-scrapper`: `src/shared/schemas/published/` (the dataset's schemas), `src/shared/storage/published-dataset.ts` (how a version and `current.json` are written), `features/010-publication/spec.md` (every file of a version).
- Legacy `JustJans/indudex`: `packages/published-data` (the shape the old web read), `web/app/features/search/usePile.ts` and `app/lib/shards.ts` (which files the browser asked for).
