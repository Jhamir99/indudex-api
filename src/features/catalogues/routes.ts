import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import {
  Countries,
  Activities,
  Degrees,
  Families,
  FamilyTitles,
  Languages,
  Occupations,
  Seniority,
  Vetoes,
} from "../../shared/catalogues/schemas.js";
import { errorAnswer } from "../../shared/dataset/answers.js";
import type { DatasetFolder } from "../../shared/dataset/dataset-folder.js";
import {
  notFoundOnBadParameters,
  VersionParameter,
} from "../../shared/dataset/parameters.js";
import { versionFile } from "../../shared/dataset/version-file.js";

// The catalogues each version holds (catalogues spec FR-1), in indudex-scrapper's order (PUBLISHED_FILES there): the
// eight copied from its files (the registers' activities since 005-company-directory), then the job titles it builds for the web's CV reader (CV titles spec, 004). The
// processor's other catalogues are never published.
export const CATALOGUE_FILES = [
  "families.json",
  "occupations.json",
  "countries.json",
  "languages.json",
  "degrees.json",
  "seniority.json",
  "vetoes.json",
  "activities.json",
  "family-titles.json",
] as const;

/** A catalogue as published: its `about` header (sources and licences), then its entries (in their fixed order, but for
 * the job titles, keyed by family id). */
const Catalogue = z
  .union([
    Families,
    Occupations,
    Countries,
    Languages,
    Degrees,
    Seniority,
    Vetoes,
    Activities,
    FamilyTitles,
  ])
  .openapi("Catalogue");

// A file name, not a name before ".json": Hono reads `{name}.json` as one parameter called "name.json".
const CatalogueFileParameter = z.enum(CATALOGUE_FILES).openapi({
  param: { name: "file", in: "path" },
  example: "families.json",
  description:
    "A catalogue: the positional ones' order is what a profile code stores; family-titles.json is keyed by family id",
});

const catalogueRoute = createRoute({
  method: "get",
  path: "/pile/{version}/catalogues/{file}",
  summary: "A catalogue of a version",
  description:
    "Families, occupations, countries, languages, degrees, seniority levels, vetoes, or each family's job titles " +
    "(for reading a CV in the browser), as the version was built " +
    "with them, the sources and their licences in `about`. Read with the offers of the same version.",
  request: {
    params: z.object({
      version: VersionParameter,
      file: CatalogueFileParameter,
    }),
  },
  responses: {
    200: {
      description: "The catalogue, as published; never changes under this path",
      content: { "application/json": { schema: Catalogue } },
    },
    404: errorAnswer(
      "The version is not kept (`no-such-version`: read `GET /pile` again), or it has no such catalogue (`no-such-file`)",
    ),
  },
});

// The catalogues' route, for src/app.ts.
export function catalogueRoutes(dataset: DatasetFolder) {
  const app = new OpenAPIHono({ defaultHook: notFoundOnBadParameters });
  app.openapi(catalogueRoute, (c) => {
    const { version, file } = c.req.valid("param");
    return versionFile<z.infer<typeof Catalogue>>(
      c,
      dataset,
      version,
      `catalogues/${file}`,
    );
  });
  return app;
}
