import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { compareFolders } from "./schemas-check.js";

let copy: string;
let original: string;

beforeEach(async () => {
  copy = await mkdtemp(join(tmpdir(), "schemas-copy-"));
  original = await mkdtemp(join(tmpdir(), "schemas-original-"));
  for (const folder of [copy, original]) {
    await writeFile(join(folder, "offer.ts"), "export const Offer = 1;\n");
    await writeFile(join(folder, "dataset.ts"), "export const Index = 2;\n");
  }
  await writeFile(
    join(original, "published.test.ts"),
    "// the scrapper's tests, never copied\n",
  );
});

afterEach(async () => {
  await rm(copy, { recursive: true, force: true });
  await rm(original, { recursive: true, force: true });
});

describe("the schemas' check (published dataset FR-4)", () => {
  it("finds nothing when the copy is the scrapper's, its tests aside", async () => {
    expect(await compareFolders(copy, original)).toEqual([]);
  });

  it("names a file that differs, even by a byte", async () => {
    await writeFile(join(copy, "offer.ts"), "export const Offer = 1; \n");
    expect(await compareFolders(copy, original)).toEqual([
      { file: "offer.ts", problem: "differs" },
    ]);
  });

  it("names a file missing on either side", async () => {
    await writeFile(join(original, "words.ts"), "export const Words = 3;\n");
    await writeFile(join(copy, "extra.ts"), "export const Extra = 4;\n");
    expect(await compareFolders(copy, original)).toEqual([
      { file: "words.ts", problem: "missing here" },
      { file: "extra.ts", problem: "missing in the scrapper" },
    ]);
  });

  it("compares only the files named, when given, and names one missing on either side", async () => {
    await writeFile(join(original, "read-catalogue.ts"), "// other modules\n");
    await writeFile(join(copy, "offer.ts"), "changed\n");
    expect(await compareFolders(copy, original, ["dataset.ts"])).toEqual([]);
    expect(await compareFolders(copy, original, ["offer.ts"])).toEqual([
      { file: "offer.ts", problem: "differs" },
    ]);
    await rm(join(copy, "dataset.ts"));
    expect(await compareFolders(copy, original, ["dataset.ts"])).toEqual([
      { file: "dataset.ts", problem: "missing here" },
    ]);
    await writeFile(join(copy, "header.ts"), "export {};\n");
    expect(await compareFolders(copy, original, ["header.ts"])).toEqual([
      { file: "header.ts", problem: "missing in the scrapper" },
    ]);
  });
});
