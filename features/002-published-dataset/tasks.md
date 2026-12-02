# Tasks: Published dataset

Generated from `spec.md` and `plan.md`. Tasks are ordered by dependency and have a verifiable "Done when". Every task ends with `pnpm lint && pnpm format:check && pnpm typecheck && pnpm test:run && pnpm build` green (and `pnpm schemas:check` from T002 on).

**Depends:** `001-service` (done).

## Part A — The contract

- [x] **T001 — The word index's schemas, in the scrapper** · FR: FR-10 · Depends: —
      Done when: indudex-scrapper's `src/shared/schemas/published/words.ts` declares `WordPieces`, `WordPairs`, `WordCountry` and `OffersBlock` strict and named with `.openapi()`; the publication validates every word file before writing it; tests accept the files `buildWordIndex` writes and refuse a malformed one; the scrapper's `CLAUDE.md` names the file; the scrapper's CI checks are green. One commit in the scrapper.
      2026-12-02: done (indudex-scrapper 95916bf). `checkWordFile(path, content)` in `writing/word-index.ts` picks the schema by the file's name (a name the index never writes fails too) and the publication calls it before each word file; tested on the files `buildWordIndex` writes and on a malformed file of each kind. The scrapper's 2,299 tests pass.
- [x] **T002 — The schemas' copy and its check** · FR: FR-4 · Depends: T001
      Done when: `src/shared/published/{offer,dataset,words}.ts` are byte for byte the scrapper's; `compareFolders` is tested on temporary folders (equal, one file changed, one missing on each side); `pnpm schemas:check` (`SCRAPPER_DIR`, default `../indudex-scrapper`) passes against the scrapper and fails, naming the file, after a change to the copy; CI's second job checks out the scrapper and runs it.
      2026-12-02: done. `compareFolders` compares bytes and skips the scrapper's `*.test.ts`; `src/bin/schemas-check.ts` names each file and exits 1. The CI job `schemas` checks out `Jhamir99/indudex-scrapper`: it passes only once the scrapper's T001 commit is pushed.

## Part B — Reading the dataset

- [x] **T003 — The test dataset** · FR: — · Depends: T002
      Done when: `test-dataset.ts` writes the dataset of plan §8 into a temporary folder (two versions, the pointer, every kind of file, a `.partial` folder, `explain.txt.gz`, one deliberately invalid shard), its valid files built through the schemas.
      2026-12-02: done. `writeTestDataset({ pointer })` in a temporary folder; besides the pile's files each version holds `companies.json` and `catalogues/countries.json` (other features' files, not served here). `tsconfig.build.json` leaves `test-*.ts` out of `dist/`.
- [x] **T004 — The folder and the pointer** · FR: FR-1, FR-2, FR-3 · Depends: T003
      Done when: `DatasetFolder` and `pointer.ts` answer the current version, `none` and `broken`; a moved pointer is seen after 10 s of the test clock and not before; a broken pointer after a good one keeps the good one and logs once, naming `current.json`; a pointer naming a missing folder or a `.partial` is broken; files open only inside a version (`..`, absolute paths, a `.partial` refused); the invalid shard reads back byte for byte; nothing is written (the folder made read-only in the test).

      2026-12-02: done. `pointer.ts` (`readPointer`: missing, good or broken with its problem; `VERSION_NAME`, `POINTER_CHECK_MS`) and `dataset-folder.ts` (`DatasetFolder`: `current()`, `readText`, `openFile`; `publishedDirectory`). Requests that ask at once share one read of the pointer. A pointer gone after a good one counts as broken (the processor never removes it), so the good version stays.

## Part C — The routes

