# Plan: Published dataset

Implements `spec.md` (FR-1 to FR-12). Status: done (2026-12-02). Reads what indudex-scrapper's `010-publication` writes (`src/shared/storage/published-dataset.ts` there is the writer's side: version names, `.partial`, `current.json`, three versions kept), and serves it as the legacy's web read it (`web/app/features/search/usePile.ts`, `app/lib/shards.ts`, `app/lib/word-index.ts`), under paths that name the version.

## 1. Layout

> Paths after `003-catalogues` T001 (2026-12-02): `dataset-folder.ts`, `pointer.ts`, `answers.ts` and `test-dataset.ts` moved to `src/shared/dataset/` (with `version-file.ts` and `parameters.ts` taken out of `routes.ts` and `file-names.ts`), and `schemas-check.ts` to `src/shared/`, because the catalogues' route uses them too. The layout below is as built for 002.

```
src/shared/published/          # the copy of the scrapper's src/shared/schemas/published/ (FR-4), byte for byte
  offer.ts                     # Offer, OffersPart
  dataset.ts                   # PublishedIndex, PublishedStatus, PublishedPlaces, PublishedRegions, Today, CurrentVersion, …
  words.ts                     # the word index's files (FR-10), once declared in the scrapper
src/features/published-dataset/
  index.ts                     # pileRoutes(dataset): the routes, for app.ts
  dataset-folder.ts            # FR-1, FR-2: DatasetFolder (current version, files of a version, read-only)
  pointer.ts                   # FR-2: reading current.json, VERSION_NAME, the 10 s check
  routes.ts                    # FR-5 to FR-7, FR-9: createRoute declarations and handlers
  file-names.ts                # FR-7: which names a route accepts (offers, words, the fixed files)
  schemas-check.ts             # FR-4: compareFolders(copy, original) → the files that differ or are missing
  *.test.ts
src/shared/request-log.ts      # FR-11: one line per request (method, route pattern, status, ms)
src/bin/schemas-check.ts       # `pnpm schemas:check`: SCRAPPER_DIR (default ../indudex-scrapper)
src/app.ts                     # createApp({ dataset, log }): CORS, compress, request log, health, pile routes, /openapi.json
src/index.ts                   # PUBLISHED_DIR → DatasetFolder, createApp, serve
```

- `src/app.ts` exports `createApp(dependencies)` instead of a ready `app`, so tests build it on a temporary folder and capture the log; `src/index.ts` builds the real one. `app.test.ts` moves to `createApp` with an empty folder.
- The schemas' copy lives in `src/shared/` (a second feature, `003-catalogues`, will read it), and keeps the scrapper's file names and imports unchanged (`import { z } from "@hono/zod-openapi"`, `./offer.js`), so the files stay byte for byte equal.

## 2. Reading the dataset (FR-1 to FR-3)

