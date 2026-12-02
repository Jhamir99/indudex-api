import type { ReadStream } from "node:fs";
import { open, readFile, stat } from "node:fs/promises";
import { isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  POINTER,
  POINTER_CHECK_MS,
  readPointer,
  VERSION_NAME,
} from "./pointer.js";

// The published dataset, read-only (FR-1): the only module that touches its folder, so a database can replace the
// files later behind the same methods (AGENTS.md). It never writes.

export type CurrentVersion =
  { state: "none" } | { state: "broken" } | { state: "good"; version: string };

export interface OpenedFile {
  stream: ReadStream;
  size: number;
}

export interface DatasetFolderOptions {
  // Milliseconds now; tests move it by hand.
  clock?: () => number;
  // Where a broken pointer is told (the request log's line format is FR-11's; this one is the operator's).
  log?: (line: string) => void;
}

// PUBLISHED_DIR when set, else `published/` at the repo root, as in indudex-scrapper. The same from src and dist.
export function publishedDirectory(
  environment: Readonly<Record<string, string | undefined>> = process.env,
): string {
  const configured = environment["PUBLISHED_DIR"]?.trim();
  if (configured) return resolve(configured);
  return fileURLToPath(new URL("../../../published", import.meta.url));
}

const NOT_THERE = new Set(["ENOENT", "ENOTDIR", "EISDIR", "ENAMETOOLONG"]);

export class DatasetFolder {
  readonly directory: string;
  private readonly clock: () => number;
  private readonly log: (line: string) => void;
  private goodVersion: string | null = null;
  private broken = false;
  private lastProblem: string | null = null;
  private checkedAt = -Infinity;
  private checking: Promise<void> | null = null;

  constructor(directory: string, options: DatasetFolderOptions = {}) {
    this.directory = resolve(directory);
    this.clock = options.clock ?? Date.now;
    this.log = options.log ?? ((line) => console.error(line));
  }

  // The version the pointer names (FR-2): read again once POINTER_CHECK_MS have passed. A broken pointer keeps the
  // last good version, and is told once per new problem. A pointer gone after a good one is broken too: the
  // processor never removes it.
  async current(): Promise<CurrentVersion> {
    if (this.clock() - this.checkedAt >= POINTER_CHECK_MS) {
      this.checking ??= this.check().finally(() => {
        this.checking = null;
      });
      await this.checking;
    }
    if (this.goodVersion) return { state: "good", version: this.goodVersion };
    return this.broken ? { state: "broken" } : { state: "none" };
  }

  private async check(): Promise<void> {
    const reading = await readPointer(this.directory);
    this.checkedAt = this.clock();
    if (reading.kind === "good") {
      this.goodVersion = reading.version;
      this.broken = false;
      this.lastProblem = null;
      return;
    }
    if (reading.kind === "missing" && !this.goodVersion) {
      this.broken = false;
      this.lastProblem = null;
      return;
    }
    const problem = reading.kind === "missing" ? "is gone" : reading.problem;
    this.broken = true;
    if (problem !== this.lastProblem)
      this.log(
        `${join(this.directory, POINTER)}: ${problem}; ${
          this.goodVersion
            ? `still serving version ${this.goodVersion}`
            : "no version to serve"
        }`,
      );
    this.lastProblem = problem;
  }

  // A file of a version, by its path inside it; null when the version or the file is not there, or the path is not
  // a version's file (another folder, `..`, an unfinished build).
  private pathOf(version: string, path: string): string | null {
    if (!VERSION_NAME.test(version)) return null;
    const folder = join(this.directory, version);
    const target = resolve(folder, path);
    const inside = relative(folder, target);
    if (!inside || inside.startsWith("..") || isAbsolute(inside)) return null;
    return target;
  }

  async readText(version: string, path: string): Promise<string | null> {
    const target = this.pathOf(version, path);
    if (!target) return null;
    try {
      return await readFile(target, "utf8");
    } catch (error) {
      if (NOT_THERE.has((error as NodeJS.ErrnoException).code ?? ""))
        return null;
      throw error;
    }
  }

  // A version on disk, whole: the pointer's or another the processor still keeps.
  async hasVersion(version: string): Promise<boolean> {
    if (!VERSION_NAME.test(version)) return false;
    return stat(join(this.directory, version)).then(
      (found) => found.isDirectory(),
      () => false,
    );
  }

  // Opened before it is measured, so a version the processor removes meanwhile is still read whole.
  async openFile(version: string, path: string): Promise<OpenedFile | null> {
    const target = this.pathOf(version, path);
    if (!target) return null;
    let handle;
    try {
      handle = await open(target, "r");
    } catch (error) {
      if (NOT_THERE.has((error as NodeJS.ErrnoException).code ?? ""))
        return null;
      throw error;
    }
    const found = await handle.stat();
    if (!found.isFile()) {
      await handle.close();
      return null;
    }
    return { stream: handle.createReadStream(), size: found.size };
  }
}
