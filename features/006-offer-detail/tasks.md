# Tasks: Offer detail

Every task ends with `pnpm lint && pnpm format:check && pnpm typecheck && pnpm test:run && pnpm build && pnpm schemas:check` green.

**Depends:** `002-published-dataset`, `005-company-directory` (done); indudex-scrapper's `022-offer-lookup`.

- [x] **T001 — The lookup route** · FR: FR-1 to FR-3 · Depends: —
      Done when: the schemas copied; `lookup/{file}` served on the current and an older version, as stored, immutable; the 404s; the log's pattern; `/openapi.json` names `PublishedOfferLookup`.
      2026-12-04: done. `dataset.ts` copied from indudex-scrapper's `feat/022-offer-lookup` (`c68aebf`), `schemas:check` green against it. `src/features/offer-detail/` (`LookupFileParameter`, `offerRoutes`), mounted after the directory; the test dataset writes `lookup/0.json` (one gone offer) and `lookup/4095.json`. Tests: both files on both versions as stored and immutable, the log's pattern, eight 404s, `/openapi.json`. 55 tests.
- [x] **T002 — Close** · Depends: T001
      Done when: `CLAUDE.md`, `MEMORY.md`, `features/README.md` updated.
      2026-12-04: done.
