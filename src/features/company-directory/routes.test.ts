import { rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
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

async function appOver(options: { leaveOut?: string[] } = {}) {
  const dataset = await writeTestDataset(options);
  datasets.push(dataset);
  const lines: string[] = [];
  const app = createApp({
    dataset: new DatasetFolder(dataset.folder, { log: () => {} }),
    log: (line) => lines.push(line),
  });
  return { app, lines, ...dataset };
}

const FILES = [
  "companies.json",
  "companies/no.json",
  "cards/0.json",
  "cards/511.json",
];

describe("a version's directory, registers and cards (company directory FR-1 to FR-3)", () => {
  it("answers each file of the current and of an older version as stored, cached for good", async () => {
    const { app, files } = await appOver();
    for (const version of [CURRENT, OLDER])
      for (const file of FILES) {
        const response = await app.request(`/pile/${version}/${file}`);
        expect([
          file,
          response.status,
          response.headers.get("Cache-Control"),
          await response.text(),
        ]).toEqual([
          file,
          200,
          "public, max-age=31536000, immutable",
          files[version]?.[file],
        ]);
      }
  });

  it("gzips the directory when asked", async () => {
    const { app, folder } = await appOver();
    const directory = JSON.stringify({
      v: 2,
      companies: Array.from({ length: 300 }, (_, i) => [
        `Company ${i}`,
        i,
        "technicians",
        {},
        "Vic",
        "ES511",
      ]),
    });
    await writeFile(join(folder, CURRENT, "companies.json"), directory);
    const response = await app.request(`/pile/${CURRENT}/companies.json`, {
      headers: { "Accept-Encoding": "gzip" },
    });
    expect(response.headers.get("Content-Encoding")).toBe("gzip");
    expect(
      gunzipSync(Buffer.from(await response.arrayBuffer())).toString("utf8"),
    ).toBe(directory);
  });

  it("is logged by each route's pattern", async () => {
    const { app, lines } = await appOver();
    for (const file of ["companies.json", "companies/no.json", "cards/0.json"])
      await app.request(`/pile/${CURRENT}/${file}`);
    expect(lines.map((line) => JSON.parse(line).route)).toEqual([
      "/pile/:version/companies.json",
      "/pile/:version/companies/:file",
      "/pile/:version/cards/:file",
    ]);
  });
});

describe("what is not there (company directory FR-2, FR-3, FR-5)", () => {
  it("answers 404, never cached, saying whether the version or the file is missing", async () => {
    const { app, folder } = await appOver({ leaveOut: ["companies/no.json"] });
    await rm(join(folder, OLDER), { recursive: true });
    for (const [path, error] of [
      [`/pile/${CURRENT}/companies/no.json`, "no-such-file"],
      [`/pile/${CURRENT}/companies/fr.json`, "no-such-file"],
      [`/pile/${CURRENT}/companies/NO.json`, "no-such-file"],
      [`/pile/${CURRENT}/companies/nor.json`, "no-such-file"],
      [`/pile/${CURRENT}/companies/..%2Fcompanies.json`, "no-such-file"],
      [`/pile/${CURRENT}/cards/512.json`, "no-such-file"],
      [`/pile/${CURRENT}/cards/007.json`, "no-such-file"],
      [`/pile/${CURRENT}/cards/-1.json`, "no-such-file"],
      [`/pile/${CURRENT}/cards/a.json`, "no-such-file"],
      [`/pile/${CURRENT}/cards/12.json`, "no-such-file"],
      [`/pile/${OLDER}/companies.json`, "no-such-version"],
      [`/pile/notaversion/cards/0.json`, "no-such-version"],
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

describe("the directory in /openapi.json (company directory FR-6)", () => {
  it("describes the three routes with their patterns and named schemas", async () => {
    const { app } = await appOver();
    const spec = await (await app.request("/openapi.json")).json();
    const schemaOf = (path: string) =>
      spec.paths[path].get.responses["200"].content["application/json"].schema;
    expect(schemaOf("/pile/{version}/companies.json")).toEqual({
      $ref: "#/components/schemas/PublishedCompanies",
    });
    expect(schemaOf("/pile/{version}/companies/{file}")).toEqual({
      $ref: "#/components/schemas/RegisterCompanies",
    });
    expect(schemaOf("/pile/{version}/cards/{file}")).toEqual({
      $ref: "#/components/schemas/PublishedCompanyCards",
    });
    const fileOf = (path: string) =>
      spec.paths[path].get.parameters.find(
        (parameter: { name: string }) => parameter.name === "file",
      ).schema.pattern;
    expect(fileOf("/pile/{version}/companies/{file}")).toBe(
      "^[a-z]{2}\\.json$",
    );
    expect(fileOf("/pile/{version}/cards/{file}")).toBe(
      "^(?:0|[1-9]\\d{0,2})\\.json$",
    );
    for (const path of [
      "/pile/{version}/companies.json",
      "/pile/{version}/companies/{file}",
      "/pile/{version}/cards/{file}",
    ])
      expect(Object.keys(spec.paths[path].get.responses)).toEqual([
        "200",
        "404",
      ]);
  });
});
