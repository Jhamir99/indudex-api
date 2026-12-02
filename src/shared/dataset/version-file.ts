import type { Context } from "hono";
import { Readable } from "node:stream";
import { CACHE_VERSION, failure, storedJson } from "./answers.js";
import type { DatasetFolder } from "./dataset-folder.js";

// Serving a version's files (published dataset FR-3, FR-7): streamed as stored, never parsed.

// A stored file with its cache rule; null when it is not there.
export async function storedFile<Data>(
  dataset: DatasetFolder,
  version: string,
  path: string,
  cache: string,
) {
  const opened = await dataset.openFile(version, path);
  if (!opened) return null;
  return storedJson<Data>(
    Readable.toWeb(opened.stream) as ReadableStream<Uint8Array>,
    { "Cache-Control": cache, "Content-Length": String(opened.size) },
  );
}

// One file of a version on disk, cached for good; when it is not there, which of the two is missing tells the web
// whether to read /pile again (no-such-version) or not (no-such-file).
export async function versionFile<Data>(
  c: Context,
  dataset: DatasetFolder,
  version: string,
  path: string,
) {
  const answer = await storedFile<Data>(dataset, version, path, CACHE_VERSION);
  if (answer) return answer;
  const kept = await dataset.hasVersion(version);
  return failure(c, kept ? "no-such-file" : "no-such-version", 404);
}
