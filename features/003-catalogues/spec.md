# Spec: Catalogues

Status: approved (2026-12-02; the parameter is `{file}`, not `{name}.json`, since T004: same addresses). Requirements written from the outline (then `003-reference-data`) with the owner's answers of 2026-12-02: the catalogues are served by version, one file each, cached for good; the sources and their credit need no route of their own, as `/pile`'s index carries them (the feature was renamed for it); the catalogues' schemas are copied whole from indudex-scrapper (`schemas.ts`, `header.ts`) and checked like the dataset's.

## 1. Context and goal

The visitor's profile code (the "plate", indudex-web `003-plate`) names occupations, countries, languages, degrees and vetoes **by their position** in the catalogues: "the third family", not "2144". The web builds its `CatalogueIds` from the catalogues to read and write a plate, and shows their labels in every locale. indudex-scrapper owns the catalogues (its `003-catalogues`): positional catalogues only grow at their end, and its processor guards it (`catalogues/positions.json`).

Each version the processor publishes holds the seven catalogues the web reads, as `catalogues/<name>.json` (`publishedCatalogues` in the scrapper): `families`, `occupations`, `countries`, `languages`, `degrees`, `seniority`, `vetoes` (about 430 KB together, `occupations` 296 KB). Each starts with an `about` header naming its sources and their licences (ESCO's CC BY 4.0 among them). The index of the same version says the catalogues' shape (`catalogue_v`). The legacy web fetched all seven at once when its first page opened (`web/app/lib/catalogues.ts`).

**Goal:** serve each catalogue of any kept version, read-only, under a path that names the version, described in OpenAPI.

**Why:** the web decodes a plate and filters offers with the catalogues of the same build as the offers it downloaded, and a catalogue cached for good under its version is downloaded once per build.

## 2. Users

- **indudex-web** (in the visitor's browser and on its server): reads `/pile`, then the catalogues of that version, to decode the plate and label the filters.
- **Operator**: nothing new to run; the catalogues come with each build.

## 3. User stories

- As the web, I want the catalogues of the version `/pile` named, so a plate is decoded with the same catalogues as the offers it filters.
- As the web, I want each catalogue on its own, so a page asks only for the ones it uses.
- As a visitor, I want the catalogues downloaded once per build and compressed.
- As the project, I want each catalogue's sources and licences to travel with it, so the credit ESCO's licence asks for is never stripped.

## 4. Functional requirements

**FR-1 — A version's catalogues.**
`GET /pile/{version}/catalogues/{file}` shall answer the catalogue of that version, for `file` among `families.json`, `occupations.json`, `countries.json`, `languages.json`, `degrees.json`, `seniority.json`, `vetoes.json`, as stored (its `about` header included), with `Cache-Control: public, max-age=31536000, immutable`, for any version on disk, as `002-published-dataset`'s FR-7 does for the pile's files: read through the same folder module, never parsed or validated (002 FR-3), compressed (002 FR-8), logged by its route's pattern (002 FR-11).
_Acceptance:_ Tests for each of the seven names on the current and on an older kept version: the bytes as stored, the cache header, compressed when asked.

**FR-2 — What is not a catalogue.**
Any other name (an internal catalogue of the processor such as `titles`, `places`, `isco`; another case; another extension; a path), a version that is not on disk and a catalogue a version lacks shall answer 404 with `{ "error": … }` and `Cache-Control: no-store`, as 002's FR-7: `no-such-version` when the version is missing, `no-such-file` otherwise.
_Acceptance:_ Tests: `titles`, `codes/places`, `Families`, `families.txt`, `..%2Fcurrent`, a removed version, and a version without `catalogues/vetoes.json` answer 404 with their error.

**FR-3 — The schemas' copy.**
The catalogues' schemas shall be a byte-for-byte copy of indudex-scrapper's `src/shared/catalogues/schemas.ts` and `header.ts` (whole: the internal catalogues' schemas come along, never served nor named in OpenAPI), in `src/shared/catalogues/`. `pnpm schemas:check` compares this folder too with the scrapper's (its two files only: the scrapper's folder holds other modules), and fails naming each file that differs or is missing; CI runs it, as for the dataset's schemas (002 FR-4).
_Acceptance:_ Tests of the check on a folder pair where only the named files are compared; `pnpm schemas:check` passes against the scrapper and fails, naming the file, after a change to the copy.

**FR-4 — Described in OpenAPI.**
The route shall be in `/openapi.json` with its `version` parameter (002's), its `file` parameter as an enumeration of the seven file names, its 200 answer and its 404 (`ApiError`). The 200 answer is described as one of the seven catalogue schemas (`Families`, `Occupations`, `Countries`, `Languages`, `Degrees`, `Seniority`, `Vetoes`, each with its `about` as `CatalogueHeader`), so indudex-web's `pnpm api:types` gives typed catalogues.
_Acceptance:_ A test reads `/openapi.json` and finds the route, the enumeration of names and the seven named schemas.

## 5. Non-functional requirements

- **Credit:** a catalogue is always served whole: its `about` header (sources and licences) is never removed.
- **Positions:** the API never reorders, filters or merges a catalogue's entries; the order the plate depends on is the processor's.
- **Memory and speed:** as 002's: files streamed from disk, nothing held. The largest catalogue (`occupations`, ~296 KB) answers gzipped in under 100 ms on the Mac; measured with the same kind of real files as 002's T011 (indudex.com publishes its catalogues at `/catalogues/<name>.json`) and recorded in `tasks.md`.

## 6. Edge cases

- A version written before the processor published catalogues (none of ours: the publication has written them since it began): each catalogue answers 404 `no-such-file`.
- A catalogue whose shape changed (`catalogue_v` in the index goes up): served as stored; telling the web is the index's job, and the schemas' copy follows the scrapper's (FR-3).
- An entry moved or removed in a positional catalogue: the scrapper's guard refuses it at build; the API does not check positions.

## 7. Out of scope

- The sources and their credit: `index.json`'s `sources`, served by `/pile` (002).
- The processor's internal catalogues (`activities`, `codes/…`): never published; two of their sources allow occupational use only.
- Building `CatalogueIds` and checking `catalogue_v`: indudex-web's `004-offer-pile`.

## 8. Completion criteria

- FR-1 to FR-4 pass their acceptance tests, and `pnpm lint && pnpm format:check && pnpm typecheck && pnpm test:run && pnpm build && pnpm schemas:check` is green.
- The measurement of section 5 is recorded in `tasks.md`.

## 9. Open questions

- None. (2026-12-02: by version, one file each; sources from `/pile`; both schema files copied whole.)
