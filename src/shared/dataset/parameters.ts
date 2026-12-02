import { z } from "@hono/zod-openapi";
import type { Hook } from "@hono/zod-openapi";
import { failure } from "./answers.js";
import { VERSION_NAME } from "./pointer.js";

// The parameters every route to a version's files shares.

/** A version: its build's UTC time. */
export const VersionParameter = z
  .string()
  .regex(VERSION_NAME)
  .openapi({
    param: { name: "version", in: "path" },
    example: "20261202T100000Z",
    description: "The version, as `GET /pile` names it",
  });

// The defaultHook of a sub-app serving a version's files: a name its routes do not accept is a file that is not
// there (published dataset FR-7), not a bad request; no-such-version when the version is the bad part.
export const notFoundOnBadParameters: Hook<any, any, any, any> = (
  result,
  c,
) => {
  if (result.success) return;
  const badVersion = result.error.issues.some(
    (issue) => issue.path[0] === "version",
  );
  return failure(c, badVersion ? "no-such-version" : "no-such-file", 404);
};
