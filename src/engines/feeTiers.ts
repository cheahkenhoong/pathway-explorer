import type { BudgetTier, DegreeType, Dest, FeeBandRow, PathwayKind, RouteIntent } from './recommendTypes';
import bandsJson from '../pathway-data/fee_bands.json';

export interface FeeAssumption {
  component: string;
  location: 'Malaysia' | 'Australia' | 'UK';
  basis: 'whole' | 'perYear';
  lowMYR: number;
  midMYR: number;
  highMYR: number;
}

export interface FeeBands {
  rows: FeeBandRow[];
  assumptions: Record<string, FeeAssumption>;
  degreeYears: Record<DegreeType, number>;
}

export const feeBands = bandsJson as unknown as FeeBands;

const MED_FIELDS = new Set(['medicine', 'dentistry', 'vetmed']);
const ENG_FIELDS = new Set(['engineering', 'mech_eng', 'ee_eng', 'civil_eng']);

export function degreeTypeFor(fieldId: string, degreeYears: number): DegreeType {
  if (MED_FIELDS.has(fieldId)) return 'MED';
  if (ENG_FIELDS.has(fieldId)) return 'ENG';
  return degreeYears <= 3.5 ? 'GEN' : 'ENG';
}

export interface BandQuery {
  pathway: PathwayKind;
  degreeType: DegreeType;
  intent: RouteIntent;
  country: Dest;
  split?: string | null;
}

const localYearsOf = (split: string): number => parseFloat(split.split('+')[0]);

export function findBandRow(rows: readonly FeeBandRow[], q: BandQuery): FeeBandRow | null {
  const same = rows.filter(
    (r) => r.pathway === q.pathway && r.degreeType === q.degreeType && r.intent === q.intent && r.country === q.country,
  );
  const exact = same.find((r) => (r.split ?? null) === (q.split ?? null));
  if (exact) return exact;
  if (!q.split) return null;
  const want = localYearsOf(q.split);
  if (Number.isNaN(want)) return null;
  let best: FeeBandRow | null = null;
  let bestGap = Infinity;
  for (const r of same) {
    if (!r.split) continue;
    const gap = Math.abs(localYearsOf(r.split) - want);
    if (gap < bestGap) {
      best = r;
      bestGap = gap;
    }
  }
  return best;
}

const PRE_DEGREE_SUFFIX: Record<Exclude<PathwayKind, 'Degree only'>, string> = {
  'Foundation + Degree': 'FDN',
  'International Pre-U + Degree': 'PREU',
  'Diploma + Degree': 'DIP',
};

/** Rebuilds a band row from the Assumptions table using the workbook's Pathway Matrix formula. */
export function synthesiseBandRow(q: BandQuery, assumptions: Record<string, FeeAssumption> = feeBands.assumptions): FeeBandRow | null {
  const degYears = feeBands.degreeYears[q.degreeType];
  const isDiploma = q.pathway === 'Diploma + Degree';
  if (isDiploma && q.degreeType === 'MED') return null;
  if ((q.intent === 'local') !== (q.country === 'MY')) return null;

  const preLoc = q.intent === 'overseas' ? q.country : 'MY';
  const pre = q.pathway === 'Degree only' ? null : assumptions[`${preLoc}_${PRE_DEGREE_SUFFIX[q.pathway]}`];
  if (q.pathway !== 'Degree only' && !pre) return null;

  // A diploma replaces the first degree year; the workbook counts it as the first local year of a split.
  const payable = isDiploma ? degYears - 1 : degYears;
  let localYrs = 0;
  let abroadYrs = 0;
  if (q.intent === 'local') localYrs = payable;
  else if (q.intent === 'overseas' || q.intent === 'local-pre+abroad') abroadYrs = payable;
  else {
    if (!q.split) return null;
    const splitLocal = localYearsOf(q.split);
    if (Number.isNaN(splitLocal)) return null;
    localYrs = isDiploma ? splitLocal - 1 : splitLocal;
    abroadYrs = payable - localYrs;
    if (localYrs < 0 || abroadYrs < 0) return null;
  }

  const localDeg = assumptions[`MY_DEG_${q.degreeType}`];
  const abroadDeg = q.country === 'MY' ? localDeg : assumptions[`${q.country}_DEG_${q.degreeType}`];
  if (!localDeg || !abroadDeg) return null;

  const total = (pick: (a: FeeAssumption) => number): number =>
    Math.round((pre ? pick(pre) : 0) + localYrs * pick(localDeg) + abroadYrs * pick(abroadDeg));
  return {
    pathway: q.pathway,
    degreeType: q.degreeType,
    intent: q.intent,
    country: q.country,
    split: q.split ?? null,
    lowMYR: total((a) => a.lowMYR),
    typicalMYR: total((a) => a.midMYR),
    highMYR: total((a) => a.highMYR),
  };
}

export function tierBoundaries(r: FeeBandRow): { valueMax: number; premiumMin: number } {
  return { valueMax: (r.lowMYR + r.typicalMYR) / 2, premiumMin: (r.typicalMYR + r.highMYR) / 2 };
}

export function classifyTier(totalMYR: number, r: FeeBandRow): BudgetTier {
  const { valueMax, premiumMin } = tierBoundaries(r);
  if (totalMYR <= valueMax) return 'value';
  if (totalMYR >= premiumMin) return 'premium';
  return 'standard';
}

export function bandRowFor(
  q: BandQuery,
  rows: readonly FeeBandRow[] = feeBands.rows,
): { row: FeeBandRow; synthesised: boolean } | null {
  const found = findBandRow(rows, q);
  if (found) return { row: found, synthesised: false };
  const row = synthesiseBandRow(q);
  return row ? { row, synthesised: true } : null;
}
