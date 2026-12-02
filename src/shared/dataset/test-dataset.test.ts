import { readFile, readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CATALOGUE_NAMES,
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

  it("holds the seven published catalogues in each version, and leaves out what it is told", async () => {
    const { folder } = await writeTestDataset({
      leaveOut: ["catalogues/vetoes.json"],
    });
    try {
      const names = (version: string) =>
        readdir(join(folder, version, "catalogues")).then((files) =>
          files.toSorted(),
        );
      expect(await names(OLDER)).toEqual(
        CATALOGUE_NAMES.map((name) => `${name}.json`).toSorted(),
      );
      expect(await names(CURRENT)).not.toContain("vetoes.json");
      const families = JSON.parse(
        await readFile(join(folder, OLDER, "catalogues/families.json"), "utf8"),
      );
      expect(families.about.sources[0].licence).toBe("CC BY 4.0");
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  });
});
