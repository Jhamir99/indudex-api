# MEMORY

Working memory of indudex-api. Rules for keeping it: see "Memory" in `AGENTS.md`. Last updated: 2026-12-02.

## Current state

- Repo created on 2026-12-02 from the Hono starter moved out of indudex-scrapper (`001-service`, done): `/health`, `/openapi.json`, CORS, Dockerfile, `docker-compose.yml` with the web, CI. Same tooling as the scrapper.
- No data served yet. `002-published-dataset` spec drafted (2026-12-02: `/pile`, `/pile/{version}/…`, no validation of served files, compression in the API, `/pile/status` public). Plan and tasks drafted (11 tasks, T001 in the scrapper: the word index's schemas). Next: approve them, then build; then indudex-web runs `pnpm api:types` and plans its `004-offer-pile`.

## Decisions

- 2026-12-02 (owner): a repo of its own, Hono, as the scrapper's `AGENTS.md` foresaw. The published dataset's Zod schemas are **copied** from the scrapper with a check that both copies are equal (no shared package). The pile's files are served by version, cached for good, beside typed endpoints for the small parts. Why: the repos already copy what they share (the title rules), and versioned paths never mix two builds in a cache.

## Mistakes to avoid

- Never `npm install` (pnpm only); never bypass the pre-commit hook with `--no-verify`.
