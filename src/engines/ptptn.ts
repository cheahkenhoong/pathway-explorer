/**
 * PTPTN (Perbadanan Tabung Pendidikan Tinggi Nasional) loan engine — sourced from
 * PTPTN_Eligibility_Rules_and_Loan_Amounts_2026.xlsx (see pathway-data/ptptn.json). Pure
 * functions: graph node + institution + student settings in, an annual/estimated loan figure
 * out. Malaysia-only by design (PTPTN funds Malaysian institutions for Malaysian citizens) —
 * every entry point here returns null outside that scope rather than fabricating a figure.
 */
import type { GraphNode } from '../types/graph';
import type { PtptnLoanRow, PtptnStudyLevelKey, University } from './types';
import { ptptnData } from '../graph/pathwayData';

export type PtptnInstitutionType = 'IPTA' | 'IPTS';

/** Dummy, non-MY options exist only so the "country I'm from" selector has real choices — PTPTN
 * is a Malaysian domestic loan scheme, so every one of these hides the PTPTN feature entirely
 * (see hooks/usePtptn.ts and AppShell.tsx). Not sourced data, just illustrative alternatives. */
export type PtptnOriginCountry = 'MY' | 'SG' | 'ID' | 'CN' | 'IN' | 'OTHER';

/** Mirrors 05_Funding_Tier_Rules directly: STR → 100% (max); not STR and monthly household
 * income under the RM8,000 threshold → 75%; RM8,000 or over (but under the RM50,000 adjusted-
 * income ceiling) → 50%; over the ceiling → not eligible on income grounds at all (PTPTN-03, a
 * "Hard" gate distinct from the funding-tier test). `null` means the student hasn't answered yet. */
export type PtptnIncomeCategory = 'str' | 'below_8000' | 'at_or_above_8000' | 'above_ceiling';

export interface PtptnSettings {
  /** null until the student explicitly picks one — see StartingPointModal.tsx's "Choose country"
   * placeholder. Every check below already treats non-'MY' as "no PTPTN", so null naturally falls
   * into that same branch with no extra handling needed. */
  originCountry: PtptnOriginCountry | null;
  incomeCategory: PtptnIncomeCategory | null;
}

export const PTPTN_STUDY_LEVEL_LABEL: Record<PtptnStudyLevelKey, string> = {
  foundation: 'Foundation',
  diploma: 'Diploma',
  diploma_health: 'Diploma — Pharmacy, Dentistry & Health Sciences',
  bachelor_science: "Bachelor's — Science",
  bachelor_arts: "Bachelor's — Arts",
  bachelor_health: "Bachelor's — Pharmacy, Dentistry & Health Sciences",
  bachelor_medicine: "Bachelor's — Medicine (MBBS)",
  masters: "Master's",
  phd: 'PhD',
};

/** Display order for the full loan-table structure (Foundation → Diploma → Bachelor's →
 * postgraduate) — the source workbook's own table order, reused wherever every study level needs
 * listing at once (e.g. FeesScholarshipsButton.tsx's "see the full PTPTN loan structure"
 * disclosure), rather than the Record's own (insertion) key order. */
export const PTPTN_STUDY_LEVEL_ORDER: readonly PtptnStudyLevelKey[] = [
  'foundation',
  'diploma',
  'diploma_health',
  'bachelor_science',
  'bachelor_arts',
  'bachelor_health',
  'bachelor_medicine',
  'masters',
  'phd',
];

/** Bachelor's-level PTPTN categories the sourced loan tables split by (02_Study_Level_Eligibility
 * / 03/04_*_Loan_Amounts) — derived from fields.json's own `typical_award` (real, sourced data),
 * not guessed from field names. Medicine (MBBS/MD) and the Pharmacy/Dentistry/Health-Sciences
 * cluster are named explicitly in the source; every other field falls into the generic
 * Science-vs-Arts split the loan table itself uses. */
const PTPTN_HEALTH_FIELD_IDS = new Set(['dentistry', 'pharmacy', 'health', 'nursing', 'mls', 'physio']);

/** Everything here has a `typical_award` containing "Sc" (BSc/BSc-variant) in fields.json, except
 * four explicit, documented overrides: engineering/mech_eng/ee_eng/civil_eng (BEng — a technical
 * degree the source's "Science" loan category is clearly meant to cover, even though "BEng"
 * itself has no literal "Sc"), and vetmed (DVM — not itemised anywhere in the source workbook at
 * all; best-effort placed here as a clinical/veterinary SCIENCE degree rather than defaulting it
 * to the Arts bucket). Not in scope for the Health-Sciences cluster above since the source names
 * that cluster specifically (Pharmacy/Dentistry/Health Sciences), not veterinary medicine. */
