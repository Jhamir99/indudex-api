import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
  CurrentVersion,
  PublishedIndex,
  PublishedCompanies,
  PublishedCompanyCards,
  PublishedOfferLookup,
  PublishedPlaces,
  PublishedRegions,
  RegisterCompanies,
  PublishedStatus,
  Today,
} from "../published/dataset.js";
import { type Offer, OffersPart } from "../published/offer.js";
import {
  Countries,
  Activities,
  Degrees,
  Families,
  FamilyTitles,
  Languages,
  Occupations,
  Seniority,
  Vetoes,
} from "../catalogues/schemas.js";
import {
  OffersBlock,
  WordCountry,
  WordPairs,
  WordPieces,
} from "../published/words.js";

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

// The eight catalogues the processor publishes in each version (catalogues spec, CV titles spec), one entry each (two
// families for the job titles), with the header that credits their sources.
const about = {
  description: "A test catalogue.",
  sources: [
    {
      name: "ESCO",
      url: "https://esco.ec.europa.eu/",
      licence: "CC BY 4.0",
    },
  ],
  builtAt: "2026-11-19",
  builtBy: "by hand",
  importedFrom: "test-dataset.ts",
};

export const CATALOGUE_NAMES = [
  "families",
  "occupations",
  "countries",
  "languages",
  "degrees",
  "seniority",
  "vetoes",
  "activities",
  "family-titles",
] as const;

function catalogueFiles(): Record<string, string> {
  const catalogues = {
    families: json(Families, {
      about,
      groups: [{ id: "technicians", label: "Technicians", isco: ["311"] }],
      families: [
        {
          id: "3115",
          group: "technicians",
          label: "Mechanical engineering technicians",
          es: "Técnicos en ingeniería mecánica",
          isco_title: "Mechanical engineering technicians",
          isco: ["3115"],
        },
      ],
    }),
    occupations: json(Occupations, {
      about,
      occupations: [{ code: "3115.1", label: "Maintenance technician" }],
    }),
    countries: json(Countries, {
      about,
      countries: [
        { iso: "es", name: "Spain", aliases: ["España"], cities: ["Vic"] },
      ],
    }),
    languages: json(Languages, {
      about,
      languages: [{ code: "ca", label: "Catalan", names: ["català"] }],
    }),
    degrees: json(Degrees, {
      about,
      words: "degree|grado",
      degrees: [{ id: "engineering", label: "Engineering", stems: "engin" }],
    }),
    seniority: json(Seniority, {
      about,
      levels: [{ id: "junior", label: "Junior", negatives: ["senior"] }],
    }),
    vetoes: json(Vetoes, {
      about,
      vetoes: [{ id: "shifts", label: "No shifts", terms: ["shift"] }],
    }),
    activities: json(Activities, {
      about,
      nace: {
        "28": {
          label: "Machinery",
          es: "Maquinaria",
          ca: "Maquinària",
          fr: "Machines",
          nl: "Machines",
          de: "Maschinenbau",
          it: "Macchinari",
          pl: "Maszyny",
        },
      },
      nace21: {},
      cnae: {},
    }),
    "family-titles": json(FamilyTitles, {
      about,
      families: {
        "3115": {
          labels: {
            en: ["mechanical engineering technician"],
            es: ["técnico en ingeniería mecánica"],
          },
          preferred: ["mechanical engineering technician"],
        },
        "3113": {
          labels: { en: ["electrical engineering technician"] },
          preferred: [],
        },
      },
    }),
  } satisfies Record<(typeof CATALOGUE_NAMES)[number], string>;
  return Object.fromEntries(
    Object.entries(catalogues).map(([name, text]) => [
      `catalogues/${name}.json`,
      text,
    ]),
  );
}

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
    // The company directory (005-company-directory): the directory, Norway's register, two card files.
    "companies.json": json(PublishedCompanies, {
      v: 2,
      generated_at: at,
      groups: { technicians: { en: "Technicians", es: "Técnicos" } },
      companies: [["Acme", 1, "technicians", { ES511: 1 }, "Vic", "ES511"]],
      local: { no: 1 },
    }),
    "companies/no.json": json(RegisterCompanies, {
      v: 1,
      companies: [
        [
          "Kongsberg Maritime",
          "NO081",
          "Kongsberg",
          "https://www.kongsberg.com/",
        ],
      ],
    }),
    "cards/0.json": json(PublishedCompanyCards, {
      v: 2,
      cards: {
        acme: { g: [["technicians", 1]], l: [["Vic", "es", 1]], ln: 1 },
      },
    }),
    "cards/511.json": json(PublishedCompanyCards, { v: 2, cards: {} }),
    "lookup/0.json": json(PublishedOfferLookup, {
      v: 1,
      offers: {},
      gone: { Ab3_x9Zq: { t: "Welder", f: ["7212"], cc: "fr" } },
    }),
    "lookup/4095.json": json(PublishedOfferLookup, { v: 1, offers: {} }),
    ...catalogueFiles(),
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

// The dataset in a new temporary folder; `pointer: false` leaves current.json out (nothing published yet), and
// `leaveOut` names files the current version lacks.
export async function writeTestDataset({
  pointer = true,
  leaveOut = [],
}: {
  pointer?: boolean;
  leaveOut?: readonly string[];
} = {}): Promise<TestDataset> {
  const folder = await mkdtemp(join(tmpdir(), "published-"));
  const current = versionFiles(CURRENT);
  for (const path of leaveOut) delete current[path];
  const files = {
    [OLDER]: versionFiles(OLDER),
    [CURRENT]: current,
    [UNFINISHED]: versionFiles(UNFINISHED),
  };
  for (const [version, contents] of Object.entries(files))
    await writeFiles(join(folder, version), contents);
  if (pointer)
    await writeFile(join(folder, "current.json"), pointerText(CURRENT));
  return { folder, files };
}
