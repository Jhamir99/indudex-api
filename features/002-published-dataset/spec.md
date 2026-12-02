# Spec: Published dataset

Status: outline. Context, scope and references only; the requirements are written with `/spec` before planning.

## Context and goal

indudex-scrapper's processor publishes whole versions of the dataset (`published/<version>/`) and only then moves `published/current.json` (`{ version }`); it keeps the last three versions. The browser downloads only the parts of the pile a profile names (shards by family and country, the newest offers, the word index) and filters them itself (indudex-web `004-offer-pile`).

**Goal:** serve, read-only, the current version's index and status, and the pile's files of any kept version, typed and described in OpenAPI.

## Scope

- Read `current.json` from `PUBLISHED_DIR` (mounted read-only in Docker), and notice when it moves without a restart.
- The published dataset's Zod schemas **copied** from indudex-scrapper (`src/shared/schemas/published/`), with a check that fails when the copy differs from the scrapper's (decided 2026-12-02).
- Typed endpoints for the current version and its `index.json`, and its `status.json` (counts, when it was built and crawled).
- The pile's files by version under a path that names it (`offers/<family>-<country>[-n].json`, `offers/latest[-n].json`, `offers/latest-optional.json`, the word index's files, `places.json`, `regions.json`, `today.json`), with `Cache-Control: immutable`; an unknown or removed version answers 404 (or tells the client to reload the index).
- Compression, `ETag`, request logs without anything that identifies a visitor (`AGENTS.md`, "Privacy").
- `docker-compose.yml` mounts the processor's `published/` read-only.

## Depends on

- `001-service`; indudex-scrapper `010-publication` (done) and `011-title-translation` (done).

## References

- indudex-scrapper: `features/010-publication/spec.md` (every file of a version), `src/shared/schemas/published/{offer,dataset}.ts`, `src/shared/storage/published-dataset.ts`.
- Legacy: `packages/published-data`, `web/app/features/search/usePile.ts`, `app/lib/shards.ts`, `docs/research/{pile-memory,progressive-results}.md`.

## Open questions

- Paths and names of the routes; whether the API validates a file against its schema when it reads it, or trusts the processor's validation.
- How long a client may keep reading a version after `current` moves (the processor keeps three).
