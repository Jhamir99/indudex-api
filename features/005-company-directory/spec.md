# Spec: Company directory

Status: approved (2026-12-04). Written from the outline, `002-published-dataset` (how a version's files are served), `003-catalogues` and `004-cv-titles` (the catalogues' route and the schemas' copy), indudex-scrapper's `008-companies` (the directory, the registers' companies and the cards it publishes: `companies.json`, `companies/<cc>.json`, `cards/<n>.json`, typed in `src/shared/schemas/published/dataset.ts`) and `020-published-activities` (its PR #8: `catalogues/activities.json` published, the catalogue version 3), for indudex-web's `010-company-directory`, and the owner's answers of 2026-12-04: numbered 005, before the offer detail (now 006); a company's card is served by its file, as the legacy web read it.

## 1. Context and goal

indudex-web's Index (`010-company-directory`) lists every employer the site has listed, the companies of the open registers country by country, and opens a company's panel from its card. Each version the processor publishes holds them: the directory (`companies.json`: every employer's row, the groups' names, how many register companies each country lists), each country's register companies (`companies/<cc>.json`), and the cards (`cards/<n>.json`, 512 files, each company under its key, which the web works out from its name as the legacy's `company-key.ts` does). From indudex-scrapper's `020`, each version also holds `catalogues/activities.json`, the registers' activity names the panel says a sector with.

indudex-api serves none of them: `002`'s routes answer the pile's other files only, and a request for these answers 404; the catalogues' route knows eight names. Once indudex-scrapper's PR #8 is merged, this repository's `schemas:check` fails until its copy of the catalogues' schemas is brought up to date.

**Goal:** serve, for any kept version, the directory, each country's register companies, the cards and the activities catalogue, as the other files of a version are served, described in OpenAPI.

**Why:** the web's Index reads the files of the same build as the offers it links to, cached for good under a path that names the version.

## 2. Users

- **indudex-web** (the visitor's browser): the Index page and its company panels.
- **Operator**: nothing new to run.

## 3. User stories

- As the web, I want a version's directory, so the Index lists its employers.
- As the web, I want a country's register companies, one country at a time, so the Index adds them in the background.
- As the web, I want the file that holds a company's card, so its panel opens whole and the companies filed beside it open at once.
- As the web, I want the activity names of the same version, so a panel says a company's sector.

## 4. Functional requirements

**FR-1 — The directory.**
`GET /pile/{version}/companies.json` shall answer that version's directory as stored, as `002`'s FR-7 answers a version's files: read through the same folder module, never parsed or validated (`002` FR-3), cached for good (`Cache-Control: public, max-age=31536000, immutable`), compressed when asked (`002` FR-8), logged by its route's pattern (`002` FR-11).
_Acceptance:_ WHEN the web asks for `companies.json` of the current version or of an older kept one, THE SYSTEM SHALL answer its bytes as stored, cached for good, gzipped when asked.

**FR-2 — A country's register companies.**
`GET /pile/{version}/companies/{file}` shall answer `companies/<cc>.json` for `file` a country's two lower-case letters and `.json`, as FR-1 does.
_Acceptance:_ WHEN the web asks for `companies/no.json`, THE SYSTEM SHALL answer it as stored. WHEN `file` is not two letters and `.json` (`NO.json`, `nor.json`, `..%2Fcompanies.json`), THE SYSTEM SHALL answer 404 `no-such-file`.

**FR-3 — The cards, by file.**
`GET /pile/{version}/cards/{file}` shall answer `cards/<n>.json` for `n` a whole number from 0 to 511 without leading zeros, as FR-1 does; the API never opens a file to find one card in it (`002` FR-3).
_Acceptance:_ WHEN the web asks for `cards/0.json` and `cards/511.json`, THE SYSTEM SHALL answer them as stored. WHEN `file` is `512.json`, `007.json`, `-1.json` or `a.json`, THE SYSTEM SHALL answer 404 `no-such-file`.

**FR-4 — The activities catalogue.**
`GET /pile/{version}/catalogues/activities.json` shall answer that version's activities catalogue as the other catalogues are answered (`003`, `004`); the catalogues' schemas copied from indudex-scrapper are brought up to its merged `main` (with `Activities` named), and `pnpm schemas:check` passes against it.
_Acceptance:_ WHEN the web asks for `catalogues/activities.json`, THE SYSTEM SHALL answer it as stored. WHEN `pnpm schemas:check` compares the copy with the scrapper's `main` after its PR #8, THE SYSTEM SHALL report no difference.

**FR-5 — What is missing.**
A version not on disk shall answer 404 `no-such-version`; a version without one of these files (written before the processor published it, or a country without a register) 404 `no-such-file`, with `Cache-Control: no-store`, as `002`'s FR-7.
_Acceptance:_ WHEN a version lacks `companies/fr.json`, THE SYSTEM SHALL answer 404 `no-such-file`. WHEN the version is not kept, THE SYSTEM SHALL answer 404 `no-such-version`.

**FR-6 — Described in OpenAPI.**
The three routes shall be in `/openapi.json` with their `version` and `file` parameters (each `file` with its pattern), their 200 answers described by the copied schemas as they are named there (`PublishedCompanies`, `RegisterCompanies`, `PublishedCompanyCards`), and their 404 (`ApiError`); the catalogues' route lists `activities.json` among its files and `Activities` among its answers.
_Acceptance:_ WHEN `/openapi.json` is read, THE SYSTEM SHALL describe the three routes with their patterns and schemas, and list `activities.json` and `Activities` for the catalogues.

## 5. Non-functional requirements

- **Memory and speed:** as `002`'s: files streamed from disk, nothing held. The directory (the largest file, about 3 MB compressed in the legacy) answers gzipped in under 300 ms on the Mac, and a card file in under 50 ms; measured with indudex.com's own files, as `002`'s T011 and `003`'s were, and recorded in `tasks.md`.
- **Order of work:** indudex-scrapper's PR #8 merged first, then this feature's PR, so each CI is green when it is merged.

## 6. Edge cases

- A country listed in the directory with no register file (most countries): its file answers 404 `no-such-file`; the web knows from the directory's counts which countries have one.
- A version kept from before the processor wrote cards or activities: those files 404 `no-such-file`.
- A card file the processor wrote with no company filed in it: answered as stored.

## 7. Out of scope

- One company's card by its key (the owner, 2026-12-04: the web reads the file).
- Searching the directory: the web's, in the browser.
- One offer by its id: `006-offer-detail`.

## 8. Completion criteria

- FR-1 to FR-6 pass their acceptance tests, and `pnpm lint && pnpm format:check && pnpm typecheck && pnpm test:run && pnpm build && pnpm schemas:check` is green against the scrapper's merged `main`.
- The measurement of section 5 is recorded in `tasks.md`.

## 9. Open questions

- None. (2026-12-04: numbered 005, before the offer detail; the cards served by file.)
