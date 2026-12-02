import { z } from "@hono/zod-openapi";
import type { Context, TypedResponse } from "hono";

// What the routes answer besides a published file: the error body and the cache rules (FR-5 to FR-7).

export const ApiError = z
  .strictObject({
    error: z.enum([
      "not-published",
      "dataset-unavailable",
      "no-such-version",
      "no-such-file",
    ]),
  })
  .openapi("ApiError");
export type ApiErrorCode = z.infer<typeof ApiError>["error"];

// The current version's answers change with each build; a version's files never change under their path.
export const CACHE_CURRENT = "public, max-age=60";
export const CACHE_VERSION = "public, max-age=31536000, immutable";
export const CACHE_NONE = "no-store";

export const JSON_TYPE = "application/json; charset=utf-8";

export const errorAnswer = (description: string) => ({
  description,
  content: { "application/json": { schema: ApiError } },
});

// A published file's bytes answered as stored (FR-3), typed as the JSON its route declares. @hono/zod-openapi accepts
// only answers built by c.json, which would parse and re-write every shard; the processor validated each file
// against these schemas when it wrote it, so the type tells the truth. The one cast of the routes lives here.
export function storedJson<Data>(
  body: string | ReadableStream<Uint8Array>,
  headers: Record<string, string>,
): TypedResponse<Data, 200, "json"> {
  const response = new Response(body, {
    status: 200,
    headers: { "Content-Type": JSON_TYPE, ...headers },
  });
  return response as unknown as TypedResponse<Data, 200, "json">;
}

// An error answer, never cached (published dataset FR-5 to FR-7).
export const failure = <Status extends 404 | 503>(
  c: Context,
  error: ApiErrorCode,
  status: Status,
) => c.json({ error }, status, { "Cache-Control": CACHE_NONE });
