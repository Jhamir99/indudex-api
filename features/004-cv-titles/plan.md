# Plan: CV titles

Implements `spec.md` (FR-1 to FR-4). Status: approved (2026-12-04). An eighth name on `003-catalogues`' route, the scrapper's new schemas copied, and the test dataset taught the new file. No new route, no new module.

## 1. Constitution and spec check

- Only the spec's behaviour: the file served as the seven others, the schemas' copy, OpenAPI. Building the catalogue is the scrapper's (`019-cv-titles`); reading CVs, the web's (`007-cv-reader`).
- Every requirement tested with Vitest; `pnpm schemas:check` against the scrapper.

## 2. Where it goes

```
src/shared/catalogues/schemas.ts        # the scrapper's, copied again byte for byte (adds FamilyTitles, TitlesOfFamily)
src/features/catalogues/routes.ts       # CATALOGUE_FILES + "family-titles.json"; Catalogue's union + FamilyTitles; the route's text
src/features/catalogues/routes.test.ts  # the eighth name in every test that lists them; FR-2's old version; OpenAPI
src/shared/dataset/test-dataset.ts      # writes a small valid family-titles.json, and a version option leaving it out
```

- **In `003`'s feature, not a folder of its own.** The spec's feature changes one route; a second feature folder would hold nothing but a re-export. `004-cv-titles` keeps its spec, plan and tasks; the code lives in `src/features/catalogues/`, as indudex-scrapper's `013-closed-adverts` lives in its gate.
- **The names list.** `CATALOGUE_FILES` gains `"family-titles.json"` last, the scrapper's `PUBLISHED_FILES` order (the seven copied, then the one built). Hono's `defaultHook` already turns any other name into 404 `no-such-file`; a version without the file answers `no-such-file` through `versionFile`, as a version without `vetoes.json` does today (FR-2).
- **The answer's schema.** `Catalogue`'s union gains `FamilyTitles`, so `/openapi.json` names it (with `TitlesOfFamily` and `CatalogueHeader`) and the web's `pnpm api:types` types it. The route's description and the `file` parameter's no longer say every catalogue is positional: "the positional catalogues' order is what a profile code stores; `family-titles.json` is keyed by family id".
- **The schemas' copy.** `src/shared/catalogues/schemas.ts` copied from the scrapper's branch `feat/019-cv-titles` (PR #7) if it is not merged yet, else from its `main` (the same file); `header.ts` did not change. `.prettierignore` already keeps the copy as written (`003` T002).

## 3. The order with the scrapper

- The CI's `schemas` job compares with the scrapper's `main`. Before PR #7 is merged, this repo's `main` passes it and this feature's branch fails it; after, the reverse. So: PR #7 merged first, then this feature's PR, whose CI then passes. If this feature is built before the merge, `pnpm schemas:check` is run locally against the scrapper's checkout of `feat/019-cv-titles` (`SCRAPPER_DIR`), recorded in `tasks.md`, and the PR waits for the merge to go green.

## 4. Tests

- `routes.test.ts`: the eight names in the scrapper's order; `family-titles.json` of the current and of an older version as stored, `immutable`, gzipped when asked; a version without it, `no-such-file`; `titles.json`, `Family-titles.json`, `family-titles.txt` still 404; `/openapi.json` lists the eight file names and names `FamilyTitles` and `TitlesOfFamily`, and still no internal catalogue (`IscoTable`, `NationalTitles`).
- `test-dataset.ts`: `family-titles.json` built through the copied `FamilyTitles` (two families, two languages, a name each, the header with ESCO's source).

## 5. Measure (spec §5)

- A real catalogue: the scrapper's `cvTitles` over its committed catalogues (its built `dist/`, as its T002's measure), written into a scratchpad version beside 003's real catalogues; served by `node dist/index.js`; `family-titles.json` timed gzipped (several runs, the median), recorded in `tasks.md`.

## 6. Documentation updates

- `CLAUDE.md` (the eight names), `MEMORY.md` (the order with the scrapper's PR; the web's `pnpm api:types` to run), `features/README.md` (done).

## 7. Decisions

- 2026-12-04 (owner): a feature of its own, numbered 004.
- Plan: its code in `003`'s route. Why: one name and one schema more on a route that serves exactly this kind of file; nothing for a folder of its own to hold.
- Plan: the scrapper's PR merged before this feature's. Why: the CI compares with the scrapper's `main`; in that order each PR's CI is green when it is merged.
