# Tasks: Catalogues

Generated from `spec.md` and `plan.md`. Tasks are ordered by dependency and have a verifiable "Done when". Every task ends with `pnpm lint && pnpm format:check && pnpm typecheck && pnpm test:run && pnpm build && pnpm schemas:check` green, run with `&&` and no pipe.

**Depends:** `002-published-dataset` (done).

- [ ] **T001 — The dataset's shared pieces, moved** · FR: — · Depends: —
      Done when: `DatasetFolder`, the pointer, the answers (with `failure`), `versionFile`, `VersionParameter` and `notFoundOnBadParameters`, the test dataset and `compareFolders` live in `src/shared/` as plan §1 lays out, moved with `git mv` (tests along); `published-dataset/` keeps its routes, `file-names.ts` (offers and words) and `index.ts`; `grep` finds no import of `features/` under `src/shared/`; every test passes unchanged in what it checks; `CLAUDE.md`'s structure and 002's plan name the new paths. A commit of its own.
- [ ] **T002 — The catalogues' schemas, copied and checked** · FR: FR-3 · Depends: T001
      Done when: `src/shared/catalogues/{schemas,header}.ts` are the scrapper's byte for byte; `compareFolders` takes an optional list of names and is tested with it (only those compared; one missing on either side reported); `pnpm schemas:check` checks both pairs, passes against the scrapper and fails naming `src/shared/catalogues/schemas.ts` after a change to the copy.
- [ ] **T003 — Catalogues in the test dataset** · FR: — · Depends: T002
      Done when: each version of `writeTestDataset` holds the seven catalogues, valid against the copied schemas (built through them), and an option leaves `catalogues/vetoes.json` out of a version; its test checks both.
- [ ] **T004 — The route** · FR: FR-1, FR-2, FR-4 · Depends: T003
      Done when: `GET /pile/{version}/catalogues/{name}.json` serves each of the seven on the current and an older version as stored, `immutable`, gzipped when asked; `titles`, `codes/places`, `Families`, `families.txt`, `..%2Fcurrent`, a removed version and the missing `vetoes` answer 404 with their error and `no-store`; `/openapi.json` has the route, the `name` enumeration and `Catalogue` as an `anyOf` of the seven named schemas, and no internal catalogue's schema; the request log shows the route's pattern (recorded here); 002's test no longer expects `catalogues/countries.json` to be 404.
- [ ] **T005 — Measures and close** · FR: all · Depends: T004
      Done when: the seven catalogues fetched from indudex.com (half a second apart) are checked against the copied schemas (differences noted here) and served by `node dist/index.js` from the scratchpad version; `occupations` gzipped answers in under 100 ms (recorded here); `CLAUDE.md` (routes, structure, schemas check), `README.md`, `MEMORY.md`, `features/README.md` (done) and indudex-web's `MEMORY.md` (the catalogues' route, `pnpm api:types` can run) are updated.
