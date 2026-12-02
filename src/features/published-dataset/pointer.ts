import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { CurrentVersion } from "../../shared/published/dataset.js";

// current.json, the processor's pointer to the version it last published whole (indudex-scrapper
// src/shared/storage/published-dataset.ts writes it). Read as JSON only to know the version (FR-2, FR-3).

export const POINTER = "current.json";
// A version is its build's UTC time; an unfinished build's folder (`<version>.partial`) never matches.
export const VERSION_NAME = /^\d{8}T\d{6}Z$/;
// How long a pointer read is trusted before the file is read again (FR-2: a moved pointer is seen within 10 s).
export const POINTER_CHECK_MS = 10_000;

export type PointerReading =
  | { kind: "missing" }
  | { kind: "good"; version: string }
  | { kind: "broken"; problem: string };

const isFolder = (path: string) =>
  stat(path).then(
    (found) => found.isDirectory(),
    () => false,
  );

export async function readPointer(directory: string): Promise<PointerReading> {
  let text: string;
  try {
    text = await readFile(join(directory, POINTER), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT")
      return { kind: "missing" };
    return { kind: "broken", problem: `cannot be read (${String(error)})` };
  }
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { kind: "broken", problem: "not JSON" };
  }
  const parsed = CurrentVersion.safeParse(value);
  if (!parsed.success)
    return {
      kind: "broken",
      problem: "not a version pointer ({ v: 1, version })",
    };
  const { version } = parsed.data;
  if (!(await isFolder(join(directory, version))))
    return {
      kind: "broken",
      problem: `names version ${version}, which is not there`,
    };
  return { kind: "good", version };
}
