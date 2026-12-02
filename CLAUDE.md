# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**Read `AGENTS.md` first.** It holds the product context, the privacy rules, the contracts with the processor and the web, and the open decisions. This file only adds Claude Code specifics and does not repeat them.

## Status

API of Indudex, created on 2026-12-02 from the Hono starter that `indudex-scrapper` carried since it was named `indudex-api` (`001-service`): `GET /health`, `GET /openapi.json`, CORS for the web's origins, Dockerfile and `docker-compose.yml` with the web. It serves no data yet: the published dataset is `002-published-dataset` on (`features/README.md`). Update this file as real architecture emerges.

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
docker compose up --build   # API on :4000 + web on :3000 (expects ../indudex-web)
```

Before calling a change done, run what CI runs: `pnpm lint && pnpm format:check && pnpm typecheck && pnpm test:run && pnpm build`.

TypeScript config is split: `tsconfig.json` type-checks everything and emits nothing; `tsconfig.build.json` extends it and compiles only `src/` (excluding `*.test.ts`) into `dist/`.

Tests live next to the code they test (`src/**/*.test.ts`). Test routes with `app.request(...)` on the app from `src/app.ts`; never start a server in tests.

pnpm is pinned via `packageManager` in `package.json`. Node 25+ no longer bundles corepack, so pnpm is installed globally with `npm i -g pnpm`. Never use `npm install` here: it would create a `package-lock.json` next to `pnpm-lock.yaml`.

Tooling (the same as indudex-scrapper's):

- **Linter: oxlint** (`.oxlintrc.json`), not ESLint: typescript-eslint does not support TypeScript 7. oxlint has no type-aware rules; `pnpm typecheck` covers types.
- **Prettier** with default options, the same style as the other two repos.
- **Pre-commit hook** (husky + lint-staged, config in `package.json`): oxlint and Prettier on staged files. Never bypass it with `--no-verify`.
- **CI** (`.github/workflows/ci.yml`): lint, format check, typecheck, tests and build on every push to `main` and every PR. Node version from `.nvmrc`, pnpm from `packageManager`.
- **Docker**: `Dockerfile` builds `dist/` and runs it with production dependencies only. `docker-compose.yml` runs the API and indudex-web (cloned next to this repo) together. Env vars: see `.env.example` (`PORT`, `CORS_ORIGIN`).

## Stack

- Node 26, **TypeScript 7** (strict, ESM / `NodeNext`, `verbatimModuleSyntax`), `tsx` for development. `tsx` and Vitest strip types without checking them: run `pnpm typecheck`.
- Hono 4 served by `@hono/node-server`.
- Zod 4 + `@hono/zod-openapi` 1. Import `z` from `@hono/zod-openapi` (it adds `.openapi()`), not from `zod`. `src/app.ts` is an `OpenAPIHono` app: routes are `createRoute` + `app.openapi(...)`, schemas are named with `.openapi('Name')` so they land in `components.schemas`, and `app.doc31('/openapi.json', ...)` serves the spec. Current routes: `GET /health`, `GET /openapi.json`.
- Vitest 5 (`vitest.config.ts`, Node environment).

## Intended structure

Feature-first (rules in `AGENTS.md`, "Features"). Adjust here when it changes:

```
features/NNN-<feature>/   # spec.md, plan.md, tasks.md; features/README.md is the index
src/
  index.ts            # starts the server (PORT, default 4000)
  app.ts              # the OpenAPIHono app: CORS, routes, /openapi.json
  features/<feature>/ # one folder per feature, e.g. published-dataset/
  shared/             # used by two or more features, e.g. the copy of the published dataset's schemas
```

## Legacy and sibling reference

- `indudex-scrapper`: `src/shared/schemas/published/` (the dataset's schemas), `src/shared/storage/published-dataset.ts` (how a version and `current.json` are written), `features/010-publication/spec.md` (every file of a version).
- Legacy `JustJans/indudex`: `packages/published-data` (the shape the old web read), `web/app/features/search/usePile.ts` and `app/lib/shards.ts` (which files the browser asked for).
