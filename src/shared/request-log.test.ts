import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { requestLog } from "./request-log.js";

// An app shaped like the API's: the log first, routes mounted from a sub-app.
function appLogging() {
  const lines: string[] = [];
  const pile = new Hono();
  pile.get("/pile/:version/offers/:file", (c) =>
    c.json({ error: "no-such-version" }, 404),
  );
  pile.get("/pile", (c) => c.json({}));
  const app = new Hono();
  app.use(
    "*",
    requestLog((line) => lines.push(line)),
  );
  app.get("/health", (c) => c.json({ status: "ok" }));
  app.route("/", pile);
  return { app, lines };
}

describe("request logs (published dataset FR-11)", () => {
  it("log a shard's request by its route's pattern, never by the file it names", async () => {
    const { app, lines } = appLogging();
    await app.request("/pile/20261202T100000Z/offers/2144-es.json?q=secret", {
      headers: { "X-Forwarded-For": "203.0.113.9", Cookie: "a=b" },
    });
    expect(lines).toHaveLength(1);
    const line = JSON.parse(lines[0]!);
    expect(line).toEqual({
      method: "GET",
      route: "/pile/:version/offers/:file",
      status: 404,
      ms: expect.any(Number),
    });
    for (const secret of [
      "2144",
      "-es",
      "20261202",
      "secret",
      "203.0.113.9",
      "a=b",
    ])
      expect(lines[0]).not.toContain(secret);
  });

  it("log a request no route answers as *", async () => {
    const { app, lines } = appLogging();
    await app.request("/admin/users");
    expect(JSON.parse(lines[0]!)).toMatchObject({ route: "*", status: 404 });
    expect(lines[0]).not.toContain("admin");
  });

  it("log every route the same way, one line each", async () => {
    const { app, lines } = appLogging();
    await app.request("/health");
    await app.request("/pile");
    expect(lines.map((line) => JSON.parse(line).route)).toEqual([
      "/health",
      "/pile",
    ]);
  });
});
