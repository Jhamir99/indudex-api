# Tasks: Company directory

Generated from `spec.md` and `plan.md`. Tasks are ordered by dependency and have a verifiable "Done when". Every task ends with `pnpm lint && pnpm format:check && pnpm typecheck && pnpm test:run && pnpm build && pnpm schemas:check` green, run with `&&` and no pipe (`schemas:check` against indudex-scrapper's `feat/020-published-activities` until its PR #8 is merged, then its `main`).

**Depends:** `002-published-dataset`, `003-catalogues`, `004-cv-titles` (done); indudex-scrapper's `020-published-activities` (PR #8).

- [x] **T001 — The activities catalogue** · FR: FR-4, FR-6 · Depends: —
      Done when: `schemas.ts` is the scrapper's byte for byte (which checkout recorded here); `CATALOGUE_FILES` lists nine names in the scrapper's order, `Catalogue`'s union includes `Activities`; the test dataset writes a valid `activities.json`; tests: the nine names, `activities.json` answered as stored, `Activities` in `/openapi.json`.
      2026-12-04: done. indudex-scrapper's PR #8 was merged before this began: `schemas.ts` copied from its `main` (`d423ef5`); `pnpm schemas:check` against it: both folders match. `CATALOGUE_FILES` lists nine (`activities.json` after `vetoes.json`, `family-titles.json` last), `Catalogue`'s union has `Activities`; the test dataset writes a small valid `activities.json`. The catalogues' tests: the nine names in order, each answered as stored on the current and an older version (the existing loop), `Activities` among the answer's schemas and no longer in the list of internal catalogues that must stay out of `/openapi.json`. 47 tests.
- [ ] **T002 — The directory's routes** · FR: FR-1, FR-2, FR-3, FR-5, FR-6 · Depends: T001
      Done when: `src/features/company-directory/` serves `companies.json`, `companies/{file}` and `cards/{file}`, mounted in `src/app.ts`; the test dataset writes valid `companies.json`, `companies/no.json`, `cards/0.json` and `cards/511.json`; tests: each on the current and an older version, as stored, `immutable`, gzipped; the patterns' refusals; a missing file and a removed version; the log's patterns; `/openapi.json`'s routes and schemas.
- [ ] **T003 — Measured and closed** · NFR: Memory and speed · Depends: T002
      Done when: indudex.com's `companies.json`, a register file and a card file are checked against the copied schemas and timed gzipped through `node dist/index.js` (spec: under 300 ms and 50 ms), recorded here; `CLAUDE.md`, `MEMORY.md` and `features/README.md` (done) updated; every check green.
