import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { errorAnswer } from "../../shared/dataset/answers.js";
import type { DatasetFolder } from "../../shared/dataset/dataset-folder.js";
import {
  notFoundOnBadParameters,
  VersionParameter,
} from "../../shared/dataset/parameters.js";
import { versionFile } from "../../shared/dataset/version-file.js";
import {
  PublishedCompanies,
  PublishedCompanyCards,
  RegisterCompanies,
} from "../../shared/published/dataset.js";
import { CardFileParameter, RegisterFileParameter } from "./file-names.js";

// The company directory (spec FR-1 to FR-6): a version's directory, each country's register companies and the cards
// the web's Index reads, served as stored, as 002 serves a version's files.

const missing = errorAnswer(
  "The version is not kept (`no-such-version`: read `GET /pile` again), or it has no such file (`no-such-file`)",
);

const directoryRoute = createRoute({
  method: "get",
  path: "/pile/{version}/companies.json",
  summary: "The directory of a version",
  description:
    "Every employer the site has listed: its offers today, the group it hires most for, its offers by place, its town; the groups' names; how many register companies each country lists.",
  request: { params: z.object({ version: VersionParameter }) },
  responses: {
    200: {
      description: "The directory, as published; never changes under this path",
      content: { "application/json": { schema: PublishedCompanies } },
    },
    404: missing,
  },
});

const registerRoute = createRoute({
  method: "get",
  path: "/pile/{version}/companies/{file}",
  summary: "A country's register companies",
  description:
    "The companies of a country's open register (name, NUTS 3 region, town, website); only countries with a register have one.",
  request: {
    params: z.object({
      version: VersionParameter,
      file: RegisterFileParameter,
    }),
  },
  responses: {
    200: {
      description: "The country's register companies, as published",
      content: { "application/json": { schema: RegisterCompanies } },
    },
    404: missing,
  },
});

const cardsRoute = createRoute({
  method: "get",
  path: "/pile/{version}/cards/{file}",
  summary: "A file of company cards",
  description:
    "The panels of the companies filed in this file, each under its key; the web reads the file once for all of them.",
  request: {
    params: z.object({ version: VersionParameter, file: CardFileParameter }),
  },
  responses: {
    200: {
      description: "The cards, as published",
      content: { "application/json": { schema: PublishedCompanyCards } },
    },
    404: missing,
  },
});

// The directory's routes, for src/app.ts.
export function companyRoutes(dataset: DatasetFolder) {
  const app = new OpenAPIHono({ defaultHook: notFoundOnBadParameters });
  app.openapi(directoryRoute, (c) => {
    const { version } = c.req.valid("param");
    return versionFile<z.infer<typeof PublishedCompanies>>(
      c,
      dataset,
      version,
      "companies.json",
    );
  });
  app.openapi(registerRoute, (c) => {
    const { version, file } = c.req.valid("param");
    return versionFile<z.infer<typeof RegisterCompanies>>(
      c,
      dataset,
      version,
      `companies/${file}`,
    );
  });
  app.openapi(cardsRoute, (c) => {
    const { version, file } = c.req.valid("param");
    return versionFile<z.infer<typeof PublishedCompanyCards>>(
      c,
      dataset,
      version,
      `cards/${file}`,
    );
  });
  return app;
}
