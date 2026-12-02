# Indudex API

API of [Indudex](https://indudex.com/), a free, public job portal for engineers and technicians in Europe.

It serves, read-only, the dataset that [indudex-scrapper](https://github.com/Jhamir99/indudex-scrapper)'s processor publishes, to [indudex-web](https://github.com/Jhamir99/indudex-web). The browser downloads only the parts of the pile a search names and filters them itself.

- **Nothing about users.** No accounts, no cookies, no tracking; only `GET` routes, and the profile never reaches it.
- **Described by OpenAPI** at `/openapi.json`, from which the web generates its client.

This is part of a rewrite of [JustJans/indudex](https://github.com/JustJans/indudex), split into a scrapper, this API and a frontend.

> Status: the service shell (`/health`, `/openapi.json`, CORS, Docker) the published dataset (`/pile`, `/pile/status`, `/pile/{version}/…`) and its catalogues (`/pile/{version}/catalogues/…`). The rest is specified feature by feature in [`features/`](features/README.md).

## Running it

Requires Node 26 (see `.nvmrc`) and pnpm (`npm i -g pnpm`).

```bash
pnpm install
cp .env.example .env   # PORT, CORS_ORIGIN, PUBLISHED_DIR
pnpm dev               # http://localhost:4000/health
```

| Command                     | What it does                    |
| --------------------------- | ------------------------------- |
| `pnpm build` / `pnpm start` | Compile to `dist/` and run it   |
| `pnpm lint` / `pnpm format` | oxlint / Prettier               |
| `pnpm typecheck`            | `tsc` over source and config    |
| `pnpm test:run`             | Unit tests (Vitest)             |
| `pnpm schemas:check`        | Schemas equal to the scrapper's |

A pre-commit hook lints and formats staged files, and CI runs all checks on every push and pull request.

### With Docker

`docker-compose.yml` runs the API and [indudex-web](https://github.com/Jhamir99/indudex-web) together. Clone both repos side by side, then:

```bash
docker compose up --build   # API on :4000, web on :3000
```

Set `WEB_ORIGIN` and `PUBLIC_API_URL` (for example in a `.env` file) for a real domain.

## Licence

Source-available, not open source: you may read the code, but not run, copy or build on it. See [LICENSE](LICENSE). Third-party data (ESCO, GeoNames, job adverts) keeps its own terms.
