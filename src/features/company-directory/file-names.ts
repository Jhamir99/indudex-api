import { z } from "@hono/zod-openapi";

// The file names the directory's routes accept (company directory spec FR-2, FR-3); the folder checks every path again
// (DatasetFolder), so a name these let through can still never leave its version.

/** A country's register companies: companies/<cc>.json, the country's two lower-case letters. */
export const RegisterFileParameter = z
  .string()
  .regex(/^[a-z]{2}\.json$/)
  .openapi({
    param: { name: "file", in: "path" },
    example: "no.json",
    description: "A country's register companies, by its two-letter code",
  });

// The processor files the cards in 512 files, 0 to 511.
export const CARD_FILES = 512;

/** A file of the company cards: cards/<n>.json, n from 0 to 511, no leading zero. */
export const CardFileParameter = z
  .string()
  .regex(/^(?:0|[1-9]\d{0,2})\.json$/)
  .refine((file) => Number.parseInt(file, 10) < CARD_FILES)
  .openapi({
    param: { name: "file", in: "path" },
    example: "37.json",
    description:
      "A file of the company cards, 0 to 511: the web works out a company's from its key (company-key.ts)",
  });
