# Spec: Company directory

Status: outline. Context, scope and references only; the requirements are written with `/spec` before planning.

## Context and goal

The processor publishes the employers' directory (`companies.json`, `companies/<country>.json`) and each company's card (`cards/<n>.json`, 512 files by key). indudex-web's `010-company-directory` shows them.

**Goal:** serve the directory and a company's card, typed, for the current version.

## Scope

- The directory, whole or by country; one company's card by its key.

## Depends on

- `002-published-dataset`.

## References

- indudex-scrapper: `features/008-companies/spec.md`, `src/shared/schemas/published/dataset.ts`.
