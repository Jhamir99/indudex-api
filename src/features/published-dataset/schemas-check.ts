import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

// The published dataset's schemas are copied from indudex-scrapper, never shared (AGENTS.md, "Contracts"): this
// tells which files of the copy differ from the scrapper's, or are missing on one side.

export interface SchemaDifference {
  file: string;
  problem: "differs" | "missing here" | "missing in the scrapper";
}

const schemaFiles = async (folder: string): Promise<string[]> =>
  (await readdir(folder))
    .filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))
    .toSorted();

export async function compareFolders(
  copyFolder: string,
  originalFolder: string,
): Promise<SchemaDifference[]> {
  const copies = await schemaFiles(copyFolder);
  const originals = await schemaFiles(originalFolder);
  const differences: SchemaDifference[] = [];
  for (const file of originals) {
    if (!copies.includes(file)) {
      differences.push({ file, problem: "missing here" });
      continue;
    }
    const [copy, original] = await Promise.all([
      readFile(join(copyFolder, file)),
      readFile(join(originalFolder, file)),
    ]);
    if (!copy.equals(original)) differences.push({ file, problem: "differs" });
  }
  for (const file of copies)
    if (!originals.includes(file))
      differences.push({ file, problem: "missing in the scrapper" });
  return differences;
}
