import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import type { Context } from "hono";
import { PublishedIndex } from "../../shared/published/dataset.js";
import {
  type ApiErrorCode,
  CACHE_CURRENT,
  CACHE_NONE,
  errorAnswer,
  storedJson,
} from "./answers.js";
import type { DatasetFolder } from "./dataset-folder.js";

/** GET /pile: the current version and its index, in one answer. */
export const Pile = z
  .strictObject({
    version: z.string().regex(/^\d{8}T\d{6}Z$/),
    index: PublishedIndex,
  })
  .openapi("Pile");

const pileRoute = createRoute({
  method: "get",
  path: "/pile",
  summary: "The current version of the pile and its index",
  description:
    "What a search reads first: which version is current, and its index (families with their files by country, " +
    "the newest offers, the word index, the sources and their credit). The version's files are then read under " +
    "/pile/{version}/.",
  responses: {
    200: {
      description: "The current version and its index",
      content: { "application/json": { schema: Pile } },
    },
    404: errorAnswer("No version published yet (`not-published`)"),
    503: errorAnswer(
      "The pointer to the current version cannot be read and no version was read before (`dataset-unavailable`)",
    ),
  },
});

const failure = (c: Context, error: ApiErrorCode, status: 404 | 503) =>
  c.json({ error }, status, { "Cache-Control": CACHE_NONE });

// The routes of the published dataset, for src/app.ts.
export function pileRoutes(dataset: DatasetFolder) {
  const app = new OpenAPIHono();
  // The current version's index, read once per version and never parsed (FR-3).
  let held: { version: string; text: string } | null = null;

  app.openapi(pileRoute, async (c) => {
    const current = await dataset.current();
    if (current.state === "none") return failure(c, "not-published", 404);
    if (current.state === "broken")
      return failure(c, "dataset-unavailable", 503);
    const { version } = current;
    if (held?.version !== version) {
      const text = await dataset.readText(version, "index.json");
      if (text === null) return failure(c, "dataset-unavailable", 503);
      held = { version, text: text.trim() };
    }
    return storedJson<z.infer<typeof Pile>>(
      `{"version":"${version}","index":${held.text}}`,
      { "Cache-Control": CACHE_CURRENT },
    );
  });

  return app;
}
