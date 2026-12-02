import { chmod, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { gunzipSync, inflateSync } from "node:zlib";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { DatasetFolder } from "../../shared/dataset/dataset-folder.js";
import { POINTER_CHECK_MS } from "../../shared/dataset/pointer.js";
import {
  CURRENT,
  OLDER,
  UNFINISHED,
  pointerText,
  type TestDataset,
  writeTestDataset,
} from "../../shared/dataset/test-dataset.js";

const datasets: TestDataset[] = [];

afterEach(async () => {
  for (const { folder } of datasets.splice(0)) {
    await chmod(folder, 0o755).catch(() => {});
    await rm(folder, { recursive: true, force: true });
  }
});

// The app over a test dataset, its clock moved by hand, counting the files read whole.
async function appOver(options: { pointer?: boolean } = {}) {
  const dataset = await writeTestDataset(options);
  datasets.push(dataset);
  let now = 0;
  const reads: string[] = [];
  class CountingFolder extends DatasetFolder {
    override readText(version: string, path: string) {
      reads.push(`${version}/${path}`);
      return super.readText(version, path);
    }
  }
  const folder = new CountingFolder(dataset.folder, {
    clock: () => now,
    log: () => {},
  });
  return {
    app: createApp({ dataset: folder, log: () => {} }),
    files: dataset.files,
    folder: dataset.folder,
    reads,
    wait: (ms: number) => {
      now += ms;
    },
  };
}

describe("GET /pile (published dataset FR-5)", () => {
  it("answers the current version and its index as stored, for a minute", async () => {
    const { app, files } = await appOver();
    const response = await app.request("/pile");
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe(
      "application/json; charset=utf-8",
    );
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=60");
    expect(await response.text()).toBe(
      `{"version":"${CURRENT}","index":${files[CURRENT]?.["index.json"]}}`,
    );
  });

  it("reads the index once per version, and again when the pointer moves", async () => {
    const { app, folder, reads, wait } = await appOver();
    await app.request("/pile");
    await app.request("/pile");
    expect(reads).toEqual([`${CURRENT}/index.json`]);
    await writeFile(join(folder, "current.json"), pointerText(OLDER));
    wait(POINTER_CHECK_MS);
    const moved = await app.request("/pile");
    expect((await moved.json()).version).toBe(OLDER);
    expect(reads).toEqual([`${CURRENT}/index.json`, `${OLDER}/index.json`]);
  });

  it("answers 404 before the first publication, never cached", async () => {
    const { app } = await appOver({ pointer: false });
    const response = await app.request("/pile");
    expect(response.status).toBe(404);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({ error: "not-published" });
  });

  it("answers 503 when the pointer never read well", async () => {
    const { app, folder } = await appOver();
    await writeFile(join(folder, "current.json"), "{ cut");
    const response = await app.request("/pile");
    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({ error: "dataset-unavailable" });
  });
});

describe("GET /pile/status (published dataset FR-6)", () => {
  it("answers the current version's status as stored, for a minute", async () => {
    const { app, files } = await appOver();
    const response = await app.request("/pile/status");
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=60");
    expect(await response.text()).toBe(files[CURRENT]?.["status.json"]);
  });

  it("answers 404 before the first publication and 503 with a pointer never read well", async () => {
    const before = await appOver({ pointer: false });
    expect((await before.app.request("/pile/status")).status).toBe(404);
    const broken = await appOver();
    await writeFile(join(broken.folder, "current.json"), "{ cut");
    const response = await broken.app.request("/pile/status");
    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });
});

const SERVED = [
  "index.json",
  "offers/3115-es.json",
  "offers/latest.json",
  "offers/bad-es.json",
  "words/t-0.json",
  "words/b-0.json",
  "words/c-es.json",
  "words/o-0.json",
  "places.json",
  "regions.json",
  "today.json",
];

describe("a version's files (published dataset FR-3, FR-7)", () => {
  it("answers each file of the current and of an older kept version as stored, cached for good", async () => {
    const { app, files } = await appOver();
    for (const version of [CURRENT, OLDER])
      for (const path of SERVED) {
        const response = await app.request(`/pile/${version}/${path}`);
        expect([path, response.status]).toEqual([path, 200]);
        expect(response.headers.get("Cache-Control")).toBe(
          "public, max-age=31536000, immutable",
        );
        expect(response.headers.get("Content-Type")).toBe(
          "application/json; charset=utf-8",
        );
        expect(await response.text()).toBe(files[version]?.[path]);
      }
  });

  it("answers 404, never cached, for what is not a file of a kept version", async () => {
    const { app } = await appOver();
    for (const [path, error] of [
      [`/pile/20991231T000000Z/index.json`, "no-such-version"],
      [`/pile/${UNFINISHED}/index.json`, "no-such-version"],
      [`/pile/status/index.json`, "no-such-version"],
      [`/pile/${CURRENT}/offers/nope-es.json`, "no-such-file"],
      [`/pile/${CURRENT}/offers/..%2Fstatus.json`, "no-such-file"],
      [`/pile/${CURRENT}/offers/..%2F..%2Fcurrent.json`, "no-such-file"],
      [`/pile/${CURRENT}/offers/3115-ES.json`, "no-such-file"],
      [`/pile/${CURRENT}/offers/3115-es.txt`, "no-such-file"],
      [`/pile/${CURRENT}/words/x-0.json`, "no-such-file"],
      [`/pile/${CURRENT}/words/t-1.json`, "no-such-file"],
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

  it("serves no other file of a version: other features' files and the operator's report", async () => {
    const { app } = await appOver();
    for (const path of [
      "status.json",
      "companies.json",
      "catalogues/countries.json",
      "explain.txt.gz",
      "offers",
      "",
    ])
      expect([
        path,
        (await app.request(`/pile/${CURRENT}/${path}`)).status,
      ]).toEqual([path, 404]);
  });

  it("keeps serving a version's files after the pointer moves, and 404 once the processor removes it", async () => {
    const { app, folder, wait } = await appOver();
    await writeFile(join(folder, "current.json"), pointerText(OLDER));
    wait(POINTER_CHECK_MS);
    expect(
      (await app.request(`/pile/${CURRENT}/offers/3115-es.json`)).status,
    ).toBe(200);
    await rm(join(folder, CURRENT), { recursive: true });
    const gone = await app.request(`/pile/${CURRENT}/offers/3115-es.json`);
    expect(gone.status).toBe(404);
    expect(await gone.json()).toEqual({ error: "no-such-version" });
  });
});

describe("compression (published dataset FR-8)", () => {
  // A shard larger than a file stream's chunk (64 KiB), so it is compressed as it is read.
  const bigShard = JSON.stringify({
    v: 1,
    shard: "2144-es",
    offers: Array.from({ length: 2000 }, (_, i) => ({
      id: `offer${i}`,
      t: "Process engineer",
      c: "Acme",
      l: "Vic",
      cc: "es",
      ci: "Vic",
      d: "2026-12-01",
      u: `https://acme.example/jobs/${i}`,
      s: "feinaactiva",
      f: ["2144"],
    })),
  });

  async function withBigShard() {
    const over = await appOver();
    await writeFile(
      join(over.folder, CURRENT, "offers/2144-es.json"),
      bigShard,
    );
    return over;
  }

  it("gzips or deflates a shard as the request accepts, the same JSON once undone", async () => {
    const { app } = await withBigShard();
    expect(bigShard.length).toBeGreaterThan(64 * 1024);
    for (const [encoding, undo] of [
      ["gzip", gunzipSync],
      ["deflate", inflateSync],
    ] as const) {
      const response = await app.request(
        `/pile/${CURRENT}/offers/2144-es.json`,
        { headers: { "Accept-Encoding": encoding } },
      );
      expect(response.headers.get("Content-Encoding")).toBe(encoding);
      expect(response.headers.get("Content-Length")).toBeNull();
      expect(response.headers.get("Vary")).toContain("Accept-Encoding");
      const body = Buffer.from(await response.arrayBuffer());
      expect(body.length).toBeLessThan(bigShard.length / 5);
      expect(undo(body).toString("utf8")).toBe(bigShard);
    }
  });

  it("sends it plain when the request accepts neither", async () => {
    const { app } = await withBigShard();
    for (const headers of [{}, { "Accept-Encoding": "identity" }] as Record<
      string,
      string
    >[]) {
      const response = await app.request(
        `/pile/${CURRENT}/offers/2144-es.json`,
        { headers },
      );
      expect(response.headers.get("Content-Encoding")).toBeNull();
      expect(response.headers.get("Content-Length")).toBe(
        String(Buffer.byteLength(bigShard)),
      );
      expect(await response.text()).toBe(bigShard);
    }
  });

  it("compresses /pile too", async () => {
    const { app } = await withBigShard();
    const response = await app.request("/pile", {
      headers: { "Accept-Encoding": "gzip" },
    });
    expect(response.headers.get("Content-Encoding")).toBe("gzip");
  });
});

describe("the published dataset in /openapi.json (published dataset FR-9)", () => {
  it("describes /pile with its named answers", async () => {
    const { app } = await appOver();
    const spec = await (await app.request("/openapi.json")).json();
    const pile = spec.paths["/pile"].get;
    expect(pile.responses["200"].content["application/json"].schema).toEqual({
      $ref: "#/components/schemas/Pile",
    });
    expect(pile.responses["404"].content["application/json"].schema).toEqual({
      $ref: "#/components/schemas/ApiError",
    });
    expect(Object.keys(pile.responses)).toEqual(["200", "404", "503"]);
    expect(
      spec.paths["/pile/status"].get.responses["200"].content[
        "application/json"
      ].schema,
    ).toEqual({ $ref: "#/components/schemas/PublishedStatus" });
    const schemaOf = (path: string) =>
      spec.paths[path].get.responses["200"].content["application/json"].schema;
    for (const [path, schema] of [
      ["/pile/{version}/index.json", "PublishedIndex"],
      ["/pile/{version}/offers/{file}", "OffersPart"],
      ["/pile/{version}/words/{file}", "WordFile"],
      ["/pile/{version}/places.json", "PublishedPlaces"],
      ["/pile/{version}/regions.json", "PublishedRegions"],
      ["/pile/{version}/today.json", "Today"],
    ])
      expect([path, schemaOf(path)]).toEqual([
        path,
        { $ref: `#/components/schemas/${schema}` },
      ]);
    const wordFiles = spec.components.schemas.WordFile.anyOf.map(
      (option: { $ref: string }) => option.$ref.split("/").at(-1),
    );
    expect(wordFiles).toEqual([
      "WordPieces",
      "WordPairs",
      "WordCountry",
      "OffersBlock",
    ]);
    const parameters =
      spec.paths["/pile/{version}/offers/{file}"].get.parameters;
    expect(parameters).toEqual([
      expect.objectContaining({
        name: "version",
        in: "path",
        required: true,
        schema: expect.objectContaining({ pattern: "^\\d{8}T\\d{6}Z$" }),
      }),
      expect.objectContaining({
        name: "file",
        in: "path",
        schema: expect.objectContaining({ example: "2144-es.json" }),
      }),
    ]);
    expect(spec.components.schemas.Pile.properties.index).toEqual({
      $ref: "#/components/schemas/PublishedIndex",
    });
  });
});
