# Spec: Offer detail

Status: in progress (2026-12-04). From the owner's answers of 2026-12-04: indudex-scrapper files each offer's published record by a hash of its id in 4,096 files (its `022-offer-lookup`), with the offers gone in the last 60 days; this API serves those files by version and number without reading them, as it serves the company cards (`005`); indudex-web works out the file from the id for its offer page.

## 1. Context and goal

A link to one offer (`/<locale>/offer/<id>` on the web) must show it without downloading the pile. The processor writes `lookup/<n>.json` in each version.

**Goal:** serve a version's lookup files.

**Why:** the web's server renders one offer from one small file; an offer that left the pile is still found as gone, so the page can send its visitor to a similar search.

## 2. Users

- **indudex-web**'s server (its offer page) and its browser.

## 3. Functional requirements

**FR-1 — A lookup file by version and number.**
`GET /pile/{version}/lookup/{n}.json` shall answer the file as stored, `n` from 0 to 4,095 written without leading zeros, cached for good and compressed when asked, as the version's other files.
_Acceptance:_ WHEN a kept version has the file, THE SYSTEM SHALL answer 200 with its bytes and `Cache-Control: public, max-age=31536000, immutable`.

**FR-2 — What is not there.**
_Acceptance:_ WHEN the number is out of range or not written as the processor writes it, or the version holds no such file (no offer hashes to it), THE SYSTEM SHALL answer 404 `no-such-file`, never cached; WHEN the version is not kept, 404 `no-such-version`.

**FR-3 — Described.**
_Acceptance:_ WHEN `/openapi.json` is asked for, THE SYSTEM SHALL describe the route with `PublishedOfferLookup` as its answer, the schema copied from indudex-scrapper byte for byte.

## 4. Non-functional requirements

- The API never parses the file (as `002` and `005`).

## 5. Edge cases

- An id the web holds that was never published: the file may exist without it; the web says the offer is gone with no similar search.

## 6. Out of scope

- An answer per offer (`/offer/{id}`): the web works out the file; the API stays a file server.

## 7. Completion criteria

FR-1 to FR-3 tested; every check and `schemas:check` against indudex-scrapper green.

## 8. Open questions

None.
