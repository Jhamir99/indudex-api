import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { DatasetFolder } from "./shared/dataset/dataset-folder.js";

// No dataset: these routes do not read it.
const app = createApp({
  dataset: new DatasetFolder("/nonexistent/published"),
  log: () => {},
});

describe("GET /health", () => {
  it("reports that the API is up", async () => {
    const response = await app.request("/health");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });
});

describe("CORS", () => {
  it("allows the frontend origin", async () => {
    const response = await app.request("/health", {
      headers: { Origin: "http://localhost:3000" },
    });

    expect(response.headers.get("Access-Control-Allow-Origin")).toBe(
      "http://localhost:3000",
    );
  });

  it("does not allow other origins", async () => {
    const response = await app.request("/health", {
      headers: { Origin: "https://evil.example" },
    });

    expect(response.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });
});

describe("GET /openapi.json", () => {
  it("describes the health route and its schema", async () => {
    const response = await app.request("/openapi.json");
    const spec = await response.json();

    expect(response.status).toBe(200);
    expect(spec.openapi).toBe("3.1.0");
    expect(spec.paths["/health"].get).toBeDefined();
    expect(spec.components.schemas.Health).toBeDefined();
  });
});

describe("the request log", () => {
  it("is wired first, one line per request", async () => {
    const lines: string[] = [];
    const logged = createApp({
      dataset: new DatasetFolder("/nonexistent/published", { log: () => {} }),
      log: (line) => lines.push(line),
    });
    await logged.request("/health");
    expect(lines.map((line) => JSON.parse(line))).toEqual([
      { method: "GET", route: "/health", status: 200, ms: expect.any(Number) },
    ]);
  });
});
