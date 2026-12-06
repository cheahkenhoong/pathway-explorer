import type { StepOption } from './traversal';
import type { Country } from '../types/graph';
import { GENERIC_PREU_ROUTE_IDS } from './generateFieldGraph';

const PREU_ROUTE_ID_SET = new Set(GENERIC_PREU_ROUTE_IDS);

/**
 * The "shape" a next step takes, independent of country — grouped up front so a student picks a
 * track (Pre-University / Foundation / Diploma / Certificate / Bachelor's / Master's / PhD)
 * before ever seeing a field-of-study list, per the real-world decision order (spec discussion:
 * "choose Pre-U... or Foundation or Diploma instead of choosing the FOS"). Combined with the
 * option's own `countryDestination` (via stepGroupKey) rather than baked into the bucket itself,
 * so the same 8 buckets serve every country's options — a node's group is never just "Other"
 * with no country context, and no new bucket ids are needed when a new country's data lands.
 */
export type TypeBucket = 'preu' | 'foundation' | 'navitas' | 'diploma' | 'certificate' | 'degree' | 'master' | 'phd' | 'professional' | 'other';

export const TYPE_BUCKET_ORDER: TypeBucket[] = [
  'preu',
  'foundation',
  'navitas',
  'diploma',
  'certificate',
  'degree',
  'master',
  'phd',
  'professional',
  'other',
];

export const TYPE_BUCKET_LABEL: Record<TypeBucket, string> = {
  preu: 'Pre-University',
  foundation: 'Foundation',
  navitas: 'Navitas Pathway Programme',
  diploma: 'Diploma',
  certificate: 'Certificate / Vocational',
  degree: "Bachelor's",
  master: "Master's",
  phd: 'PhD',
  professional: 'Professional Qualification',
  other: 'Other',
};

/** Ids of the ACCA entry-point nodes (see data/seed/fields/acca.ts) — hand-checked literal list,
 * matching this codebase's "independent literal copies over coupling" convention rather than
 * importing acca.ts's node array just to derive ids from it. */
const PROFESSIONAL_QUALIFICATION_ID_SET = new Set(['acca-direct', 'acca-diploma-entry', 'acca-degree-entry']);

export function typeBucketFor(option: StepOption): TypeBucket {
  const id = option.node.id;
  if (PREU_ROUTE_ID_SET.has(id)) return 'preu';
  // Non-MY ids carry a `{country}-` prefix (uk-foundation-year, au-degree-{field}, ...) ahead of
  // the same shape MY ids already use — strip it (derived from the option's own
  // countryDestination, not a hardcoded literal) so one set of patterns covers every country,
  // including ones added after this code was written.
  const prefix = `${option.node.countryDestination.toLowerCase()}-`;
  const unprefixed = option.node.countryDestination !== 'MY' && id.startsWith(prefix) ? id.slice(prefix.length) : id;
  // The Navitas Pathway Programme's entry-level node gets its own top-level group — a sibling
  // tile next to "Foundation" in the Add Next Step list, not nested inside it (deliberate
  // positioning choice: it's a distinct, lower-bar alternative route, not just another field
  // option within the regular Foundation bucket). Checked before the generic 'foundation-'
  // prefix match below, which would otherwise also catch it. Only the entry node (not the
  // per-field uk-degree-navitas-{field}/au-degree-navitas-{field} Bachelor's it leads to, which
  // stays in the regular 'degree' bucket alongside the standard Bachelor's options).
  if (unprefixed === 'foundation-navitas') return 'navitas';
  if (unprefixed.startsWith('foundation-')) return 'foundation';
  if (unprefixed.startsWith('diploma-')) return 'diploma';
  if (unprefixed === 'certificate-vocational') return 'certificate';
  if (PROFESSIONAL_QUALIFICATION_ID_SET.has(unprefixed)) return 'professional';
  if (unprefixed.startsWith('degree-')) return 'degree';
  if (unprefixed.startsWith('master-')) return 'master';
  if (unprefixed.startsWith('phd-')) return 'phd';
  return 'other';
}


/** One plain line under each level on the "Start browsing" list: how long it usually takes and what it leads to. */
export const TYPE_BUCKET_BLURB: Record<TypeBucket, string> = {
  preu: 'Usually 1 to 2 years. Leads to a degree.',
  foundation: 'About 1 year. Leads to a degree.',
  navitas: 'A lower-bar route into a UK or Australian degree.',
  diploma: '2 to 3 years. Work-ready, or top up to a degree.',
  certificate: 'Short, practical study.',
  degree: 'Typically 3 to 4 years at a university.',
  master: '1 to 2 years of postgraduate study.',
  phd: 'Research towards a doctorate.',
  professional: 'An industry qualification, such as ACCA.',
  other: 'Other ways to continue.',
};

