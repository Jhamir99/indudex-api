# MEMORY

Working memory of indudex-api. Rules for keeping it: see "Memory" in `AGENTS.md`. Last updated: 2026-12-02.

## Current state

- Repo created on 2026-12-02 from the Hono starter moved out of indudex-scrapper (`001-service`, done): `/health`, `/openapi.json`, CORS, Dockerfile, `docker-compose.yml` with the web, CI. Same tooling as the scrapper.
- `002-published-dataset` built (T001-T009, 2026-12-02): `/pile`, `/pile/status`, `/pile/{version}/…`, compressed, logged by route pattern; schemas copied from the scrapper and checked. Pending: T010's live Docker check and T011's measurement with a real version (none on the Mac: the scrapper is not deployed yet; synthetic 4 MB shard: 40 ms gzipped). Then indudex-web runs `pnpm api:types` and specifies its `004-offer-pile`.

## Decisions

- 2026-12-02 (owner): a repo of its own, Hono, as the scrapper's `AGENTS.md` foresaw. The published dataset's Zod schemas are **copied** from the scrapper with a check that both copies are equal (no shared package). The pile's files are served by version, cached for good, beside typed endpoints for the small parts. Why: the repos already copy what they share (the title rules), and versioned paths never mix two builds in a cache.

## Mistakes to avoid

- `pnpm lint | tail` (any pipe) hides a failing check and lets a commit through: the pre-commit hook does not typecheck. Run the checks with `&&` and no pipe.
- @hono/zod-openapi refuses `c.body` and a plain `Response` on a route declared as JSON: use `storedJson`.

- Never `npm install` (pnpm only); never bypass the pre-commit hook with `--no-verify`.
