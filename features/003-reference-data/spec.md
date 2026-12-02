# Spec: Reference data

Status: outline. Context, scope and references only; the requirements are written with `/spec` before planning.

## Context and goal

The web's plate names occupations, countries, languages and degrees by their position in the catalogues (`indudex-web` `003-plate`, `CatalogueIds`), and the web must credit each source as its licence asks. The processor publishes the catalogues it owns and the sources with their licence and credit.

**Goal:** serve the published catalogues and the sources, typed, for the current version.

## Scope

- The catalogues the processor publishes (`publishedCatalogues`, `CATALOGUE_VERSION` in indudex-scrapper), each in its published order (positional catalogues only grow at the end).
- The sources with their licence and credit (from `index.json`).

## Depends on

- `002-published-dataset`.

## References

- indudex-scrapper: `src/shared/catalogues/` (`CATALOGUES`, `publishedCatalogues`), `catalogues/positions.json`.
- indudex-web: `features/003-plate/plan.md`, `test-fixtures/catalogue-ids.json`.
