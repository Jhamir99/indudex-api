# Spec: Published dataset

Status: done (2026-12-02). Requirements written from the outline with the owner's answers of 2026-12-02: the pile at `/pile` and each version's files under `/pile/{version}/…`; the API validates no file it serves (the processor validates each one when it writes it, and the schemas here describe the OpenAPI spec); the API compresses its answers itself; `status.json` is public, at `/pile/status`.

## 1. Context and goal

indudex-scrapper's processor (`010-publication`, done) writes whole versions of the dataset into `published/<version>/` (the version is the build's UTC time, `YYYYMMDDTHHMMSSZ`), and only when a version is whole moves the pointer `published/current.json` (`{ "v": 1, "version": "…" }`). It keeps the current version and the newest others, three in all. Its files are declared as strict Zod schemas in the scrapper (`src/shared/schemas/published/`).

The legacy's web read the same files as static files (`data/index.json`, `data/offers/…`, `data/words/…`), cached ten minutes. The browser read the index first, then only the parts of the pile a profile names: one file per family and country, the newest offers when nothing is named (`app/lib/shards.ts`), and the word index's files for the words typed (`app/lib/word-index.ts`). It filtered them itself, so the profile never reached a server.

**Goal:** serve, read-only, the current version's index and status, and every file of the pile of any version the processor keeps, described in OpenAPI so indudex-web can generate its client.

**Why:** indudex-web's `004-offer-pile` downloads and matches offers in the browser; it needs to know the current version and to fetch its files. Paths that name the version can be cached for good, and a visitor never mixes the files of two builds.

## 2. Users

