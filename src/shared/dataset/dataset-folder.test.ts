import { chmod, readdir, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { text } from "node:stream/consumers";
import { afterEach, describe, expect, it } from "vitest";
import { DatasetFolder, publishedDirectory } from "./dataset-folder.js";
import { POINTER_CHECK_MS } from "./pointer.js";
import {
  CURRENT,
  OLDER,
  pointerText,
  type TestDataset,
  UNFINISHED,
  writeTestDataset,
} from "./test-dataset.js";

let dataset: TestDataset | undefined;

afterEach(async () => {
  if (!dataset) return;
  await chmod(dataset.folder, 0o755).catch(() => {});
  await rm(dataset.folder, { recursive: true, force: true });
  dataset = undefined;
});

// A folder read through a clock moved by hand, its log captured.
function reader(folder: string) {
  let now = 0;
  const lines: string[] = [];
  return {
    dataset: new DatasetFolder(folder, {
      clock: () => now,
      log: (line) => lines.push(line),
    }),
    lines,
    wait: (ms: number) => {
      now += ms;
    },
  };
}

const pointerPath = (folder: string) => join(folder, "current.json");

describe("where the dataset is (published dataset FR-1)", () => {
  it("is PUBLISHED_DIR when set, else published/ at the repo root", () => {
    expect(publishedDirectory({ PUBLISHED_DIR: "/data/published" })).toBe(
      "/data/published",
    );
    expect(publishedDirectory({})).toMatch(/indudex-api\/published$/);
  });
});

describe("the current version (published dataset FR-2)", () => {
  it("is the version the pointer names", async () => {
    dataset = await writeTestDataset();
    const { dataset: folder } = reader(dataset.folder);
    expect(await folder.current()).toEqual({ state: "good", version: CURRENT });
  });

  it("is none before the first publication", async () => {
    dataset = await writeTestDataset({ pointer: false });
    const { dataset: folder, lines } = reader(dataset.folder);
    expect(await folder.current()).toEqual({ state: "none" });
    expect(lines).toEqual([]);
  });

  it("follows a moved pointer once the check's time has passed, not before", async () => {
    dataset = await writeTestDataset();
    const { dataset: folder, wait } = reader(dataset.folder);
    await folder.current();
    await writeFile(pointerPath(dataset.folder), pointerText(OLDER));
    wait(POINTER_CHECK_MS - 1);
    expect(await folder.current()).toEqual({ state: "good", version: CURRENT });
    wait(1);
    expect(await folder.current()).toEqual({ state: "good", version: OLDER });
  });

  it("keeps the last good version while the pointer is broken, and tells it once per problem", async () => {
    dataset = await writeTestDataset();
    const { dataset: folder, lines, wait } = reader(dataset.folder);
    await folder.current();
    await writeFile(pointerPath(dataset.folder), "{ cut");
    for (let i = 0; i < 3; i++) {
      wait(POINTER_CHECK_MS);
      expect(await folder.current()).toEqual({
        state: "good",
        version: CURRENT,
      });
    }
    expect(lines).toEqual([
      `${pointerPath(dataset.folder)}: not JSON; still serving version ${CURRENT}`,
    ]);
    await rm(pointerPath(dataset.folder));
    wait(POINTER_CHECK_MS);
    expect(await folder.current()).toEqual({ state: "good", version: CURRENT });
    expect(lines.at(-1)).toMatch(/current\.json: is gone; still serving/);
  });

  it("is broken from the start when the pointer never read well: bad shape, a missing version, an unfinished build", async () => {
    dataset = await writeTestDataset();
    for (const [content, problem] of [
      ['{"v":1,"version":"../etc"}', "not a version pointer"],
      [
        pointerText("20991231T000000Z"),
        "names version 20991231T000000Z, which is not there",
      ],
      [`{"v":1,"version":"${UNFINISHED}"}`, "not a version pointer"],
    ] as const) {
      await writeFile(pointerPath(dataset.folder), content);
      const { dataset: folder, lines } = reader(dataset.folder);
      expect(await folder.current()).toEqual({ state: "broken" });
      expect(lines).toEqual([
        expect.stringContaining(`current.json: ${problem}`),
      ]);
      expect(lines[0]).toMatch(/no version to serve$/);
    }
  });

  it("reads the pointer once for requests that ask at the same time", async () => {
    dataset = await writeTestDataset();
    const { dataset: folder } = reader(dataset.folder);
    const answers = await Promise.all([folder.current(), folder.current()]);
    expect(answers).toEqual([
      { state: "good", version: CURRENT },
      { state: "good", version: CURRENT },
    ]);
  });
});

describe("a version's files (published dataset FR-1, FR-3)", () => {
  it("reads a file of any version on disk, as stored, even one that is not what its schema says", async () => {
    dataset = await writeTestDataset();
    const { dataset: folder } = reader(dataset.folder);
    expect(await folder.readText(OLDER, "index.json")).toBe(
      dataset.files[OLDER]?.["index.json"],
    );
    const opened = await folder.openFile(CURRENT, "offers/bad-es.json");
    expect(opened?.size).toBe(24);
    expect(await text(opened!.stream)).toBe('{"not":"an offers part"}');
  });

  it("refuses what is not a version's file: outside it, an unfinished build, a folder, a missing file", async () => {
    dataset = await writeTestDataset();
    const { dataset: folder } = reader(dataset.folder);
    for (const [version, path] of [
      [CURRENT, "../current.json"],
      [CURRENT, "/etc/passwd"],
      [CURRENT, "offers/../../" + OLDER + "/index.json"],
      [CURRENT, ""],
      [CURRENT, "offers"],
      [CURRENT, "offers/nope.json"],
      [UNFINISHED, "index.json"],
      ["..", "current.json"],
      ["20991231T000000Z", "index.json"],
    ] as const) {
      expect(await folder.openFile(version, path)).toBeNull();
      expect(await folder.readText(version, path)).toBeNull();
    }
  });

  it("works on a read-only folder and writes nothing to it", async () => {
    dataset = await writeTestDataset();
    const before = await readdir(dataset.folder, { recursive: true });
    const modified = (await stat(dataset.folder)).mtimeMs;
    await chmod(dataset.folder, 0o555);
    const { dataset: folder } = reader(dataset.folder);
    expect(await folder.current()).toEqual({ state: "good", version: CURRENT });
    expect(await folder.readText(CURRENT, "status.json")).toBeTruthy();
    await text((await folder.openFile(CURRENT, "offers/3115-es.json"))!.stream);
    expect(await readdir(dataset.folder, { recursive: true })).toEqual(before);
    expect((await stat(dataset.folder)).mtimeMs).toBe(modified);
  });
});