export const COUNTRY_ORDER_ALL: Country[] = ['MY', 'UK', 'AU'];

/** The levels that count when deciding how to open the menu: ACCA-style professional routes and "other" shortcuts are side options. */
const isMainLevel = (b: TypeBucket) => b !== 'other' && b !== 'professional';

/**
 * How the "Start browsing" part of Add next stage opens, from the options the student's current start leads to:
 * - 'levels': two or more levels to choose between (after SPM: Pre-U, Foundation, Diploma...): list the levels, countries as a filter.
 * - 'single': one level with many programmes, in one country or several (after A-Level: the Bachelor's; after CIMP: Malaysian Bachelor's only): skip the level step and go on to
 *   choosing by field or by university, with a country filter.
 * - 'levels' also covers a single level with a programme or two per country (after a Diploma or Bachelor's in a fixed field): the level card
 *   comes first and opens its countries, so every stage is browsed level first.
 * - 'countries': options with no academic level at all (only professional or "other" routes): country first.
 * - 'none': one group only, nothing to choose between.
 */
export type StartViewKind = 'levels' | 'single' | 'countries' | 'none';

/** Options per group above which a lone level is browsed by field or university rather than just by country. */
const MANY_PROGRAMMES = 3;

export function startViewKind(options: StepOption[]): StartViewKind {
  const groups = new Map<string, number>();
  for (const o of options) {
    const key = `${o.node.countryDestination}:${typeBucketFor(o)}`;
    groups.set(key, (groups.get(key) ?? 0) + 1);
  }
  if (groups.size === 0) return 'none';
  if (groups.size === 1) {
    // One group only: still show it as a level (with its programmes by field or university) when it is a main level with many programmes,
    // as after CIMP, MUFY or Matrikulasi (Malaysian degrees only), so every start browses the same way. A lone group of a few is nothing to choose.
    const [[key, count]] = [...groups];
    return isMainLevel(key.split(':')[1] as TypeBucket) && count > MANY_PROGRAMMES ? 'single' : 'none';
  }
  const mainBuckets = new Set<TypeBucket>();
  let biggestMainGroup = 0;
  for (const [key, count] of groups) {
    const bucket = key.split(':')[1] as TypeBucket;
    if (isMainLevel(bucket)) {
      mainBuckets.add(bucket);
      biggestMainGroup = Math.max(biggestMainGroup, count);
    }
  }
  if (mainBuckets.size >= 2) return 'levels';
  if (mainBuckets.size === 1 && biggestMainGroup > MANY_PROGRAMMES) return 'single';
  // Whatever the next level is (even a lone Master's with one programme per country), the student meets the LEVEL first and the countries
  // under it, so every stage opens the same way. Country-first is only for options with no level at all.
  if (mainBuckets.size >= 1) return 'levels';
  return 'countries';
}

export interface LevelSummary {
  bucket: TypeBucket;
  /** Options per country at this level, for the countries in scope only. */
  byCountry: Partial<Record<Country, number>>;
  total: number;
}

/** The levels present among the options, in display order, with how many options each has per country (limited to `country` when one is chosen). */
export function levelSummaries(options: StepOption[], country: Country | 'ALL'): LevelSummary[] {
  const map = new Map<TypeBucket, Partial<Record<Country, number>>>();
  for (const o of options) {
    const c = o.node.countryDestination;
    if (country !== 'ALL' && c !== country) continue;
    const b = typeBucketFor(o);
    const row = map.get(b) ?? {};
    row[c] = (row[c] ?? 0) + 1;
    map.set(b, row);
  }
  return TYPE_BUCKET_ORDER.filter((b) => map.has(b)).map((bucket) => {
    const byCountry = map.get(bucket)!;
    return { bucket, byCountry, total: Object.values(byCountry).reduce((n, x) => n + (x ?? 0), 0) };
  });
}

/** The country the level screens open on: Malaysia when the options lead there, otherwise the first country they do lead to. */
export function defaultLevelCountry(options: StepOption[]): Country | null {
  const present = COUNTRY_ORDER_ALL.filter((c) => options.some((o) => o.node.countryDestination === c));
  return present.includes('MY') ? 'MY' : (present[0] ?? null);
}
