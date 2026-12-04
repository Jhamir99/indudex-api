# Features

One folder per feature, `NNN-<feature>/`, numbered in the order the features must be built: `spec.md` (what and why, written with `/spec`), `plan.md` (how, generated from the spec) and `tasks.md` (generated from the plan). A feature's code lives in `src/features/<feature>/` (no number); what two or more features use lives in `src/shared/`.

Status: **outline** (context and references only; requirements still to write with `/spec`), **draft** (spec written), **planned** (plan and tasks approved), **in progress**, **done**.

The repo was created on 2026-12-02 from the starter indudex-scrapper carried (`001`). The features follow what indudex-web needs, in its order: the pile for its search screen (web `004-offer-pile` to `006-results`) first, then what its later pages read.

## Order

A feature starts when the ones before it are closed.

| #   | Feature                                     | Status      | What it covers                                                                        |
| --- | ------------------------------------------- | ----------- | ------------------------------------------------------------------------------------- |
| 001 | [service](001-service/)                     | done        | Hono app, `/health`, `/openapi.json`, CORS, Docker, compose with the web, CI          |
| 002 | [published-dataset](002-published-dataset/) | done        | Read `current.json`, the schemas' copy, the pile's files by version, index and status |
| 003 | [catalogues](003-catalogues/)               | done        | The published catalogues, by version, with their sources' licences                    |
| 004 | [cv-titles](004-cv-titles/)                 | done        | The job titles' catalogue for the web's CV reader (`family-titles.json`), by version  |
| 005 | [company-directory](005-company-directory/) | in progress | The directory, the registers' companies, the cards and the activities, by version     |
| 006 | [offer-detail](006-offer-detail/)           | outline     | One offer by its id, in the current version                                           |

Why this order: `002` is all the web's search screen needs to download and match offers; `003` gives the web the catalogues its plate names by position (the sources it must credit are in the index `002` serves); `004` serves the job titles the web's CV reader (`007-cv-reader`) needs, put before the others on 2026-12-04 since that reader waits on it; `005` serves the web's Index (`010-company-directory`), put before the offer detail on 2026-12-04 since the Index waits on it; `006` serves a page nothing asks for yet.
