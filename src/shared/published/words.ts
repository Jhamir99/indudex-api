import { z } from "@hono/zod-openapi";
import { Offer } from "./offer.js";

// The word index's files (words/ in a version; legacy builder/word-index.mjs, read by its app/lib/word-index.ts): a
// search with words fetches only the files of the words typed. Numbers are the offers' places in the index, newest
// first, written as gaps in base64 (encodeNumbers).

const Numbers = z.string();

/** words/t-<n>.json: the words whose three-letter pieces fall in this bucket, each with its offers' numbers. */
export const WordPieces = z
  .strictObject({
    w: z.array(z.string().min(1)),
    p: z.array(Numbers),
  })
  .openapi("WordPieces");
export type WordPieces = z.infer<typeof WordPieces>;

/** words/b-<n>.json: each two-letter word of this bucket with the offers that hold it whole. */
export const WordPairs = z
  .strictObject({ p: z.record(z.string().min(1), Numbers) })
  .openapi("WordPairs");
export type WordPairs = z.infer<typeof WordPairs>;

/** words/c-<country>.json: the offers of one country. */
export const WordCountry = z
  .strictObject({ p: Numbers })
  .openapi("WordCountry");
export type WordCountry = z.infer<typeof WordCountry>;

/** words/o-<n>.json: a block of consecutive offers, by their numbers. */
export const OffersBlock = z
  .strictObject({ v: z.literal(1), offers: z.array(Offer) })
  .openapi("OffersBlock");
export type OffersBlock = z.infer<typeof OffersBlock>;
