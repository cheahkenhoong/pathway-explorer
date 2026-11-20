/**
 * Scholarship engine — SPEC.md §5. Pure functions: data in, tier/waiver out.
 */
import type { Scholarships, Tier, University } from './types';
import { ladderKind, meetsThreshold } from './grades';

/** SPEC §5.1 — maps a raw result to a merit tier using the qualification's own ladder. */
export function meritTier(
  qualification: string,
  result: string,
  schol: Scholarships,
  entering: 'foundation' | 'degree',
): Tier {
  const ladder = entering === 'foundation' ? schol.high_school_quals[qualification] : schol.preu_quals[qualification];
  if (!ladder || !result.trim()) return 'below';

  const kind = ladderKind(ladder.scale, qualification);
  for (const tier of ['T1', 'T2', 'T3', 'T4'] as const) {
    if (meetsThreshold(kind, result, ladder[tier])) return tier;
  }
  return 'below';
}

export interface WaiverResult {
  waiver: string;
  excluded: boolean;
  reason?: string;
}

/** SPEC §5.2/§5.4/§5.5's Medicine/Dentistry carve-out, factored out so it can be checked BEFORE
 * an institution is picked too (waiverRangeAcrossProfiles below also excludes these fields, but
 * — unlike waiverFor — has no University to derive a reason from) as well as after (waiverFor).
 * `scholarships.exclusions` is prose, not a machine-readable field-id list, so this is a
 * documented derivation from it, not a literal lookup. */
export function medicineDentistryExclusionReason(fieldId: string | undefined): string | undefined {
  return fieldId === 'medicine' || fieldId === 'dentistry'
    ? 'Merit waivers usually exclude Medicine/Dentistry (see scholarships.json exclusions).'
    : undefined;
}

/** SPEC §5.2 / §5.4 / §5.5 — waiver string for a university + tier, honouring exclusions and
 * the PUBLIC-profile carve-out. `fieldId` is undefined for a generic (non-field-scoped) Pre-U
 * route node — the Medicine/Dentistry exclusion naturally never fires there, which is correct: a
 * route like A-Level isn't itself a "field" for the exclusion to apply to.
 *
 * `applyMedDentExclusion` (default true) lets a caller opt OUT of the Medicine/Dentistry carve-out
 * — used for Foundation-level Medicine/Dentistry specifically, per explicit user request that every
 * Foundation track (including these two) show a real Gross/Merit Scholarship/Net Fee breakdown.
 * Everywhere else (Diploma, the generic Pre-U routes, Degree, Master's) keeps the real sourced
 * exclusion — this is a narrow, Foundation-only override, not a removal of the exclusion itself. */
export function waiverFor(
  uni: University,
  tier: Tier,
  fieldId: string | undefined,
  schol: Scholarships,
  applyMedDentExclusion = true,
): WaiverResult {
  const medDentReason = applyMedDentExclusion ? medicineDentistryExclusionReason(fieldId) : undefined;
  if (medDentReason) {
    return { waiver: '—', excluded: true, reason: medDentReason };
  }
  if (uni.scholarship_profile === 'PUBLIC') {
    return { waiver: '—', excluded: true, reason: `Public university — apply via ${uni.schemes}.` };
  }
  const table = schol.waiver_by_tier[uni.scholarship_profile as 'PREMIUM' | 'VALUE'];
  return { waiver: table?.[tier] ?? '—', excluded: false };
}

/** SPEC §5.3 — CGPA progression waiver for Foundation/Diploma → Degree moves. */
export function cgpaProgressionWaiver(profile: 'PREMIUM' | 'VALUE', cgpa: number, schol: Scholarships): string {
  const bands = schol.cgpa_progression[profile];
  const sortedBands = Object.keys(bands)
    .map(Number)
    .sort((a, b) => b - a);
  for (const band of sortedBands) {
    if (cgpa >= band) return bands[band.toFixed(2)] ?? '—';
  }
  return '—';
}

/** SPEC §5.3 — the Diploma→Degree-Yr2 credit-transfer note specifically (CGPA 3.0+ only). */
export function diplomaToDegreeWaiver(cgpa: number, schol: Scholarships): string | null {
  return cgpa >= 3.0 ? schol.diploma_to_degree_note : null;
}

export interface PercentRange {
  min: number;
  max: number;
}

/** Min/max across whatever defined numbers are present — null if none are. Used wherever a
 * percentage range needs deriving from a set of per-offering figures that may be sparse (e.g.
 * UK/AU's offeringScholarshipPct, absent on every PhD edge) rather than from a source table. */
