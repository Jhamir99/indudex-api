import { z } from "@hono/zod-openapi";
import { VERSION_NAME } from "./pointer.js";

// The names a version's routes accept (FR-7). The folder checks every path again (DatasetFolder), so a name these
// let through can still never leave its version.

/** A version: its build's UTC time. */
export const VersionParameter = z
  .string()
  .regex(VERSION_NAME)
  .openapi({
    param: { name: "version", in: "path" },
    example: "20261202T100000Z",
    description: "The version, as `GET /pile` names it",
  });

/** A part of the pile: offers/<family>-<country>[-n].json, offers/latest[-n].json, offers/latest-optional.json. */
export const OffersFileParameter = z
  .string()
  .regex(/^[a-z0-9-]+\.json$/)
  .openapi({
    param: { name: "file", in: "path" },
    example: "2144-es.json",
    description: "A file the index names under `offers/`",
  });

/** A file of the word index: t-<n>.json, b-<n>.json, c-<country>.json, o-<n>.json. */
export const WordsFileParameter = z
  .string()
  .regex(/^(?:[tbo]-\d+|c-[a-z]{2})\.json$/)
  .openapi({
    param: { name: "file", in: "path" },
    example: "t-17.json",
    description: "A file of the word index (`t-`, `b-`, `c-`, `o-`)",
  });
