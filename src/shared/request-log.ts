import type { MiddlewareHandler } from "hono";
import { matchedRoutes } from "hono/route";

// One line per request (AGENTS.md, "Privacy"; published dataset FR-11): its method, the pattern of the route that
// answered it, its status and its time. Never the path itself (a shard's name tells a family and a country), an IP
// address, a query string, a header or a body.

export interface RequestLine {
  method: string;
  route: string;
  status: number;
  ms: number;
}

export function requestLog(
  log: (line: string) => void = (line) => console.log(line),
): MiddlewareHandler {
  return async (c, next) => {
    const started = performance.now();
    await next();
    // Middleware is registered for every method (ALL); the route that answered has its own.
    const answered = matchedRoutes(c).findLast(
      (route) => route.method !== "ALL",
    );
    const line: RequestLine = {
      method: c.req.method,
      route: answered?.path ?? "*",
      status: c.res.status,
      ms: Math.round(performance.now() - started),
    };
    log(JSON.stringify(line));
  };
}
