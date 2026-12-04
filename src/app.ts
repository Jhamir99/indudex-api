import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { compress } from "hono/compress";
import { cors } from "hono/cors";
import { catalogueRoutes } from "./features/catalogues/index.js";
import { companyRoutes } from "./features/company-directory/index.js";
import { offerRoutes } from "./features/offer-detail/index.js";
import { pileRoutes } from "./features/published-dataset/index.js";
import type { DatasetFolder } from "./shared/dataset/dataset-folder.js";
import { requestLog } from "./shared/request-log.js";

export interface AppDependencies {
  dataset: DatasetFolder;
  // Where each request's line goes (FR-11); standard output by default.
  log?: (line: string) => void;
}

const HealthSchema = z
  .object({
    status: z.literal("ok"),
  })
  .openapi("Health");

const healthRoute = createRoute({
  method: "get",
  path: "/health",
  summary: "Check that the API is up",
  responses: {
    200: {
      description: "The API is up",
      content: {
        "application/json": { schema: HealthSchema },
      },
    },
  },
});

export function createApp({ dataset, log }: AppDependencies) {
  const app = new OpenAPIHono();

  app.use("*", requestLog(log));

  // The frontend calls the API from the browser (it downloads the pile's files directly).
  // CORS_ORIGIN is a comma-separated list of allowed frontend origins.
  const allowedOrigins = (process.env.CORS_ORIGIN ?? "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim());
  app.use("*", cors({ origin: allowedOrigins, allowMethods: ["GET"] }));
  // Compressed here rather than by a proxy, so it is the same locally, in Docker and behind any proxy (FR-8).
  app.use("*", compress());

  app.openapi(healthRoute, (c) => {
    return c.json({ status: "ok" } as const, 200);
  });

  app.route("/", pileRoutes(dataset));
  app.route("/", catalogueRoutes(dataset));
  app.route("/", companyRoutes(dataset));
  app.route("/", offerRoutes(dataset));

  // The contract the frontend generates its types and client from.
  app.doc31("/openapi.json", {
    openapi: "3.1.0",
    info: {
      title: "Indudex API",
      version: "0.1.0",
    },
  });

  return app;
}
