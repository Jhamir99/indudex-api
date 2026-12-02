import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { compareFolders } from "../features/published-dataset/schemas-check.js";

// `pnpm schemas:check`: the copy of the published dataset's schemas against a checkout of indudex-scrapper
// (SCRAPPER_DIR, default ../indudex-scrapper next to this repo).

const repo = fileURLToPath(new URL("../..", import.meta.url));
const scrapper = resolve(
  repo,
  process.env["SCRAPPER_DIR"]?.trim() || "../indudex-scrapper",
);
const copyFolder = resolve(repo, "src/shared/published");
const originalFolder = resolve(scrapper, "src/shared/schemas/published");

const differences = await compareFolders(copyFolder, originalFolder);
for (const { file, problem } of differences)
  console.error(`src/shared/published/${file}: ${problem} (${originalFolder})`);
if (differences.length > 0) {
  console.error(
    "Copy the scrapper's src/shared/schemas/published/ into src/shared/published/.",
  );
  process.exit(1);
}
console.log(`The schemas match ${originalFolder}.`);
