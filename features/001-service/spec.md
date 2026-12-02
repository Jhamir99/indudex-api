# Spec: Service

Status: done (2026-12-02). Moved from indudex-scrapper, where it had been the starter since that repo was named `indudex-api`.

## Context and goal

The API needs a running service before it serves any data: an HTTP app that describes itself in OpenAPI, lets the web's origins call it from the browser, and runs in Docker beside the web.

**Goal:** the service shell every later feature adds routes to.

## What it covers

- **FR-1** `GET /health` answers `{ "status": "ok" }` (also the Docker health check).
- **FR-2** `GET /openapi.json` serves the OpenAPI 3.1 spec of every route, with named schemas in `components.schemas`; indudex-web generates its client from it.
- **FR-3** CORS allows only `GET`, and only from the origins in `CORS_ORIGIN` (comma-separated, default `http://localhost:3000`).
- **FR-4** `PORT` (default 4000); `Dockerfile` runs `dist/` with production dependencies only; `docker-compose.yml` runs the API and indudex-web (cloned next to this repo) together.
- **FR-5** Tooling and CI as in indudex-scrapper: TypeScript 7, oxlint, Prettier, Vitest, husky + lint-staged, GitHub Actions.

_Acceptance:_ `src/app.test.ts` (health, CORS allowed and refused, the OpenAPI spec), and `pnpm lint && pnpm format:check && pnpm typecheck && pnpm test:run && pnpm build` green.
