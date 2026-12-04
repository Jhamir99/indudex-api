import { rm } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { DatasetFolder } from "../../shared/dataset/dataset-folder.js";
import {
  CURRENT,
  OLDER,
  type TestDataset,
  writeTestDataset,
} from "../../shared/dataset/test-dataset.js";

const datasets: TestDataset[] = [];

afterEach(async () => {
  for (const { folder } of datasets.splice(0))
    await rm(folder, { recursive: true, force: true });
});

async function appOver() {
  const dataset = await writeTestDataset();
  datasets.push(dataset);
  const lines: string[] = [];
  const app = createApp({
    dataset: new DatasetFolder(dataset.folder, { log: () => {} }),
    log: (line) => lines.push(line),
  });
  return { app, lines, ...dataset };
}

describe("a version's offers by id (offer detail FR-1)", () => {
  it("answers each lookup file of the current and an older version as stored, cached for good", async () => {
    const { app, files, lines } = await appOver();
    for (const version of [CURRENT, OLDER])
      for (const file of ["lookup/0.json", "lookup/4095.json"]) {
        const response = await app.request(`/pile/${version}/${file}`);
        expect([
          response.status,
          response.headers.get("Cache-Control"),
          await response.text(),
        ]).toEqual([
          200,
          "public, max-age=31536000, immutable",
          files[version]?.[file],
        ]);
      }
    expect(JSON.parse(lines[0] ?? "{}").route).toBe(
      "/pile/:version/lookup/:file",
    );
  });
});

describe("what is not there (offer detail FR-2)", () => {
  it("answers 404, never cached, saying whether the version or the file is missing", async () => {
    const { app, folder } = await appOver();
    await rm(join(folder, OLDER), { recursive: true });
    for (const [path, error] of [
      [`/pile/${CURRENT}/lookup/12.json`, "no-such-file"],
      [`/pile/${CURRENT}/lookup/4096.json`, "no-such-file"],
      [`/pile/${CURRENT}/lookup/0012.json`, "no-such-file"],
      [`/pile/${CURRENT}/lookup/-1.json`, "no-such-file"],
      [`/pile/${CURRENT}/lookup/a.json`, "no-such-file"],
      [`/pile/${CURRENT}/lookup/..%2Findex.json`, "no-such-file"],
      [`/pile/${OLDER}/lookup/0.json`, "no-such-version"],
      [`/pile/notaversion/lookup/0.json`, "no-such-version"],
    ] as const) {
      const response = await app.request(path);
      expect([
        path,
        response.status,
        response.headers.get("Cache-Control"),
        await response.json(),
      ]).toEqual([path, 404, "no-store", { error }]);
    }
  });
});

describe("the offers by id in /openapi.json (offer detail FR-3)", () => {
  it("describes the route with its pattern and named schema", async () => {
    const { app } = await appOver();
    const spec = await (await app.request("/openapi.json")).json();
    const route = spec.paths["/pile/{version}/lookup/{file}"].get;
    expect(route.responses["200"].content["application/json"].schema).toEqual({
      $ref: "#/components/schemas/PublishedOfferLookup",
    });
    expect(
      route.parameters.find((p: { name: string }) => p.name === "file").schema
        .pattern,
    ).toBe("^(?:0|[1-9]\\d{0,3})\\.json$");
    expect(Object.keys(route.responses)).toEqual(["200", "404"]);
    expect(spec.components.schemas.PublishedGoneOffer).toBeDefined();
  });
});
