import { rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { DatasetFolder } from "../../shared/dataset/dataset-folder.js";
import {
  CATALOGUE_NAMES,
  CURRENT,
  OLDER,
  type TestDataset,
  writeTestDataset,
} from "../../shared/dataset/test-dataset.js";
import { CATALOGUE_FILES } from "./routes.js";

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

describe("a version's catalogues (catalogues FR-1)", () => {
  it("are the processor's nine, in its order, the job titles last (CV titles FR-1, company directory FR-4)", () => {
    expect(CATALOGUE_FILES).toEqual(
      CATALOGUE_NAMES.map((name) => `${name}.json`),
    );
    expect(CATALOGUE_FILES.at(-1)).toBe("family-titles.json");
  });

  it("answer each catalogue of the current and of an older version as stored, cached for good", async () => {
    const { app, files } = await appOver();
    for (const version of [CURRENT, OLDER])
      for (const file of CATALOGUE_FILES) {
        const response = await app.request(
          `/pile/${version}/catalogues/${file}`,
        );
        expect([
          file,
          response.status,
          response.headers.get("Cache-Control"),
          await response.text(),
        ]).toEqual([
          file,
          200,
          "public, max-age=31536000, immutable",
          files[version]?.[`catalogues/${file}`],
        ]);
      }
  });

  it("gzip a catalogue when asked, its about header kept", async () => {
    const { app, folder } = await appOver();
    // Over the 1 KB compression starts at, as every real catalogue is (occupations: ~296 KB).
    const occupations = JSON.stringify({
      about: { sources: [{ licence: "CC BY 4.0" }] },
      occupations: Array.from({ length: 200 }, (_, i) => ({
        code: `3115.${i + 1}`,
        label: "Maintenance technician",
      })),
    });
    await writeFile(
      join(folder, CURRENT, "catalogues/occupations.json"),
      occupations,
    );
    const response = await app.request(
      `/pile/${CURRENT}/catalogues/occupations.json`,
      { headers: { "Accept-Encoding": "gzip" } },
    );
    expect(response.headers.get("Content-Encoding")).toBe("gzip");
    const body = Buffer.from(await response.arrayBuffer());
    expect(body.length).toBeLessThan(occupations.length / 5);
    expect(gunzipSync(body).toString("utf8")).toBe(occupations);
  });

  it("gzip the job titles, the largest catalogue (CV titles FR-1)", async () => {
    const { app, folder } = await appOver();
    const titles = JSON.stringify({
      about: { sources: [{ licence: "ESCO" }] },
      families: Object.fromEntries(
        Array.from({ length: 50 }, (_, i) => [
          String(3100 + i),
          { labels: { en: ["technician", "engineer"] }, preferred: [] },
        ]),
      ),
    });
    await writeFile(
      join(folder, CURRENT, "catalogues/family-titles.json"),
      titles,
    );
    const response = await app.request(
      `/pile/${CURRENT}/catalogues/family-titles.json`,
      { headers: { "Accept-Encoding": "gzip" } },
    );
    expect(response.headers.get("Content-Encoding")).toBe("gzip");
    expect(response.headers.get("Cache-Control")).toBe(
      "public, max-age=31536000, immutable",
    );
    expect(
      gunzipSync(Buffer.from(await response.arrayBuffer())).toString("utf8"),
    ).toBe(titles);
  });

  it("are logged by the route's pattern", async () => {
    const { app, lines } = await appOver();
    await app.request(`/pile/${CURRENT}/catalogues/countries.json`);
    expect(JSON.parse(lines[0] ?? "{}").route).toBe(
      "/pile/:version/catalogues/:file",
    );
  });
});

describe("what is not a catalogue (catalogues FR-2)", () => {
  it("answers 404, never cached, saying whether the version or the file is missing", async () => {
    const { app, folder } = await appOver({
      leaveOut: ["catalogues/vetoes.json"],
    });
    await rm(join(folder, OLDER), { recursive: true });
    for (const [path, error] of [
      [`/pile/${CURRENT}/catalogues/titles.json`, "no-such-file"],
      [`/pile/${CURRENT}/catalogues/codes%2Fplaces.json`, "no-such-file"],
      [`/pile/${CURRENT}/catalogues/Families.json`, "no-such-file"],
      [`/pile/${CURRENT}/catalogues/families.txt`, "no-such-file"],
      [`/pile/${CURRENT}/catalogues/families`, "no-such-file"],
      [`/pile/${CURRENT}/catalogues/..%2Fcurrent.json`, "no-such-file"],
      [`/pile/${CURRENT}/catalogues/vetoes.json`, "no-such-file"],
      [`/pile/${CURRENT}/catalogues/Family-titles.json`, "no-such-file"],
      [`/pile/${CURRENT}/catalogues/family-titles.txt`, "no-such-file"],
      [`/pile/${OLDER}/catalogues/families.json`, "no-such-version"],
      [`/pile/notaversion/catalogues/families.json`, "no-such-version"],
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

describe("a version written before the job titles (CV titles FR-2)", () => {
  it("answers 404 no-such-file for them, and its other catalogues as before", async () => {
    const { app } = await appOver({
      leaveOut: ["catalogues/family-titles.json"],
    });
    const missing = await app.request(
      `/pile/${CURRENT}/catalogues/family-titles.json`,
    );
    expect([
      missing.status,
      missing.headers.get("Cache-Control"),
      await missing.json(),
    ]).toEqual([404, "no-store", { error: "no-such-file" }]);
    expect(
      (await app.request(`/pile/${CURRENT}/catalogues/families.json`)).status,
    ).toBe(200);
  });
});

describe("the catalogues in /openapi.json (catalogues FR-4)", () => {
  it("describe the route, its file names and the nine named schemas, and no internal catalogue", async () => {
    const { app } = await appOver();
    const spec = await (await app.request("/openapi.json")).json();
    const route = spec.paths["/pile/{version}/catalogues/{file}"].get;
    const file = route.parameters.find(
      (parameter: { name: string }) => parameter.name === "file",
    );
    expect(file.schema.enum).toEqual([...CATALOGUE_FILES]);
    expect(route.responses["200"].content["application/json"].schema).toEqual({
      $ref: "#/components/schemas/Catalogue",
    });
    expect(Object.keys(route.responses)).toEqual(["200", "404"]);
    expect(
      spec.components.schemas.Catalogue.anyOf.map((option: { $ref: string }) =>
        option.$ref.split("/").at(-1),
      ),
    ).toEqual([
      "Families",
      "Occupations",
      "Countries",
      "Languages",
      "Degrees",
      "Seniority",
      "Vetoes",
      "Activities",
      "FamilyTitles",
    ]);
    expect(
      spec.components.schemas.FamilyTitles.properties.families
        .additionalProperties,
    ).toEqual({ $ref: "#/components/schemas/TitlesOfFamily" });
    expect(spec.components.schemas.Families.properties.about).toEqual({
      $ref: "#/components/schemas/CatalogueHeader",
    });
    for (const internal of [
      "IscoTable",
      "NationalTitles",
      "ConfirmedTitles",
      "Places",
      "Nuts",
    ])
      expect(spec.components.schemas[internal]).toBeUndefined();
  });
});