export function rangeOf(values: (number | undefined)[]): PercentRange | null {
  const defined = values.filter((v): v is number => v !== undefined);
  return defined.length > 0 ? { min: Math.min(...defined), max: Math.max(...defined) } : null;
}

/** Parses a waiver percentage string ("25%", "75–100%", "—") into a numeric range — both bounds
 * equal for a single fixed percentage, null for "—" or any string with no percentage in it
 * (excluded/no-waiver cases). Matches both the en-dash the source JSON uses and a plain hyphen,
 * and works equally on a bare "25%" or one embedded in a longer sentence (e.g.
 * diploma_to_degree_note's "CGPA 3.0+ ≈ 15–20% waiver for one year..."). */
export function parseWaiverPercent(raw: string): PercentRange | null {
  const range = raw.match(/(\d+(?:\.\d+)?)\s*[–-]\s*(\d+(?:\.\d+)?)\s*%/);
  if (range) return { min: parseFloat(range[1]), max: parseFloat(range[2]) };
  const single = raw.match(/(\d+(?:\.\d+)?)\s*%/);
  if (single) return { min: parseFloat(single[1]), max: parseFloat(single[1]) };
  return null;
}

/** The full plausible waiver range for a tier before a specific institution is picked — the
 * actual waiver genuinely depends on which university's profile (PREMIUM/VALUE) the student
 * ends up at, so this takes the widest span across both tables rather than guessing one. PUBLIC-
 * profile universities never carry a merit waiver at all (see waiverFor), so they don't
 * contribute to this range — only PREMIUM/VALUE do. Returns null for Medicine/Dentistry (same
 * exclusion waiverFor applies, unless applyMedDentExclusion is false — see waiverFor's doc
 * comment) or when neither table has an entry for this tier. */
export function waiverRangeAcrossProfiles(
  tier: Tier,
  fieldId: string | undefined,
  schol: Scholarships,
  applyMedDentExclusion = true,
): PercentRange | null {
  if (applyMedDentExclusion && (fieldId === 'medicine' || fieldId === 'dentistry')) return null;
  const candidates = [schol.waiver_by_tier.PREMIUM?.[tier], schol.waiver_by_tier.VALUE?.[tier]]
    .map((raw) => (raw ? parseWaiverPercent(raw) : null))
    .filter((c): c is PercentRange => c !== null);
  if (candidates.length === 0) return null;
  return {
    min: Math.min(...candidates.map((c) => c.min)),
    max: Math.max(...candidates.map((c) => c.max)),
  };
}

/** The four real merit tiers a result can land in — 'below' is deliberately excluded from both
 * range functions just below: it's not a grade-based merit outcome (see waiverFor's own
 * 'below'-tier VALUE-profile flat discount, which is a separate, non-merit registration
 * discount), so folding it into a "potential merit savings" range would understate the floor
 * with a figure that isn't really merit at all. */
const MERIT_TIERS: readonly Tier[] = ['T1', 'T2', 'T3', 'T4'];

/** "Potential savings" range for a card where a university IS already picked but results aren't
 * in yet — the waiver percentage still swings across which of the four merit tiers the eventual
 * result lands in, at this ONE institution's own (already-fixed) profile. Mirrors waiverFor's own
 * PUBLIC-profile/Medicine-Dentistry exclusions (null in both cases — a public university or an
 * excluded field never has a merit range to show, regardless of tier). */
export function waiverRangeAcrossTiers(
  uni: University,
  fieldId: string | undefined,
  schol: Scholarships,
  applyMedDentExclusion = true,
): PercentRange | null {
  if (applyMedDentExclusion && (fieldId === 'medicine' || fieldId === 'dentistry')) return null;
  if (uni.scholarship_profile === 'PUBLIC') return null;
  const table = schol.waiver_by_tier[uni.scholarship_profile as 'PREMIUM' | 'VALUE'];
  const candidates = MERIT_TIERS.map((tier) => (table?.[tier] ? parseWaiverPercent(table[tier]) : null)).filter(
    (c): c is PercentRange => c !== null,
  );
  if (candidates.length === 0) return null;
  return {
    min: Math.min(...candidates.map((c) => c.min)),
    max: Math.max(...candidates.map((c) => c.max)),
  };
}

/** "Potential savings" range for a card where NEITHER a university nor results are in yet — the
 * widest honest range, spanning every merit tier across both PREMIUM/VALUE profiles (the union of
 * what waiverRangeAcrossProfiles would report for each tier individually). Coarser than either of
 * the other two range functions by design: it's genuinely the least certain of the three states. */
