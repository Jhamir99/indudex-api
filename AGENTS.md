# Indudex API — agent guide

## What this is

Indudex is a free, public job portal for **engineers and technicians in Europe**. It is made of four components in three repos:

| Component     | Kind                   | Runs                      | Repo                                 |
| ------------- | ---------------------- | ------------------------- | ------------------------------------ |
| **Scrapper**  | batch process          | host cron, hourly         | `indudex-scrapper` (sibling)         |
| **Processor** | batch process          | host cron, every 1 to 3 h | `indudex-scrapper` (second entry)    |
| **API**       | HTTP server, read-only | always on                 | `indudex-api` (this repo)            |
| **Web**       | Next.js                | always on                 | `indudex-web` (sibling of this repo) |

```
sources ──► SCRAPPER ──► store/ ──► PROCESSOR ──► published/<version>/ + current.json
                                                          │ (read-only)
                                                          ▼
                                                 API (this repo) ──HTTP/JSON (OpenAPI)──► WEB
```

- **The API only reads.** It serves the version of the published dataset that `published/current.json` names, and never writes to `published/`. In Docker it mounts that folder **read-only**. It never crawls, builds the pile, deduplicates or translates: that is `indudex-scrapper`'s.
- **The web talks only to the API.** The browser downloads the pile's files (shards, the newest offers, the word index) and filters them itself, so the profile never reaches a server.
- A database may replace the files later: the scrapper and processor write, the API only reads, and the boundaries stay the same. Keep all access to the dataset behind one small module so it can be swapped.

All of it is a rewrite of the monolith [`JustJans/indudex`](https://github.com/JustJans/indudex), whose web read the pile as static files. Use the legacy repo as the **behavioural reference**, not as code to copy.

## Memory

`MEMORY.md` (repo root) is the project's working memory: current state, decisions taken and mistakes to avoid.

- At the start of a task, read `MEMORY.md` to learn the state of the project and the decisions already taken.
- At the end of a task, update it: current state, important decisions (with their why) and mistakes to avoid. Do it in the same commit as the change.
- Keep it short (about 50 lines at most): summarise or delete whatever no longer adds anything.
- If something becomes a permanent rule, propose moving it to `AGENTS.md` instead of leaving it in the memory.
- Never store sensitive data in it (keys, tokens, personal data).

## Rules

- Read `docs/constitution.md` and the feature's spec, plan and tasks (`features/NNN-<feature>/`) before touching code.

## Features

- Work is organised by feature. `features/NNN-<feature>/` holds `spec.md` (what and why, written with `/spec`), `plan.md` (how, generated from the spec) and `tasks.md` (generated from the plan). `NNN` is the order in which the features must be built; `features/README.md` lists every feature with its status and explains the order. A feature starts when the ones before it are closed.
- Code is **feature-first**: each feature's code lives in `src/features/<feature>/` (the name without the number). What two or more features use lives in `src/shared/`, and moves there only when a second feature needs it.
- A feature never imports another feature's internals.
- **Folder size: keep folders readable.** When a folder holds more than 12 files (tests included), group the files that belong together into subfolders named by what they share, with each test next to its module. Do it in the change that crosses the limit, as a commit of its own, and update the imports and every path in the docs. Exceptions: folders of one kind of file keyed by name, copies that mirror another repository's layout on purpose, generated folders, and the repo root's tool configuration.

## Non-negotiable rules

### Privacy

The product has no accounts, no email and stores nothing about the user. The CV is parsed in the browser and the filter profile (the "plate") lives in the URL hash, which the browser never sends. Therefore:

- Never add endpoints that receive a CV, CV text or a full plate/profile. Every route is `GET` (CORS allows only `GET`).
- No user tables, sessions, cookies, analytics or third-party tracking.
- Do not log query strings or bodies in a way that could rebuild a profile. Request logs keep method, route, status and timing. Which files a browser downloads (a family and a country) says something about its profile: never log paths of pile files with anything that identifies the visitor (no IP addresses in logs).

### Data

- **Expired adverts are hidden** (the processor leaves them out; the API serves no version but the current one's pointer and the versions the processor keeps).
- **Source attribution**: each source's licence and credit travel with the dataset (`index.json`); the API never strips them.
- **The advert's own text is never served**: the dataset holds the title, employer and place, and links to the source page.

## Contracts

- **Processor → API: the published dataset** (`published/<version>/` + `current.json`). Its files are declared as strict Zod schemas in `indudex-scrapper` (`src/shared/schemas/published/`). This repo keeps a **copy** of them (decided 2026-12-02: no shared package), with a check that fails when the copy and the scrapper's differ. When the scrapper changes them, copy them here in the same change.
- **API → web: OpenAPI** (`@hono/zod-openapi`, `GET /openapi.json`). This repo owns that contract. The web generates its types and client from it (`pnpm api:types` in indudex-web, with this API running). A breaking change to a route or a schema needs the web updated in step.
- **How the pile is served** (decided 2026-12-02): typed endpoints for what is small and changes with each build (the current version and its index, status, catalogues, sources, an offer, a company), and the pile's own files (shards, the newest, the word index, cards) served **by version** under a path that names it, cached for good (`immutable`), all described in OpenAPI. A new build is a new path, so caches never serve half of two builds.
- An advert has a **stable id**, the same in every locale.
- Breaking changes to the published dataset need a version bump of its format (`v`). Never change the shape of a served field silently.

## Conventions

- **Licence**: source-available (see `LICENSE`).
- **English everywhere**: code, identifiers, comments, docs, commit messages, PR descriptions.
- **Simple code**: prefer the plainest solution that works; no abstractions until a second real use needs them. Use descriptive names. Comment only where it adds something the code cannot say, such as _why_ a non-obvious decision was made.
- TypeScript strict, ESM (`"type": "module"`, `NodeNext`, `verbatimModuleSyntax`: use `import type` for types and `.js` extensions in relative imports).
- Package manager: **pnpm**.
- Validation with **Zod**; routes declared with `createRoute` so every one is in the OpenAPI spec.
- Tests with **Vitest**, without network and without starting a server: routes are tested with `app.request(...)`, the dataset with small fixtures written to a temporary folder.
- Deployment: **self-hosted server**, Docker (`Dockerfile`, `docker-compose.yml` with indudex-web).
- Linting with **oxlint** (ESLint's TypeScript support does not cover TypeScript 7), formatting with **Prettier**. A pre-commit hook and CI enforce both.

## Open decisions

Do not assume an answer to these; ask or leave a clear TODO.

- None at the moment.
