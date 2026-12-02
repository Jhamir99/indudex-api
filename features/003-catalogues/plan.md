# Plan: Catalogues

Implements `spec.md` (FR-1 to FR-4). Status: approved (2026-12-02). Serves the files indudex-scrapper's publication writes into each version as `catalogues/<name>.json` (`publishedCatalogues` in its `src/shared/catalogues/published.ts`), the way `002-published-dataset` serves the pile's files.

## 1. What moves to `src/shared/` first

The catalogues route needs what `002` built inside its feature: the folder module, the pointer, the error and cache answers, the version parameter, the serving of a stored file, and the test dataset. `AGENTS.md`: a feature never imports another feature's internals, and what two features use moves to `src/shared/` when the second needs it. So, before any new code, one commit moves them with `git mv`, their tests along, no behaviour changed:

```
src/shared/dataset/
  dataset-folder.ts (+ test)   # DatasetFolder, publishedDirectory (from published-dataset/)
  pointer.ts                   # readPointer, VERSION_NAME, POINTER_CHECK_MS
  answers.ts                   # ApiError, CACHE_*, errorAnswer, storedJson, failure (moved out of routes.ts)
  version-file.ts              # versionFile(c, dataset, version, path): the stored file, or 404 no-such-version / no-such-file
  parameters.ts                # VersionParameter (from file-names.ts); notFoundOnBadParameters, the sub-apps' defaultHook
  test-dataset.ts (+ test)     # writeTestDataset: also the seven catalogues from now on (T003)
src/shared/schemas-check.ts (+ test)   # compareFolders, used by bin/schemas-check.ts for both copies
src/features/published-dataset/
  index.ts, routes.ts (+ test), file-names.ts   # OffersFileParameter, WordsFileParameter stay here
```

- `published-dataset/routes.ts` keeps its routes and imports the moved pieces from `src/shared/dataset/`. `src/index.ts` and `src/app.ts` import `DatasetFolder` from there.
- `src/shared/` imports no feature (already the rule; there is no ESLint here to check it, so the move's review checks it by `grep`).
- After the move `published-dataset/` holds 5 files, `shared/dataset/` 9.

## 2. The catalogues feature

```
src/shared/catalogues/          # byte-for-byte copy of the scrapper's src/shared/catalogues/{schemas,header}.ts (FR-3)
  schemas.ts, header.ts
src/features/catalogues/
  index.ts                      # catalogueRoutes(dataset)
  routes.ts (+ test)            # GET /pile/{version}/catalogues/{name}.json
```

- **Route** (as built, T004: `{file}` with the seven file names, since Hono reads `{name}.json` as one parameter): `/pile/{version}/catalogues/{name}.json` with `version` (`VersionParameter`) and `name` = `z.enum(PUBLISHED_CATALOGUES)` (the seven names, in the scrapper's order, declared in `routes.ts`: the scrapper's `PUBLISHED_CATALOGUES` lives in a module that reads files, not copied). The handler is `versionFile(c, dataset, version, "catalogues/" + name + ".json")`: streamed as stored, `immutable`, 404 `no-such-version` / `no-such-file`, as 002's files. The sub-app's `defaultHook` (`notFoundOnBadParameters`) turns a name outside the enumeration into 404 `no-such-file`.
- **Answer's schema:** `Catalogue` = `z.union([Families, Occupations, Countries, Languages, Degrees, Seniority, Vetoes]).openapi("Catalogue")`, an `anyOf` of the seven named schemas (each with its `about` as `CatalogueHeader`), as `WordFile` in 002. Only these seven are referenced, so the internal catalogues' schemas never reach `/openapi.json` (a schema named with `.openapi()` appears only when a route uses it).
- **Mounted** in `src/app.ts` beside `pileRoutes` with `app.route("/", catalogueRoutes(dataset))`. Hono matches `/pile/{version}/catalogues/{name}.json` apart from 002's routes (none of them has a `catalogues/` segment).
- **002's test** that asks `catalogues/countries.json` and expects 404 ("serves no other file of a version") drops that path: the route now serves it. The rest of that test stays.

## 3. The schemas' check (FR-3)

- `compareFolders(copy, original, files?)`: with `files`, only those names are compared (missing on either side is reported); without, every `.ts` but tests, as now.
- `src/bin/schemas-check.ts` runs two pairs: `src/shared/published/` ↔ `<scrapper>/src/shared/schemas/published/` (all files) and `src/shared/catalogues/` ↔ `<scrapper>/src/shared/catalogues/` (`schemas.ts`, `header.ts`). CI's `schemas` job is unchanged (it runs the command).

## 4. Tests

- `writeTestDataset` writes the seven catalogues into each version, small and valid, built through the copied schemas (one entry each, with an `about` naming a source and its licence), and a version option leaving `catalogues/vetoes.json` out (FR-2's missing catalogue).
- Route tests as 002's: each name on the current and on an older version, as stored, cached for good, gzipped when asked; the 404s of FR-2; `/openapi.json`'s enumeration and seven schemas; the log line's pattern `/pile/:version/catalogues/:name.json` (or whatever pattern Hono reports for it, recorded in T004).

## 5. Measures (spec §5)

- indudex.com publishes the same catalogues at `https://indudex.com/catalogues/<name>.json`. Fetch the seven (half a second apart) into the scratchpad version of 002's T011, check them against the copied schemas (as 002 did: a difference is noted, not fixed here), serve them with `node dist/index.js`, and time `occupations` gzipped. Recorded in `tasks.md`.

## 6. Decisions

- 2026-12-02 (owner): by version, one file each; the sources from `/pile`'s index; `schemas.ts` and `header.ts` copied whole. Why: the catalogues of the same build as the offers, cached for good; no second route for what the index already carries; the simplest copy to keep equal.
- Plan: the shared pieces move to `src/shared/dataset/` as their own commit before the feature (AGENTS.md's rules on features and on folder size). Why: a second feature now needs them, and a move mixed with new code is hard to review.
- Plan: the seven names are written in the route, not imported from the scrapper. Why: the scrapper's list lives beside code that reads the catalogues folder; seven names checked by a test against the processor's files are simpler than copying that module.