- **indudex-web** (in the visitor's browser): reads `/pile`, then the files of that version a search needs.
- **Visitors** (through the web): search the offers; they never send their profile.
- **Operator**: runs the API in Docker next to the processor's `published/`, reads its log, checks `/pile/status`.

## 3. User stories

- As the web, I want the current version and its index in one request, so a search can start with one round trip.
- As the web, I want the files of one version under a path that names it, so the browser and any cache keep them for good and never mix two builds.
- As a visitor, I want only the parts of the pile my search names to be downloaded, compressed, and nothing about my search kept on the server.
- As the operator, I want a new build to reach the visitors without restarting the API, and a broken pointer to be named in the log, never hidden.

## 4. Functional requirements

### Part A — Reading the dataset

**FR-1 — Where the dataset is.**
The API shall read the dataset from `PUBLISHED_DIR` (default `published/` at the repo root, as in the scrapper), and never write to it. All access to the dataset goes through one module (`AGENTS.md`: a database may replace the files later).
_Acceptance:_ Tests on a temporary folder set through `PUBLISHED_DIR`; a test checks that no request writes to the folder.

**FR-2 — The current version.**
The API shall read `current.json` and use the version it names. It shall see a moved pointer within 10 seconds, without a restart; between checks it reuses the version it read. Before the first publication (no `current.json`) there is no current version. A pointer that is not JSON, not `{ v: 1, version }` with a version name, or names a folder that is not there is an error, logged naming the file and its problem; while it lasts, the API keeps serving the last good version it read, or has none if it never read one.
_Acceptance:_ Tests: the pointer read; moved, and seen after the wait; missing; broken after a good one (the good one is kept and the log names the file); broken from the start.

**FR-3 — No validation of what is served.**
The API shall not parse or validate the files it serves against their schemas: the processor validates each file when it writes it. It sends their bytes as stored. Only the pointer is read as JSON, to know the version (FR-2).
_Acceptance:_ A test serves a shard whose content is not an `OffersPart` and gets its bytes unchanged.

**FR-4 — The schemas' copy.**
The published dataset's schemas shall be a copy of the scrapper's `src/shared/schemas/published/` (`offer.ts`, `dataset.ts`, and the word index's files once declared there, FR-10), kept byte for byte equal. A command (`pnpm schemas:check`) compares the copy with a checkout of the scrapper (`SCRAPPER_DIR`, default `../indudex-scrapper`) and fails naming each file that differs or is missing; CI runs it against the scrapper's public repo. The copy is used to describe the routes in OpenAPI, not to validate (FR-3).
_Acceptance:_ Tests of the check on two temporary folders (equal, one file changed, one missing); the CI job runs it.

### Part B — The routes

**FR-5 — `GET /pile`.**
Shall answer the current version and its `index.json` together: `{ "version": "…", "index": { … } }`, the index described as `PublishedIndex` in OpenAPI, with `Cache-Control: public, max-age=60`. With no current version it answers 404 (the legacy web read a 404 as "no pile published yet"); with a pointer that never read well, 503.
_Acceptance:_ Tests: the version and the index's bytes as stored; the cache header; 404 before the first publication; 503 with a broken pointer and no good version.

**FR-6 — `GET /pile/status`.**
Shall answer the current version's `status.json` (what was found, why the rest was left out, the duplicates, the offers by country), described as `PublishedStatus`, with `Cache-Control: public, max-age=60`; 404 and 503 as in FR-5.
_Acceptance:_ Tests as FR-5's.

**FR-7 — A version's files.**
Shall answer, for any version on disk (the current one or another the processor still keeps), each file of the pile, with `Cache-Control: public, max-age=31536000, immutable`:

| Route                               | File                                                                                          | Schema             |
| ----------------------------------- | --------------------------------------------------------------------------------------------- | ------------------ |
| `GET /pile/{version}/index.json`    | `index.json`                                                                                  | `PublishedIndex`   |
| `GET /pile/{version}/offers/{file}` | `offers/<family>-<country>[-n].json`, `offers/latest[-n].json`, `offers/latest-optional.json` | `OffersPart`       |
| `GET /pile/{version}/words/{file}`  | the word index's `t-<n>.json`, `b-<n>.json`, `c-<country>.json`, `o-<n>.json`                 | FR-10              |
| `GET /pile/{version}/places.json`   | `places.json`                                                                                 | `PublishedPlaces`  |
| `GET /pile/{version}/regions.json`  | `regions.json`                                                                                | `PublishedRegions` |
| `GET /pile/{version}/today.json`    | `today.json`                                                                                  | `Today`            |

A file name in `{file}` is lower-case letters, digits and hyphens ending in `.json`. Anything else, a version that is not a version name, a version that is not on disk (or no longer is), or a file it lacks answers 404 with `Cache-Control: no-store`, so the web asks `/pile` again. No other file of a version is served by this feature: the catalogues are `003-catalogues`'s, the companies and cards `005-company-directory`'s; `explain.txt.gz` and unfinished `.partial` folders never are.
_Acceptance:_ Tests for each route on a temporary dataset; an older kept version still served; a removed version, an unknown file, `..` and an encoded slash in the name, a `.partial` folder and `explain.txt.gz` all answer 404.

**FR-8 — Compressed.**
Every JSON answer shall be compressed (gzip or deflate, as the request accepts) by the API itself, so it is the same locally, in Docker and behind any proxy; a request that accepts neither gets it plain.
_Acceptance:_ Tests: `Accept-Encoding: gzip` gets `Content-Encoding: gzip` and the same JSON once decompressed; none gets it plain.

**FR-9 — Described in OpenAPI.**
Every route of this feature shall be in `/openapi.json`, with its parameters, its answers (200, 404, 503) and their named schemas from the copy (FR-4), so indudex-web's `pnpm api:types` gives typed answers.
_Acceptance:_ A test reads `/openapi.json` and finds each route, its parameters and its named schemas.

**FR-10 — The word index's files declared.**
The word index's files (`t-`, `b-`, `c-`, `o-`) have no schema in the scrapper yet. They shall be declared there as strict Zod schemas beside the others (a change in indudex-scrapper, made with this feature, its publication validating them like every other file), then copied here (FR-4) and named in OpenAPI.
_Acceptance:_ In the scrapper: its publication validates the word files it writes. Here: the routes of `words/` name their schemas.

### Part C — Running it

**FR-11 — Request logs.**
Each request shall be logged as one line with its method, its route pattern (`/pile/{version}/offers/{file}`, never the path that names a family and a country), its status and its time. No IP address, query string, header or body is logged (`AGENTS.md`, "Privacy").
_Acceptance:_ A test captures the log of a shard's request and finds the pattern, not the file's name.

**FR-12 — In Docker.**
`docker-compose.yml` shall mount the processor's `published/` read-only (default `../indudex-scrapper/published`, set with `PUBLISHED_DIR_HOST`) and set `PUBLISHED_DIR` to it; `.env.example` names both variables.
_Acceptance:_ `docker compose up --build` with a published dataset answers `/pile` and a shard; recorded in `tasks.md`.

## 5. Non-functional requirements

- **Privacy:** only `GET` routes; nothing logged or kept that tells which parts of the pile a visitor asked for.
- **Memory:** the API keeps at most the pointer and the current version's `index.json` in memory; other files are read from disk when asked (the operating system caches them), and a shard is never held as a parsed object.
- **Speed:** a 4 MB shard answers, compressed, in under 300 ms on the server; measured before the feature closes and recorded in `tasks.md`.
- **Read-only:** the API works with `published/` mounted read-only, and never fails because it cannot write there.

## 6. Edge cases

- The pointer moves while a visitor's search is downloading: the files of its version keep being served while the processor keeps that version (three in all); after that, 404, and the web reads `/pile` again.
- A version folder named by the pointer but removed by hand: the pointer is broken (FR-2).
- A `.partial` folder of an unfinished build: never a version, never served.
- `PUBLISHED_DIR` missing or empty: no current version, `/pile` answers 404, `/health` still answers.
- A file the index names but the version lacks: 404 for that file; the API does not check the index against the folder (FR-3).

## 7. Out of scope

- The catalogues: `003-catalogues` (the sources and their credit are in `index.json`, served by `/pile`).
- One offer by its id: `006-offer-detail`. The directory and the cards: `005-company-directory`.
- Validating the files served (FR-3), rate limiting, a CDN in front, HTTPS: the server's proxy, decided at deployment.
- A database instead of files (`AGENTS.md`: later, behind the same module).

## 8. Completion criteria

- FR-1 to FR-12 pass their acceptance tests, and `pnpm lint && pnpm format:check && pnpm typecheck && pnpm test:run && pnpm build && pnpm schemas:check` is green.
- The word index's schemas are in indudex-scrapper (FR-10), with its checks green.
- The measurement of section 5 and the Docker check of FR-12 are recorded in `tasks.md`.

## 9. Open questions

- None. (2026-12-02: `/pile` and `/pile/{version}/…`; no validation of what is served; compression in the API; `/pile/status` public.)