- **`DatasetFolder`** (the only module that touches the folder, `AGENTS.md`): `current()` → `{ version } | "none" | "broken"`; `readText(version, path)` for small files (the index, the status); `openFile(version, path)` → a read stream and its size, or null. It never writes, and opens files read-only.
- **Paths are checked twice:** the route accepts only known names (`file-names.ts`), and `DatasetFolder` resolves every path inside the version's folder (as the scrapper's `VersionWriter.write` does) and refuses anything else. A version must match `^\d{8}T\d{6}Z$`, so `<version>.partial` is never one.
- **The pointer:** read when asked and older than 10 s (a clock passed in, so tests move time). It is good when it parses as JSON, has `v: 1` and a version name, and the folder exists; then it replaces the last good one. Otherwise the problem is logged once per new problem, naming `current.json`, and the last good version stays. No file is watched (`fs.watch` is unreliable on Docker's mounted volumes; a 10 s check costs one small read).
- **The index in memory:** `/pile` keeps the current version's `index.json` text, read once per version. It is never parsed (FR-3): the answer is written as `{"version":"…","index":` + its text + `}`. `status.json` is read from disk on each request (it is asked rarely). Nothing else is held.

## 3. The routes (FR-5 to FR-9)

| Route                               | Answer                                                        | Cache                                 |
| ----------------------------------- | ------------------------------------------------------------- | ------------------------------------- |
| `GET /pile`                         | `{ version, index }` (`Pile`, its `index` a `PublishedIndex`) | `public, max-age=60`                  |
| `GET /pile/status`                  | `status.json` (`PublishedStatus`)                             | `public, max-age=60`                  |
| `GET /pile/{version}/index.json`    | `PublishedIndex`                                              | `public, max-age=31536000, immutable` |
| `GET /pile/{version}/offers/{file}` | `OffersPart`                                                  | immutable                             |
| `GET /pile/{version}/words/{file}`  | one of the four word files (FR-10)                            | immutable                             |
| `GET /pile/{version}/places.json`   | `PublishedPlaces`                                             | immutable                             |
| `GET /pile/{version}/regions.json`  | `PublishedRegions`                                            | immutable                             |
| `GET /pile/{version}/today.json`    | `Today`                                                       | immutable                             |

- Errors are `{ "error": "<short reason>" }` (`ApiError`): 404 (`not-published`, `no-such-version`, `no-such-file`) with `Cache-Control: no-store`; 503 (`dataset-unavailable`) with `no-store` when the pointer never read well.
- `/pile/status` is declared before `/pile/{version}/…` so `status` is never taken for a version (it would 404 anyway: not a version name).
- **File names:** `offers/{file}` matches `^[a-z0-9-]+\.json$`; `words/{file}` matches `^(t|b|o)-\d+\.json$` or `^c-[a-z]{2}\.json$`. Hono decodes the parameter, so `..%2F…` arrives as a name with a slash and fails the pattern.
- **Serving bytes:** handlers answer `c.body(stream)` with `Content-Type: application/json; charset=utf-8` and `Content-Length`; the route's schema documents the answer. `@hono/zod-openapi` does not validate answers unless asked, which matches FR-3. T005 checks that a handler returning `c.body` typechecks with a declared JSON answer; if it does not, the handler returns a `Response` built the same way.
- **Compression (FR-8):** `hono/compress` over every route (gzip or deflate as accepted; answers under 1 KB stay plain, the middleware's default). Streams are compressed as they are read; the shard is never held whole.
- **OpenAPI (FR-9):** each route by `createRoute` with its `version` and `file` parameters (pattern and an example), its 200 with the named schema from `src/shared/published/`, and its 404/503 with `ApiError`. `Pile` is declared here (it is the API's own answer, not a published file).

## 4. The word index's schemas (FR-10, in indudex-scrapper)

- In the scrapper, `src/shared/schemas/published/words.ts`, strict and named, from what `writing/word-index.ts` writes and the legacy's `app/lib/word-index.ts` reads:
  - `WordPieces` (`t-<n>.json`): `{ w: string[], p: string[] }`, the words and their numbers coded as gaps in base64.
  - `WordPairs` (`b-<n>.json`): `{ p: Record<string, string> }`.
  - `WordCountry` (`c-<cc>.json`): `{ p: string }`.
  - `OffersBlock` (`o-<n>.json`): `{ v: 1, offers: Offer[] }`.
- The publication validates each word file before it writes it, as it does the shards (by `writer.write` in `index.ts`), with a test that a malformed one fails the build; the scrapper's `CLAUDE.md` names the new file. One commit in the scrapper, then the copy here.

## 5. Request logs (FR-11)

- A middleware after the route has run writes one JSON line through the `log` dependency (default: `console.log`): `{ method, route, status, ms }`, `route` from `hono/route`'s `routePath(c)` (`/pile/:version/offers/:file`), never `c.req.path`. Unmatched requests log their route as `*`. No pino: one line per request needs no library.

## 6. The schemas' check (FR-4)

- `compareFolders(copyDir, originalDir)` lists the `.ts` files of both (tests excluded) and answers the names that differ, are missing here or are missing there. `src/bin/schemas-check.ts` runs it on `src/shared/published/` and `$SCRAPPER_DIR/src/shared/schemas/published/`, prints each name and exits 1 when any; `pnpm schemas:check` runs it with tsx.
- **CI:** a second job checks out `Jhamir99/indudex-scrapper` (public) into `scrapper/` with `actions/checkout` and runs `SCRAPPER_DIR=scrapper pnpm schemas:check`. A schema changed in the scrapper fails this repo's CI until the copy follows: that is the point.

## 7. Docker (FR-12)

- `docker-compose.yml`: the `api` service mounts `${PUBLISHED_DIR_HOST:-../indudex-scrapper/published}` at `/data/published` with `:ro`, and sets `PUBLISHED_DIR=/data/published`. `.env.example` names `PUBLISHED_DIR` (local runs) and `PUBLISHED_DIR_HOST` (compose).
- The Dockerfile is unchanged (the dataset is mounted, never copied in).

## 8. Tests

- **Fixtures:** a builder in `src/features/published-dataset/test-dataset.ts` writes a small dataset into a temporary folder: two versions, `current.json`, an index, a status, two shards, the four kinds of word file, places, regions, today, a `.partial` folder and an `explain.txt.gz`. The contents are short and valid against the schemas (built with them), except one test file that is deliberately not (FR-3).
- Routes tested with `createApp(...).request(...)`, never a server; the clock moved by hand for FR-2; the log captured through `log`.
- Read-only: the fixture folder is made read-only (`chmod`) in the test that checks no request writes there.

## 9. Measures (section 5 of the spec)

- With a real version from the scrapper's `published/` (the processor's run on the Mac or the server): the time to answer the largest shard compressed, measured with `curl -w` against `pnpm start`, and the API's memory after asking every file of one search. Recorded in `tasks.md`.

## 10. Decisions

- 2026-12-02 (owner): `/pile` and `/pile/{version}/…`; no validation of what is served; compression in the API; `/pile/status` public. Why: one round trip to start, versions cached for good, no CPU spent re-checking what the processor checked, the same behaviour behind any proxy.
- Plan: poll the pointer every 10 s rather than watch it. Why: file watching is unreliable on mounted volumes; one small read is cheap.
- Plan: `/pile`'s index sent as text, never parsed. Why: FR-3, and the index is read on every visitor's first search.
