# Spec: CV titles

Status: approved (2026-12-04). Written for indudex-web's `007-cv-reader` (its FR-13), from indudex-scrapper's `019-cv-titles` (its PR #7: each version carries `catalogues/family-titles.json`, the catalogue version goes to 2), this repo's `003-catalogues`, and the owner's answer of 2026-12-04: a feature of its own, numbered 004, before the offer detail and the company directory (now 005 and 006).

## 1. Context and goal

indudex-web reads a visitor's CV in the browser and ticks the occupation families its job titles name. It needs, for the version of the offers it searches, each family's job titles in every language and its names: the processor now publishes them in each version as a catalogue of its own, `catalogues/family-titles.json` (about 2 MB written, 400 KB compressed), built from ESCO and the families' own terms and credited as ESCO's licence asks.

`003-catalogues` serves a version's catalogues at `GET /pile/{version}/catalogues/{file}`, for seven names only; any other answers 404. Its schemas are a byte-for-byte copy of the scrapper's, and the CI fails when the copy differs from the scrapper's `main`: once the scrapper's PR #7 is merged, that check fails until the copy is brought up to date.

**Goal:** serve the job titles' catalogue of any kept version as the other catalogues are served, described in OpenAPI, with the schemas' copy in step with the scrapper's.

**Why:** the web's CV reader judges a CV by the titles of the same build as the offers it searches; and the API's CI stays green once the scrapper publishes the new catalogue.

## 2. Users

- **indudex-web** (the visitor's browser): fetches the version's job titles the first time a CV is read.
- **Operator**: nothing new to run.

## 3. User stories

- As the web, I want a version's job titles at the address of its other catalogues, so the CV reader uses the titles of the offers it searches.
- As the web, I want the catalogue typed in `/openapi.json`, so `pnpm api:types` gives its shape.
- As the project, I want the API's copy of the schemas to match the scrapper's again, so its CI tells a real difference from a pending one.

## 4. Functional requirements

**FR-1 — A version's job titles.**
`GET /pile/{version}/catalogues/family-titles.json` shall answer that version's job titles' catalogue as stored (its `about` header included), exactly as `003-catalogues`' FR-1 answers the seven others: read through the same folder module, never parsed or validated, cached for good (`Cache-Control: public, max-age=31536000, immutable`), compressed when asked, logged by its route's pattern.
_Acceptance:_ WHEN the web asks for `family-titles.json` of the current version or of an older kept version that has it, THE SYSTEM SHALL answer its bytes as stored with the cache header. WHEN the request accepts gzip, THE SYSTEM SHALL answer it compressed.

**FR-2 — A version without it.**
A kept version written before the processor published the job titles shall answer 404 `no-such-file` with `Cache-Control: no-store`, as `003-catalogues`' FR-2 does for a catalogue a version lacks; a version not on disk, `no-such-version`. The other names refused today stay refused.
_Acceptance:_ WHEN a version lacks `catalogues/family-titles.json`, THE SYSTEM SHALL answer 404 `no-such-file`. WHEN the name is `titles.json`, `Family-titles.json` or `family-titles.txt`, THE SYSTEM SHALL answer 404 as before.

**FR-3 — The schemas' copy in step.**
The catalogues' schemas copied from indudex-scrapper (`003-catalogues`' FR-3) shall be brought up to the scrapper's with the job titles' schemas (`FamilyTitles`, `TitlesOfFamily`), byte for byte, and `pnpm schemas:check` shall pass against the scrapper's `main` once its PR #7 is merged.
_Acceptance:_ WHEN `pnpm schemas:check` compares the copy with the scrapper's merged `main`, THE SYSTEM SHALL report no difference.

**FR-4 — Described in OpenAPI.**
The route's `file` parameter shall list `family-titles.json` with the seven others, and its 200 answer shall include the `FamilyTitles` schema (with `TitlesOfFamily` and `CatalogueHeader`), so indudex-web's `pnpm api:types` types it.
_Acceptance:_ WHEN `/openapi.json` is read, THE SYSTEM SHALL list `family-titles.json` among the file names and name `FamilyTitles` and `TitlesOfFamily` among its schemas.

## 5. Non-functional requirements

- **Credit:** the catalogue is always served whole: its `about` header (ESCO's credit and the adapted-version note) is never removed.
- **Memory and speed:** as `003-catalogues`': streamed from disk, nothing held. The catalogue (about 2 MB) answers gzipped in under 150 ms on the Mac, measured with a catalogue built by the scrapper from its committed catalogues and recorded in `tasks.md`.

## 6. Edge cases

- The scrapper's PR #7 is not merged when this feature is built: its schemas are copied from the PR's branch, and `schemas:check` against `main` passes only after the merge (recorded in `tasks.md`; the merge comes first if it can).
- The catalogue grows past its 2 MB in a later build: served as stored; its size is the scrapper's concern.
- A version on disk from before the change, and the web asking for the titles of it: 404 `no-such-file` (FR-2); the web says the CV could not be read and the next version will have them.

## 7. Out of scope

- Building the catalogue: indudex-scrapper's `019-cv-titles`.
- Reading CVs: indudex-web's `007-cv-reader`.
- A route of its own, or the titles of the current version without naming it: the web names the version it searches, as for the other catalogues.

## 8. Completion criteria

- FR-1 to FR-4 pass their acceptance tests, and `pnpm lint && pnpm format:check && pnpm typecheck && pnpm test:run && pnpm build && pnpm schemas:check` is green against the scrapper's merged `main`.
- The measurement of section 5 is recorded in `tasks.md`.

## 9. Open questions

- None. (2026-12-04: a feature of its own, numbered 004, before the offer detail and the company directory.)
