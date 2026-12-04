import { z } from "@hono/zod-openapi";

// The processor files every offer by its id's FNV-1a modulo 4,096 (indudex-scrapper 022-offer-lookup).
export const LOOKUP_FILES = 4096;

/** A file of the offers by id: lookup/<n>.json, n from 0 to 4095, no leading zero. */
export const LookupFileParameter = z
  .string()
  .regex(/^(?:0|[1-9]\d{0,3})\.json$/)
  .refine((file) => Number.parseInt(file, 10) < LOOKUP_FILES)
  .openapi({
    param: { name: "file", in: "path" },
    example: "1234.json",
    description:
      "A file of the offers by id, 0 to 4095: the web works out an offer's from its id (FNV-1a modulo 4096)",
  });