export function widestWaiverRange(fieldId: string | undefined, schol: Scholarships, applyMedDentExclusion = true): PercentRange | null {
  const perTier = MERIT_TIERS.map((tier) => waiverRangeAcrossProfiles(tier, fieldId, schol, applyMedDentExclusion)).filter(
    (r): r is PercentRange => r !== null,
  );
  if (perTier.length === 0) return null;
  return {
    min: Math.min(...perTier.map((r) => r.min)),
    max: Math.max(...perTier.map((r) => r.max)),
  };
}

export interface TierLadderRow {
  tier: Tier;
  /** The grade/score threshold text for this tier, straight from the qualification's own ladder
   * (e.g. SPM's "9A+") — null for 'below', which has no threshold of its own (it's simply
   * "didn't reach T4"). */
  threshold: string | null;
  /** Same fixed-vs-range rule as computeFeeBreakdown's input: a range across PREMIUM/VALUE
   * profiles before an institution is picked, a single fixed figure once one is. Null where no
   * waiver applies (PREMIUM's "below", or an excluded field at this institution). */
  waiverPercent: PercentRange | null;
}

/** The full T1-T4 (+ below) tier ladder for one qualification — grade/score threshold alongside
 * the resulting waiver at each rung, not just the student's current one. Lets a student see
 * exactly what a better result would unlock instead of the fee breakdown feeling like a black
 * box. Returns [] if this qualification has no ladder in the source data (shouldn't happen for
 * any qualification that already produced a real MeritTierInfo, since meritTier() itself depends
 * on the same lookup). */
export function tierLadder(
  qualificationLabel: string,
  fieldId: string | undefined,
  selectedUni: University | undefined,
  schol: Scholarships,
  applyMedDentExclusion = true,
): TierLadderRow[] {
  const table = schol.high_school_quals[qualificationLabel] ?? schol.preu_quals[qualificationLabel];
  if (!table) return [];
  const tiers: Tier[] = ['T1', 'T2', 'T3', 'T4', 'below'];
  return tiers.map((tier) => ({
    tier,
    threshold: tier === 'below' ? null : table[tier],
    waiverPercent: selectedUni
      ? fixedWaiverForTier(selectedUni, tier, fieldId, schol, applyMedDentExclusion)
      : waiverRangeAcrossProfiles(tier, fieldId, schol, applyMedDentExclusion),
  }));
}

function fixedWaiverForTier(
  uni: University,
  tier: Tier,
  fieldId: string | undefined,
  schol: Scholarships,
  applyMedDentExclusion = true,
): PercentRange | null {
  const result = waiverFor(uni, tier, fieldId, schol, applyMedDentExclusion);
  if (result.excluded) return null;
  const parsed = parseWaiverPercent(result.waiver);
  return parsed ? { min: parsed.min, max: parsed.min } : null;
}

export interface FeeBreakdown {
  grossMYR: { min: number; max: number };
  waiverPercent: PercentRange;
  deductionMYR: { min: number; max: number };
  netMYR: { min: number; max: number };
}

/** Turns a gross fee (range or, when min===max, a single fixed figure) plus a waiver percentage
 * (ditto) into a Gross/Deduction/Net breakdown. Best case (lowest net) pairs the lowest gross
 * with the highest waiver%; worst case (highest net) pairs the highest gross with the lowest
 * waiver% — so a fully-resolved gross AND a fully-resolved waiver% naturally collapse this to a
 * single fixed net figure, with no separate "fixed" code path needed. deductionMYR is derived
 * from the SAME scenario pairing as each net endpoint (gross.min/waiver.max together, gross.max/
 * waiver.min together) rather than cross-pairing them — cross-pairing (an earlier version of this
 * function) could send deductionMYR.min negative whenever the gross and waiver ranges were both
 * wide (e.g. a cross-profile "15–20%" waiver over a "RM14k–RM40k" gross range), since it compared
 * the lowest gross against the highest possible net rather than the net that gross actually
 * produced. Both same-pairing deltas are individually always >= 0 (net can never exceed its own
 * gross), so min()/max() them defensively in case a future data shape flips their natural order. */
export function computeFeeBreakdown(gross: { min: number; max: number }, waiver: PercentRange): FeeBreakdown {
  const netMin = Math.max(0, Math.round(gross.min * (1 - waiver.max / 100)));
  const netMax = Math.max(0, Math.round(gross.max * (1 - waiver.min / 100)));
  const deductionA = gross.min - netMin;
  const deductionB = gross.max - netMax;
  return {
    grossMYR: gross,
    waiverPercent: waiver,
    deductionMYR: { min: Math.min(deductionA, deductionB), max: Math.max(deductionA, deductionB) },
    netMYR: { min: netMin, max: netMax },
  };
}
