import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { errorAnswer } from "../../shared/dataset/answers.js";
import type { DatasetFolder } from "../../shared/dataset/dataset-folder.js";
import {
  notFoundOnBadParameters,
  VersionParameter,
} from "../../shared/dataset/parameters.js";
import { versionFile } from "../../shared/dataset/version-file.js";
import { PublishedOfferLookup } from "../../shared/published/dataset.js";
import { LookupFileParameter } from "./file-names.js";

// One offer by its id (spec FR-1 to FR-3): the file the processor filed it in, served as stored.

const lookupRoute = createRoute({
  method: "get",
  path: "/pile/{version}/lookup/{file}",
  summary: "A file of offers by id",
  description:
    "The offers whose ids hash to this file, each under its id, and those gone from the pile in the last 60 days (title, families, country), for a similar search.",
  request: {
    params: z.object({ version: VersionParameter, file: LookupFileParameter }),
  },
  responses: {
    200: {
      description: "The offers, as published; never changes under this path",
      content: { "application/json": { schema: PublishedOfferLookup } },
    },
    404: errorAnswer(
      "The version is not kept (`no-such-version`: read `GET /pile` again), or it has no such file (`no-such-file`)",
    ),
  },
});

// The offer detail's route, for src/app.ts.
export function offerRoutes(dataset: DatasetFolder) {
  const app = new OpenAPIHono({ defaultHook: notFoundOnBadParameters });
  app.openapi(lookupRoute, (c) => {
    const { version, file } = c.req.valid("param");
    return versionFile<z.infer<typeof PublishedOfferLookup>>(
      c,
      dataset,
      version,
      `lookup/${file}`,
    );
  });
  return app;
}
