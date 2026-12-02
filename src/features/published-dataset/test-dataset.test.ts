import { readFile, readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CURRENT,
  OLDER,
  UNFINISHED,
  writeTestDataset,
} from "./test-dataset.js";

describe("the test dataset", () => {
  it("lays out two versions, the pointer and an unfinished build, as the processor does", async () => {
    const { folder, files } = await writeTestDataset();
    try {
      expect((await readdir(folder)).toSorted()).toEqual(
        [OLDER, CURRENT, UNFINISHED, "current.json"].toSorted(),
      );
      expect(
        JSON.parse(await readFile(join(folder, "current.json"), "utf8")),
      ).toEqual({ v: 1, version: CURRENT });
      expect(
        await readFile(join(folder, CURRENT, "words/c-es.json"), "utf8"),
      ).toBe(files[CURRENT]?.["words/c-es.json"]);
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  });

  it("leaves the pointer out when nothing is published yet", async () => {
    const { folder } = await writeTestDataset({ pointer: false });
    try {
      expect(await readdir(folder)).not.toContain("current.json");
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  });
});
