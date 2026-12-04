# Tasks: CV titles

Generated from `spec.md` and `plan.md`. Tasks are ordered by dependency and have a verifiable "Done when". Every task ends with `pnpm lint && pnpm format:check && pnpm typecheck && pnpm test:run && pnpm build && pnpm schemas:check` green, run with `&&` and no pipe (`schemas:check` against the scrapper's `feat/019-cv-titles` until its PR #7 is merged, then its `main`).

**Depends:** `003-catalogues` (done); indudex-scrapper's `019-cv-titles` (PR #7).

- [x] **T001 — The schemas' copy** · FR: FR-3 · Depends: —
      Done when: `src/shared/catalogues/schemas.ts` is the scrapper's byte for byte (with `FamilyTitles` and `TitlesOfFamily`); `pnpm schemas:check` passes against the scrapper's PR branch (or merged `main`), and which one is recorded here; every existing test passes.
      2026-12-04: done. The scrapper's PR #7 was merged (2026-12-04, 09:44 UTC) before this began, so `schemas.ts` is copied from its `main` (`28b7fdb`); `header.ts` was already the same. `pnpm schemas:check` against that checkout: both folders match. 45 tests unchanged.
- [ ] **T002 — The eighth catalogue served** · FR: FR-1, FR-2, FR-4 · Depends: T001
      Done when: `CATALOGUE_FILES` ends with `family-titles.json`; `Catalogue`'s union includes `FamilyTitles`; the route's texts no longer call every catalogue positional; the test dataset writes a valid `family-titles.json` and can leave it out of a version; tests: the eight names in order, the file of the current and an older version as stored, cached for good, gzipped when asked, a version without it `no-such-file`, the other names still 404, `/openapi.json` with the eight file names, `FamilyTitles` and `TitlesOfFamily`, and no internal catalogue.
- [ ] **T003 — Measured and closed** · NFR: Memory and speed · Depends: T002
      Done when: a real `family-titles.json` (the scrapper's `cvTitles` over its committed catalogues) is served by `node dist/index.js` gzipped in under 150 ms on the Mac (median recorded here); `CLAUDE.md`, `MEMORY.md` (the order with the scrapper's PR, the web's `pnpm api:types`) and `features/README.md` (done) are updated; every check green.
