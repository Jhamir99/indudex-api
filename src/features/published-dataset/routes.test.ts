import { chmod, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { DatasetFolder } from "./dataset-folder.js";
import { POINTER_CHECK_MS } from "./pointer.js";
import {
  CURRENT,
  OLDER,
  pointerText,
  type TestDataset,
  writeTestDataset,
} from "./test-dataset.js";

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
    app: createApp({ dataset: folder }),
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
    expect(spec.components.schemas.Pile.properties.index).toEqual({
      $ref: "#/components/schemas/PublishedIndex",
    });
  });
});