const PTPTN_SCIENCE_FIELD_IDS = new Set([
  'engineering',
  'mech_eng',
  'ee_eng',
  'civil_eng',
  'architecture',
  'compsci',
  'cyber',
  'ai',
  'biomed',
  'biotech',
  'datasci',
  'actuarial',
  'qs',
  'hospitality',
  'logistics',
  'vetmed',
]);

export function bachelorCategoryForField(fieldId: string): PtptnStudyLevelKey {
  if (fieldId === 'medicine') return 'bachelor_medicine';
  if (PTPTN_HEALTH_FIELD_IDS.has(fieldId)) return 'bachelor_health';
  if (PTPTN_SCIENCE_FIELD_IDS.has(fieldId)) return 'bachelor_science';
  // Default/fallback bucket — accounting, business, arts, culinary, economics, education, ece,
  // psychology, law, and any future field not explicitly classified above.
  return 'bachelor_arts';
}

/** Which PTPTN loan-table row (if any) this graph node falls under — null for anything PTPTN
 * doesn't fund at all: secondary qualifications, every Pre-U route (STPM/A-Level/IBDP/etc — "For
 * Pre-Uni programmes PTPTN loan is NOT AVAILABLE", confirmed with the user), UK/AU-destination
 * programmes (PTPTN funds Malaysian institutions only), and non-programme node types (career,
 * professional_requirement, institution). */
export function ptptnStudyLevelForNode(node: GraphNode): PtptnStudyLevelKey | null {
  if (node.countryDestination !== 'MY') return null;
  const id = node.id;
  if (id.startsWith('foundation-')) return 'foundation';
  if (id.startsWith('diploma-') && node.field) return ptptnStudyLevelFor('diploma', node.field);
  if (id.startsWith('degree-') && node.field) return ptptnStudyLevelFor('degree', node.field);
  if (id.startsWith('master-')) return 'masters';
  if (id.startsWith('phd-')) return 'phd';
  return null;
}

/** The same foundation/diploma(+health)/degree(→bachelor category) mapping ptptnStudyLevelForNode
 * uses, exposed directly for callers that already know a field + level without going through a
 * real graph node id — e.g. Transfer Pathways' synthetic nodes (graph/transferPathways.ts),
 * which don't match any of the id prefixes above but still represent a real, known study level.
 * `level: 'master'|'phd'` isn't handled here (Transfer Pathways has no postgraduate routes) —
 * callers needing those still go through ptptnStudyLevelForNode. */
export function ptptnStudyLevelFor(level: 'foundation' | 'diploma' | 'degree', fieldId: string): PtptnStudyLevelKey {
  if (level === 'foundation') return 'foundation';
  if (level === 'diploma') return PTPTN_HEALTH_FIELD_IDS.has(fieldId) ? 'diploma_health' : 'diploma';
  return bachelorCategoryForField(fieldId);
}

export function ptptnInstitutionType(uni: University): PtptnInstitutionType {
  return uni.scholarship_profile === 'PUBLIC' ? 'IPTA' : 'IPTS';
}

/** IPTA's sourced loan table (03_IPTA_Loan_Amounts) has no dedicated Foundation, Health-Sciences,
 * or Medicine row at all — but 02_Study_Level_Eligibility still marks Foundation as "generally
 * not eligible" at IPTA (a real exclusion, no fallback), while Medicine/Health/Diploma-Health ARE
 * marked eligible at IPTA with no separate amount given. The only defensible reading is that
 * those borrow the nearest generic IPTA row that exists (Bachelor's–Science for the two Bachelor's
 * categories, plain Diploma for Diploma-Health) — documented here rather than silently fabricated. */
const IPTA_FALLBACK: Partial<Record<PtptnStudyLevelKey, PtptnStudyLevelKey>> = {
  bachelor_medicine: 'bachelor_science',
  bachelor_health: 'bachelor_science',
  diploma_health: 'diploma',
};

/** The loan-table row for this study level at a general institution TYPE — applies the same IPTA
 * fallback ptptnLoanRowFor uses (see IPTA_FALLBACK above), but NOT the IPTS Foundation whitelist
 * restriction, since that's specific to one institution, not a property of "IPTS" as a whole.
 * Exposed for callers that want the full loan-table structure independent of any one institution
 * (e.g. FeesScholarshipsButton.tsx's "see the full PTPTN loan structure" disclosure). */
