# MEMORY

Working memory of indudex-api. Rules for keeping it: see "Memory" in `AGENTS.md`. Last updated: 2026-12-02.

## Current state

- Repo created on 2026-12-02 from the Hono starter moved out of indudex-scrapper (`001-service`, done): `/health`, `/openapi.json`, CORS, Dockerfile, `docker-compose.yml` with the web, CI. Same tooling as the scrapper.
- `002-published-dataset` done (2026-12-02): `/pile`, `/pile/status`, `/pile/{version}/…`, compressed, logged by route pattern, Docker with the dataset read-only; measured on indudex.com's own files (a 4.26 MB shard gzipped in about 60 ms). The CI job `schemas` is red until indudex-scrapper's PR #5 (word index schemas) is merged. To measure again on the server after the processor's first build. `003-catalogues` done (2026-12-02): `/pile/{version}/catalogues/{file}`, the seven published catalogues as stored; 002's serving pieces moved to `src/shared/dataset/`; indudex.com's catalogues are in our order (only their `_about` header differs). `004-cv-titles` done (2026-12-04): `family-titles.json` served with the other catalogues (eight names), its schemas copied from the scrapper after its PR #7 was merged (the CI's `schemas` job compares with the scrapper's `main`: merge the scrapper's PR first, then ours); a real one, 1.98 MB, answers gzipped (410 KB) in 45 ms median on the Mac. `005-company-directory` done (2026-12-04): `/pile/{version}/companies.json`, `companies/<cc>.json`, `cards/<n>.json` (0-511, by file: the web works out the file from the company's key), and `activities.json` among the catalogues (nine); measured on indudex.com's own files: the 4.2 MB directory gzipped (1.27 MB) in 125 ms median, a card file in 2 ms. indudex.com's legacy files differ from our processor's schema in two ways the API does not mind (it never validates): `companies.json` has a `more` count, and a card's town may have "" for its country. Next: indudex-web runs `pnpm api:types` for its `010-company-directory`; `006-offer-detail` (swapped with the directory on 2026-12-04) when the web asks for it.
- `006-offer-detail` done (2026-12-04): `/pile/{version}/lookup/{file}` (0 to 4095) serves indudex-scrapper's `022-offer-lookup` files as stored. CI's `schemas:check` reads the scrapper's `main`: it fails until the scrapper's 022 PR is merged.

## Decisions

- 2026-12-02 (owner): with no build of ours yet, measures use indudex.com's own published files (fetched politely, a few files): the legacy's shape is ours, but for `cc: ""` (ours writes `zz`).

- 2026-12-02 (owner): a repo of its own, Hono, as the scrapper's `AGENTS.md` foresaw. The published dataset's Zod schemas are **copied** from the scrapper with a check that both copies are equal (no shared package). The pile's files are served by version, cached for good, beside typed endpoints for the small parts. Why: the repos already copy what they share (the title rules), and versioned paths never mix two builds in a cache.

## Mistakes to avoid

- Never format the schemas' copies (`src/shared/published/`, `src/shared/catalogues/`, in `.prettierignore`): the scrapper does not format its `src/shared/catalogues/` and the two repos' Prettier differ, so a formatted copy fails `pnpm schemas:check`.
- A path parameter followed by text (`{name}.json`) is read by Hono as one parameter: use the whole file name.

- `pnpm lint | tail` (any pipe) hides a failing check and lets a commit through: the pre-commit hook does not typecheck. Run the checks with `&&` and no pipe.
- @hono/zod-openapi refuses `c.body` and a plain `Response` on a route declared as JSON: use `storedJson`.

- Never `npm install` (pnpm only); never bypass the pre-commit hook with `--no-verify`.
