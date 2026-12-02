import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
  CurrentVersion,
  PublishedIndex,
  PublishedPlaces,
  PublishedRegions,
  PublishedStatus,
  Today,
} from "../../shared/published/dataset.js";
import { type Offer, OffersPart } from "../../shared/published/offer.js";
import {
  OffersBlock,
  WordCountry,
  WordPairs,
  WordPieces,
} from "../../shared/published/words.js";

// A small published dataset for tests, as indudex-scrapper's processor lays it out (plan §8): two whole versions,
// the pointer on the newer, an unfinished build, the operator's report, and one shard that is deliberately not an
// OffersPart (FR-3: served as stored). The valid files go through their schemas, so they stay what the processor writes.

export const OLDER = "20261201T100000Z";
export const CURRENT = "20261202T100000Z";
export const UNFINISHED = "20261202T120000Z.partial";

const at = "2026-12-02T10:00:00.000Z";

const offer: Offer = {
  id: "aB3dE6gH",
  t: "Técnico de mantenimiento",
  c: "Acme",
  l: "Vic, Barcelona",
  cc: "es",
  ci: "Vic",
  g: [41.93, 2.25],
  n: "ES511",
  d: "2026-11-30",
  u: "https://acme.example/jobs/1",
  s: "feinaactiva",
  f: ["3115"],
};

const json = (schema: { parse(value: unknown): unknown }, value: unknown) =>
  JSON.stringify(schema.parse(value));

function versionFiles(version: string): Record<string, string> {
  return {
    "index.json": json(PublishedIndex, {
      v: 1,
      generated_at: at,
      crawled_at: at,
      expires_at: "2026-12-04T10:00:00.000Z",
      catalogue_v: 1,
      families: {
        "3115": {
          label: "Mechanical engineering technicians",
          group: "technicians",
          countries: {
            es: { files: ["offers/3115-es.json"], n: 1, bytes: 512 },
          },
        },
      },
      latest: { files: ["offers/latest.json"], n: 1, since: "2026-11-11" },
      sources: {
        feinaactiva: {
          name: "Feina Activa",
          short: "Feina Activa",
          url: "https://feinaactiva.gencat.cat/",
          licence: "CC BY 4.0",
          credit: `Generalitat de Catalunya (${version})`,
          needsKey: false,
          kind: "feed",
        },
      },
      counts: {
        offers: 1,
        optional: 0,
        found: 3,
        by_country: { es: 1 },
        via: 0,
        sources: 1,
        companies: 1,
        on_map: 1,
        with_pay: 0,
        with_mode: 0,
      },
      status: { ok: true, seconds: 12 },
      words: {
        dir: "words",
        n: 1,
        block: 250,
        buckets: 1024,
        pairs: 256,
        sizes: [2],
        countries: ["es"],
        via: 1,
      },
    }),
    "status.json": json(PublishedStatus, {
      generated_at: at,
      crawled_at: at,
      offers: 1,
      optional: 0,
      found: 3,
      sources: 1,
      dropped: { scope: 2 },
      duplicates: { sameUrl: 0, sameRole: 0 },
      by_country: { es: 1 },
      by_country_optional: {},
    }),
    "offers/3115-es.json": json(OffersPart, {
      v: 1,
      shard: "3115-es",
      offers: [offer],
    }),
    "offers/latest.json": json(OffersPart, {
      v: 1,
      shard: "latest",
      offers: [offer],
    }),
    "offers/bad-es.json": '{"not":"an offers part"}',
    "words/t-0.json": json(WordPieces, { w: ["tecnico"], p: ["AA=="] }),
    "words/b-0.json": json(WordPairs, { p: { de: "AA==" } }),
    "words/c-es.json": json(WordCountry, { p: "AA==" }),
    "words/o-0.json": json(OffersBlock, { v: 1, offers: [offer] }),
    "places.json": json(PublishedPlaces, {
      v: 2,
      places: [["Vic", "", "Catalunya", "es", 41.93, 2.25, 1]],
      ambiguous: [],
    }),
    "regions.json": json(PublishedRegions, {
      v: 1,
      regions: { es: { ES51: ["Cataluña", "Catalunya", 1] } },
      provinces: {},
    }),
    "today.json": json(Today, { v: 1, offers: [], latest: {} }),
    "companies.json": "{}",
    "catalogues/countries.json": "{}",
    "explain.txt.gz": "not served",
  };
}

export interface TestDataset {
  folder: string;
  // Each version's files by their path inside it, as written.
  files: Record<string, Record<string, string>>;
}

export async function writeFiles(
  folder: string,
  files: Record<string, string>,
): Promise<void> {
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(folder, path)), { recursive: true });
    await writeFile(join(folder, path), content);
  }
}

export const pointerText = (version: string) =>
  `${json(CurrentVersion, { v: 1, version })}\n`;

// The dataset in a new temporary folder; `pointer: false` leaves current.json out (nothing published yet).
export async function writeTestDataset({
  pointer = true,
}: { pointer?: boolean } = {}): Promise<TestDataset> {
  const folder = await mkdtemp(join(tmpdir(), "published-"));
  const files = {
    [OLDER]: versionFiles(OLDER),
    [CURRENT]: versionFiles(CURRENT),
    [UNFINISHED]: versionFiles(UNFINISHED),
  };
  for (const [version, contents] of Object.entries(files))
    await writeFiles(join(folder, version), contents);
  if (pointer)
    await writeFile(join(folder, "current.json"), pointerText(CURRENT));
  return { folder, files };
}