- [x] **T005 — `createApp` and `/pile`** · FR: FR-5, FR-9 · Depends: T004
      Done when: `src/app.ts` exports `createApp({ dataset, log, clock })` and `src/index.ts` builds it from `PUBLISHED_DIR` (default `published/`); the health, CORS and OpenAPI tests pass on it; `GET /pile` answers `{ version, index }` with the index's bytes as stored and `max-age=60`, 404 `not-published` with no pointer, 503 `dataset-unavailable` with a pointer never read well; the index is read once per version; `Pile` and `ApiError` are in `/openapi.json`. The note says how the byte answers were typed (`c.body` or a `Response`, plan §3).
      2026-12-02: done. Neither `c.body` nor a plain `Response` typechecks on a route declared as JSON (@hono/zod-openapi accepts only `c.json`'s typed answers, which would parse every shard): `storedJson` in `answers.ts` builds the `Response` from the stored bytes and casts it, once, to the route's JSON type, true because the processor validated the file (FR-3). The routes live in a sub-app (`pileRoutes`) mounted with `app.route`, whose OpenAPI definitions merge into `/openapi.json`. An index missing from a good version answers 503.
- [x] **T006 — `/pile/status`** · FR: FR-6, FR-9 · Depends: T005
      Done when: `GET /pile/status` answers the current version's `status.json` with `max-age=60`, 404 and 503 as `/pile`; it is not taken for a version; it is in `/openapi.json` with `PublishedStatus`.
      2026-12-02: done. Streamed from disk with its `Content-Length` (the file is opened before it is measured: `openFile` now holds a file handle, so a version removed meanwhile is still read whole). A good version without `status.json` answers 404 `no-such-file`.
- [x] **T007 — A version's files** · FR: FR-7, FR-9 · Depends: T005
      Done when: the six routes of FR-7 answer each file of the current and of an older kept version with `immutable`, as stored; the patterns of plan §3 refuse `..`, `%2F`, upper-case, other extensions, `explain.txt.gz`, a `.partial` version, `status` as a version, a removed version and a missing file, each with 404 and `no-store`; `/openapi.json` names each route's parameters (with pattern and example) and schemas (`oneOf` the four word files for `words/{file}`).
      2026-12-02: done. The names' patterns are in `file-names.ts` and declared as path parameters; a name they refuse answers 404 (the sub-app's `defaultHook`), `no-such-version` when the version is the bad part. A missing file of a kept version is `no-such-file`, a version not on disk `no-such-version` (`DatasetFolder.hasVersion`). The word files' route answers `WordFile`, an `anyOf` of the four schemas (zod's union), not a `oneOf`.
- [x] **T008 — Compression** · FR: FR-8 · Depends: T007
      Done when: `hono/compress` runs on every route; a shard asked with `Accept-Encoding: gzip` comes with `Content-Encoding: gzip` and the same JSON once decompressed, with `deflate` likewise, and plain without either; the shard is streamed, not read whole (checked by a shard larger than the stream's chunk).

      2026-12-02: done. `hono/compress` after CORS: gzip or deflate (its only two), `Vary: Accept-Encoding`, `Content-Length` dropped when compressed and kept when plain; answers under 1 KB stay plain. Tested on a shard of 2,000 offers (over 64 KiB, so compressed as it streams), which shrinks more than five times.

## Part D — Running it

- [x] **T009 — Request logs** · FR: FR-11 · Depends: T007
      Done when: each request writes one JSON line `{ method, route, status, ms }`; a shard's request logs `/pile/:version/offers/:file` and not the file's name; an unmatched request logs `*`; no IP, query string or header appears (tests on the captured lines).
      2026-12-02: done. `src/shared/request-log.ts`, first of the app's middleware so its time covers the rest; the pattern is the last matched route whose method is not `ALL` (`matchedRoutes` from `hono/route`: after the handler, middleware shows as `ALL /*`), `*` when none answered. `createApp` takes `log` (standard output by default); the tests pass a silent one.
- [ ] **T010 — Docker** · FR: FR-12 · Depends: T008
      Done when: `docker-compose.yml` mounts `${PUBLISHED_DIR_HOST:-../indudex-scrapper/published}` read-only at `/data/published` with `PUBLISHED_DIR` set; `.env.example` names `PUBLISHED_DIR` and `PUBLISHED_DIR_HOST`; `docker compose up --build` with a real published version answers `/pile` and a shard (recorded here).
      2026-12-02: the compose file and `.env.example` are done (`docker compose config` is valid). Pending: the live check. On this Mac the Docker daemon is not running, and there is no published version (no store; the scrapper is not deployed yet).
- [ ] **T011 — Measures and close** · FR: all · Depends: T009, T010
      Done when: with a real version, the largest shard's compressed answer time and the API's memory after one search's files are measured and recorded here (spec §5: under 300 ms); `CLAUDE.md` (routes, structure, commands, `PUBLISHED_DIR`, `SCRAPPER_DIR`), `README.md`, `MEMORY.md` and `features/README.md` (status done) are updated; indudex-web's `MEMORY.md` says `pnpm api:types` can run against `/pile`.
      2026-12-02, partial: with a synthetic version (one shard of 4,005,176 bytes, 11,937 varied offers, `pnpm build` then `node dist/index.js` on the Mac), the shard gzipped to 403,408 bytes and answered in 38 to 44 ms (6 requests; the first byte in under 5 ms); plain, 5 ms. The API held 124 MB (RSS) after 37 such requests. The request log's `ms` measures to the first byte, since the file streams after. Pending: the same with a real version, on the server. `CLAUDE.md` is updated; the rest of the close waits for T010.