export function ptptnLoanRowForType(studyLevel: PtptnStudyLevelKey, institutionType: PtptnInstitutionType): PtptnLoanRow | null {
  const effectiveLevel = institutionType === 'IPTA' ? (IPTA_FALLBACK[studyLevel] ?? studyLevel) : studyLevel;
  return ptptnData.loanTables[institutionType][effectiveLevel];
}

/** The loan-table row for this study level at this specific institution — null when PTPTN
 * doesn't fund this combination at all (e.g. IPTA Foundation, IPTS Master's/PhD, or an IPTS
 * Foundation offering outside the PTPTN-approved whitelist). */
export function ptptnLoanRowFor(studyLevel: PtptnStudyLevelKey, uni: University): PtptnLoanRow | null {
  const institutionType = ptptnInstitutionType(uni);
  if (studyLevel === 'foundation' && institutionType === 'IPTS' && !ptptnData.foundationIptsWhitelistInstitutionIds.includes(uni.id)) {
    return null;
  }
  return ptptnLoanRowForType(studyLevel, institutionType);
}

const FOUNDATION_IPTS_FUNDED_NOTE = `PTPTN funds Foundation only at PTPTN-approved private institutions: ${ptptnData.foundationIptsWhitelistInstitutionIds.join(', ').toUpperCase()}.`;

/** The same reason as short bullet points for display ("Notes:"); null when PTPTN does fund this combination. */
export function ptptnLoanUnavailableNotes(studyLevel: PtptnStudyLevelKey, uni: University): string[] | null {
  if (ptptnLoanRowFor(studyLevel, uni)) return null;
  if (studyLevel === 'foundation' && ptptnInstitutionType(uni) === 'IPTS') return [FOUNDATION_IPTS_FUNDED_NOTE, ptptnData.foundationIptsWhitelistNote];
  const reason = ptptnLoanUnavailableReason(studyLevel, uni);
  return reason ? [reason] : null;
}

/** A short, student-facing reason PTPTN doesn't fund this specific node+institution combination
 * — null when it IS funded (use ptptnLoanRowFor's result for that case) or when the gap is purely
 * about income (handled separately by ptptnFundingTier). */
export function ptptnLoanUnavailableReason(studyLevel: PtptnStudyLevelKey, uni: University): string | null {
  if (ptptnLoanRowFor(studyLevel, uni)) return null;
  const institutionType = ptptnInstitutionType(uni);
  if (studyLevel === 'foundation') {
    return institutionType === 'IPTA'
      ? 'PTPTN does not fund Foundation programmes at public universities (IPTA).'
      : `${FOUNDATION_IPTS_FUNDED_NOTE} ${ptptnData.foundationIptsWhitelistNote}`;
  }
  if (studyLevel === 'masters' || studyLevel === 'phd') {
    return `PTPTN does not fund ${PTPTN_STUDY_LEVEL_LABEL[studyLevel]} study at private institutions (IPTS) under the ordinary loan schedule.`;
  }
  return 'PTPTN loan data is not available for this offering.';
}

/** STR → 100% (max); household income under RM8,000/month (not STR) → 75%; RM8,000+ but under
 * the RM50,000 ceiling → 50%; over the ceiling, or not yet answered, or the student isn't
 * Malaysian → no tier at all (see ptptnFundingTierBlockedReason for why). */
export function ptptnFundingTier(settings: PtptnSettings): 'max' | 'tier75' | 'tier50' | null {
  if (settings.originCountry !== 'MY') return null;
  switch (settings.incomeCategory) {
    case 'str':
      return 'max';
    case 'below_8000':
      return 'tier75';
    case 'at_or_above_8000':
      return 'tier50';
    default:
      return null;
  }
}

export function ptptnAnnualAmount(row: PtptnLoanRow, tier: 'max' | 'tier75' | 'tier50'): number {
  return tier === 'max' ? row.max : tier === 'tier75' ? row.tier75 : row.tier50;
}

/** PTPTN disburses per academic year — the loan tables are annual RM figures — so a total-
 * programme estimate needs the number of years the offering actually runs. Rounded to the
 * nearest whole year (minimum 1) since PTPTN doesn't publish a part-year disbursement schedule
 * this app could otherwise model precisely. */
export function ptptnProgrammeYears(durationMonths: number): number {
  return Math.max(1, Math.round(durationMonths / 12));
}
