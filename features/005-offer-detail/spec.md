# Spec: Offer detail

Status: outline. Context, scope and references only; the requirements are written with `/spec` before planning.

## Context and goal

An offer has a stable id, the same in every locale. A link to one offer (shared, or opened from a seen mark) needs it without downloading the shard that holds it.

**Goal:** one offer by its id, in the current version.

## Scope

- `GET` one offer by id; 404 when it is not in the current version (expired or removed).
- Never the advert's own text: the offer as published (title in every locale, employer, place, link to the source).

## Depends on

- `002-published-dataset`.

## Open questions

- Whether indudex-web needs it at all (web `006-results`), and how the API finds an offer by id (an index built when `current` moves, or a lookup file the processor writes).
