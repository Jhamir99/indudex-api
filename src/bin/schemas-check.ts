import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { compareFolders } from "../shared/schemas-check.js";

// `pnpm schemas:check`: the copies of indudex-scrapper's schemas against a checkout of it (SCRAPPER_DIR, default
// ../indudex-scrapper next to this repo): the published dataset's (every file) and the catalogues' (two files of a
// folder that holds other modules too).

const repo = fileURLToPath(new URL("../..", import.meta.url));
const scrapper = resolve(
  repo,
  process.env["SCRAPPER_DIR"]?.trim() || "../indudex-scrapper",
);

const COPIES = [
  { here: "src/shared/published", there: "src/shared/schemas/published" },
  {
    here: "src/shared/catalogues",
    there: "src/shared/catalogues",
    files: ["schemas.ts", "header.ts"],
  },
];

let failed = false;
for (const { here, there, files } of COPIES) {
  const originalFolder = resolve(scrapper, there);
  const differences = await compareFolders(
    resolve(repo, here),
    originalFolder,
    files,
  );
  for (const { file, problem } of differences)
    console.error(`${here}/${file}: ${problem} (${originalFolder})`);
  if (differences.length > 0) {
    console.error(`Copy the scrapper's ${there}/ into ${here}/.`);
    failed = true;
  } else console.log(`${here} matches ${originalFolder}.`);
}
if (failed) process.exit(1);
