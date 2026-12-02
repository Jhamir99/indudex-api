import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { Readable } from "node:stream";
import type { Context } from "hono";
import {
  PublishedIndex,
  PublishedPlaces,
  PublishedRegions,
  PublishedStatus,
  Today,
} from "../../shared/published/dataset.js";
import { OffersPart } from "../../shared/published/offer.js";
import {
  OffersBlock,
  WordCountry,
  WordPairs,
  WordPieces,
} from "../../shared/published/words.js";
import {
  type ApiErrorCode,
  CACHE_CURRENT,
  CACHE_NONE,
  CACHE_VERSION,
  errorAnswer,
  storedJson,
} from "./answers.js";
import type { DatasetFolder } from "./dataset-folder.js";
import {
  OffersFileParameter,
  VersionParameter,
  WordsFileParameter,
} from "./file-names.js";

/** GET /pile: the current version and its index, in one answer. */
export const Pile = z
  .strictObject({
    version: z.string().regex(/^\d{8}T\d{6}Z$/),
    index: PublishedIndex,
  })
  .openapi("Pile");

const UNAVAILABLE = errorAnswer(
  "The pointer to the current version cannot be read and no version was read before (`dataset-unavailable`)",
);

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
    503: UNAVAILABLE,
  },
});

const statusRoute = createRoute({
  method: "get",
  path: "/pile/status",
  summary: "How the current version was built",
  description:
    "What the processor found, why the rest was left out, the duplicates and the offers by country. Read by people, " +
    "not by a search.",
  responses: {
    200: {
      description: "The current version's status",
      content: { "application/json": { schema: PublishedStatus } },
    },
    404: errorAnswer(
      "No version published yet (`not-published`), or the version has no status (`no-such-file`)",
    ),
    503: UNAVAILABLE,
  },
});

const MISSING_IN_VERSION = errorAnswer(
  "The version is not kept (`no-such-version`: read `GET /pile` again) or has no such file (`no-such-file`)",
);

// A route to one file of a version, cached for good (FR-7).
const versionOnly = z.object({ version: VersionParameter });

function versionRoute<
  Schema extends z.ZodType,
  Params extends z.ZodObject = typeof versionOnly,
>(path: string, summary: string, schema: Schema, params?: Params) {
  return createRoute({
    method: "get",
    path,
    summary,
    request: { params: (params ?? versionOnly) as Params },
    responses: {
      200: {
        description: `${summary}, as published; never changes under this path`,
        content: { "application/json": { schema } },
      },
      404: MISSING_IN_VERSION,
    },
  });
}

const indexRoute = versionRoute(
  "/pile/{version}/index.json",
  "A version's index",
  PublishedIndex,
);
const offersRoute = versionRoute(
  "/pile/{version}/offers/{file}",
  "A part of the pile: the offers of a family in a country, or the newest",
  OffersPart,
  z.object({ version: VersionParameter, file: OffersFileParameter }),
);
const WordFile = z
  .union([WordPieces, WordPairs, WordCountry, OffersBlock])
  .openapi("WordFile");
const wordsRoute = versionRoute(
  "/pile/{version}/words/{file}",
  "A file of the word index",
  WordFile,
  z.object({ version: VersionParameter, file: WordsFileParameter }),
);
const placesRoute = versionRoute(
  "/pile/{version}/places.json",
  "The towns with offers, and the names not to take for a town alone",
  PublishedPlaces,
);
const regionsRoute = versionRoute(
  "/pile/{version}/regions.json",
  "The regions and provinces with offers",
  PublishedRegions,
);
const todayRoute = versionRoute(
  "/pile/{version}/today.json",
  "The front page's offers",
  Today,
);

const failure = <Status extends 404 | 503>(
  c: Context,
  error: ApiErrorCode,
  status: Status,
) => c.json({ error }, status, { "Cache-Control": CACHE_NONE });

// The routes of the published dataset, for src/app.ts.
export function pileRoutes(dataset: DatasetFolder) {
  // A name the routes do not accept is a file that is not there (FR-7), not a bad request.
  const app = new OpenAPIHono({
    defaultHook: (result, c) => {
      if (result.success) return;
      const badVersion = result.error.issues.some(
        (issue) => issue.path[0] === "version",
      );
      return failure(c, badVersion ? "no-such-version" : "no-such-file", 404);
    },
  });
  // The current version's index, read once per version and never parsed (FR-3).
  let held: { version: string; text: string } | null = null;

  // A stored file streamed as it is (FR-3), with its cache rule; null when it is not there.
  async function fileAnswer<Data>(
    version: string,
    path: string,
    cache: string,
  ) {
    const opened = await dataset.openFile(version, path);
    if (!opened) return null;
    return storedJson<Data>(
      Readable.toWeb(opened.stream) as ReadableStream<Uint8Array>,
      { "Cache-Control": cache, "Content-Length": String(opened.size) },
    );
  }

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

  app.openapi(statusRoute, async (c) => {
    const current = await dataset.current();
    if (current.state === "none") return failure(c, "not-published", 404);
    if (current.state === "broken")
      return failure(c, "dataset-unavailable", 503);
    return (
      (await fileAnswer<z.infer<typeof PublishedStatus>>(
        current.version,
        "status.json",
        CACHE_CURRENT,
      )) ?? failure(c, "no-such-file", 404)
    );
  });

  // One file of a version on disk; which of the two is missing tells the web whether to read /pile again.
  async function versionFile<Data>(c: Context, version: string, path: string) {
    const answer = await fileAnswer<Data>(version, path, CACHE_VERSION);
    if (answer) return answer;
    const kept = await dataset.hasVersion(version);
    return failure(c, kept ? "no-such-file" : "no-such-version", 404);
  }

  app.openapi(indexRoute, (c) =>
    versionFile<z.infer<typeof PublishedIndex>>(
      c,
      c.req.valid("param").version,
      "index.json",
    ),
  );
  app.openapi(offersRoute, (c) => {
    const { version, file } = c.req.valid("param");
    return versionFile<z.infer<typeof OffersPart>>(
      c,
      version,
      `offers/${file}`,
    );
  });
  app.openapi(wordsRoute, (c) => {
    const { version, file } = c.req.valid("param");
    return versionFile<z.infer<typeof WordFile>>(c, version, `words/${file}`);
  });
  app.openapi(placesRoute, (c) =>
    versionFile<z.infer<typeof PublishedPlaces>>(
      c,
      c.req.valid("param").version,
      "places.json",
    ),
  );
  app.openapi(regionsRoute, (c) =>
    versionFile<z.infer<typeof PublishedRegions>>(
      c,
      c.req.valid("param").version,
      "regions.json",
    ),
  );
  app.openapi(todayRoute, (c) =>
    versionFile<z.infer<typeof Today>>(
      c,
      c.req.valid("param").version,
      "today.json",
    ),
  );

  return app;
}
