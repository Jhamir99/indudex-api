# Plan: Company directory

Implements `spec.md` (FR-1 to FR-6). Status: approved (2026-12-04). Three routes of a new feature over `002`'s shared serving pieces (`src/shared/dataset/`), and one more name on `003`'s catalogue route, with the catalogues' schemas copied again.

## 1. Constitution and spec check

- Only the spec's routes: files by version, as stored. No card by key, no search.
- Every requirement tested with Vitest; `pnpm schemas:check` against the scrapper's merged `main`.

## 2. Layout

```
src/features/company-directory/
  index.ts                 # companyRoutes(dataset), for src/app.ts
  routes.ts                # GET /pile/{version}/companies.json, /companies/{file}, /cards/{file}
  file-names.ts            # RegisterFileParameter (^[a-z]{2}\.json$), CardFileParameter (0-511, no leading zero)
  routes.test.ts
src/features/catalogues/routes.ts       # CATALOGUE_FILES + "activities.json" (after "vetoes.json", before "family-titles.json"); Catalogue's union + Activities
src/shared/catalogues/schemas.ts        # the scrapper's again, byte for byte (Activities named)
src/shared/dataset/test-dataset.ts      # + companies.json, companies/no.json, cards/0.json, cards/511.json, catalogues/activities.json, built through the copied schemas
src/app.ts                              # app.route("/", companyRoutes(dataset))
```

- **A feature of its own**, as `003-catalogues` is: its routes over `versionFile` (`src/shared/dataset/version-file.ts`: the stored file streamed, `immutable`, 404 `no-such-version` or `no-such-file`), its `defaultHook` (`notFoundOnBadParameters`) turning a name its pattern refuses into 404 `no-such-file`. The answers are typed `PublishedCompanies`, `RegisterCompanies` and `PublishedCompanyCards` from the dataset's copy (`src/shared/published/dataset.ts`, already the scrapper's since `002`).
- **The patterns.** Register files: `^[a-z]{2}\.json$`. Cards: `^(?:0|[1-9]\d{0,2})\.json$` and a refinement keeping the number under 512 (the processor's 512 files), so `512.json` and `007.json` are 404 before the folder is asked.
- **Hono's routing.** `/pile/{version}/companies.json` and `/pile/{version}/companies/{file}` are told apart by the segment after `companies`; `002`'s `/pile/{version}/{index,places,regions,today}.json` are literal paths, so `companies.json` never matches them. Tested: each answers its own file.
- **The catalogues.** `CATALOGUE_FILES` follows the scrapper's `PUBLISHED_FILES` order (the eight copied, then `family-titles.json`), so `activities.json` comes after `vetoes.json`. `schemas.ts` copied from the scrapper's `main` once its PR #8 is merged (before: from its branch, recorded in `tasks.md`).

## 3. Test strategy

- `routes.test.ts`: each route on the current and an older version, as stored, `immutable`, gzipped when asked; the patterns' refusals (`NO.json`, `nor.json`, `..%2Fcompanies.json`, `512.json`, `007.json`, `-1.json`, `a.json`); a version without `companies/fr.json` and a removed version; the log's route patterns; `/openapi.json`'s three routes, their patterns and named schemas.
- `catalogues/routes.test.ts`: nine names in the scrapper's order; `activities.json` answered; `Activities` in the union.

## 4. Measure (spec §5)

- indudex.com's own files: `https://indudex.com/data/companies.json`, one register file (`data/companies/no.json`) and one card file (`data/cards/0.json`), fetched half a second apart into the scratchpad version used by `002`'s T011 and `003`'s T005, checked against the copied schemas (a difference noted, not fixed here), served by `node dist/index.js`, each timed gzipped (median of several), recorded in `tasks.md`.

## 5. Documentation updates

- `CLAUDE.md` (the routes, the feature), `MEMORY.md`, `features/README.md` (done).

## 6. Decisions

- 2026-12-04 (owner): numbered 005; the cards by file.
- Plan: a feature of its own over the shared serving pieces, as `003`. Why: its own routes and patterns; `002`'s module stays the pile's.
- Plan: the card file's number checked by its pattern and a bound. Why: a name the processor never writes is refused before the disk is asked, as `002`'s patterns do.
