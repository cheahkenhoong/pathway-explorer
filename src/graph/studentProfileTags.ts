/**
 * Pure derivation of Student Profile "tags" — auto-computed, never hand-entered, recomputed live
 * from whatever the student has actually entered/saved so far. Only emits a tag when there's real
 * signal (no placeholder/empty tags), and every category is grounded in a field that already
 * exists elsewhere in the app — see the plan this was built from for the full rationale per
 * category.
 */
import type { PtptnSettings } from '../engines/ptptn';
import { ptptnFundingTier } from '../engines/ptptn';
import type { SavedPathwaySnapshot, SpecialArrangement } from '../types/savedPathway';
import type { StudentProfileIdentity, StudentProfileTag } from '../types/studentProfile';
import { fields } from './pathwayData';

const ACADEMIC_LABEL: Record<string, string> = {
  'Completed High School': 'Secondary Level',
  'Completed Foundation / Pre-U Programme': 'Pre-University Level',
  'Completed Diploma': 'Diploma Level',
  'Completed Degree': 'Undergraduate Level',
  'Completed Postgrad': 'Postgraduate Level',
  // Malaysia-origin's own more granular option set — see RegistrationForm.tsx's
  // MY_HIGHEST_QUALIFICATION_OPTIONS. 'Others' is deliberately absent: its actual meaning lives in
  // the free-text highestQualificationOther, not a fixed label this map could sensibly provide.
  SPM: 'Secondary Level',
  'IGCSE / O-Level': 'Secondary Level',
  'IB MYP': 'Secondary Level',
  STPM: 'Pre-University Level',
  UEC: 'Pre-University Level',
  'A-Level': 'Pre-University Level',
  IB: 'Pre-University Level',
  'AUSMAT / SACE': 'Pre-University Level',
  CIMP: 'Pre-University Level',
  MUFY: 'Pre-University Level',
  Matrikulasi: 'Pre-University Level',
  'University Foundation': 'Pre-University Level',
  Diploma: 'Diploma Level',
  Degree: 'Undergraduate Level',
  'Post Grad': 'Postgraduate Level',
};

/** Independent duplicate of NodeCard.tsx/CompareTable.tsx's SPECIAL_ARRANGEMENT_LABEL — see this
 * codebase's "independent literal copies over coupling" convention. */
const SPECIAL_ARRANGEMENT_LABEL: Record<SpecialArrangement, string> = {
  topup: 'Top-Up Programme',
  navitas: 'Navitas Pathway',
  'transfer-official': 'Official Twinning',
  'transfer-custom': 'Custom Transfer',
};

/** Fixed tie-break order for "country interest" — deterministic when two+ countries tie for the
 * most snapshots, rather than depending on array/Map iteration order. */
const COUNTRY_TIE_ORDER: SavedPathwaySnapshot['country'][] = ['Malaysia', 'United Kingdom', 'Australia'];

/** Independent duplicate of CompareTable.tsx's netCostRange — same convention as above; this file
 * has no reason to import a component module for a 4-line pure formula. */
function netCostMidpointMYR(snapshot: SavedPathwaySnapshot): number {
  const { totalCostGrossMYR: gross, scholarshipValueMYR: scholarship } = snapshot;
  const minMYR = Math.max(0, gross.minMYR - scholarship.max);
  const maxMYR = Math.max(0, gross.maxMYR - scholarship.min);
  return (minMYR + maxMYR) / 2;
}

function modeBy<T>(items: T[], keyOf: (item: T) => string, tieOrder?: string[]): string | null {
  if (items.length === 0) return null;
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = keyOf(item);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  let best: string | null = null;
  let bestCount = 0;
  const keysInOrder = tieOrder ? tieOrder.filter((k) => counts.has(k)) : Array.from(counts.keys());
  for (const key of keysInOrder) {
    const count = counts.get(key)!;
    if (count > bestCount) {
      best = key;
      bestCount = count;
    }
  }
  return best;
}

function academicTag(identity: StudentProfileIdentity): StudentProfileTag | null {
  if (identity.highestQualification === 'Others') {
    const custom = identity.highestQualificationOther.trim();
    return custom ? { category: 'academic', label: custom } : null;
  }
  const label = ACADEMIC_LABEL[identity.highestQualification];
  return label ? { category: 'academic', label } : null;
}

function fieldTag(identity: StudentProfileIdentity, snapshots: SavedPathwaySnapshot[]): StudentProfileTag | null {
  if (identity.fieldOfStudy !== '') {
    const name = fields.find((f) => f.id === identity.fieldOfStudy)?.name;
    if (name) return { category: 'field', label: `Field Interest: ${name}` };
  }
  const mode = modeBy(snapshots, (s) => s.finalStageName);
  return mode ? { category: 'field', label: `Field Interest: ${mode}` } : null;
}

function countryTag(snapshots: SavedPathwaySnapshot[]): StudentProfileTag | null {
  const mode = modeBy(snapshots, (s) => s.country, COUNTRY_TIE_ORDER);
  return mode ? { category: 'country', label: `Country Interest: ${mode}` } : null;
}

const PREMIUM_BUDGET_THRESHOLD_MYR = 150_000;

function budgetTag(identity: StudentProfileIdentity, snapshots: SavedPathwaySnapshot[]): StudentProfileTag | null {
  if (identity.priorities.includes('budget')) {
    return { category: 'budget', label: 'Budget-Conscious' };
  }
  if (snapshots.length === 0) return null;
  const average = snapshots.reduce((sum, s) => sum + netCostMidpointMYR(s), 0) / snapshots.length;
  return average >= PREMIUM_BUDGET_THRESHOLD_MYR ? { category: 'budget', label: 'Premium Budget Tolerance' } : null;
}

const AID_TIER_LABEL: Record<'max' | 'tier75' | 'tier50', string> = {
  max: 'PTPTN Max Tier Eligible',
  tier75: 'PTPTN 75% Tier Eligible',
  tier50: 'PTPTN 50% Tier Eligible',
};

function aidTag(ptptnSettings: PtptnSettings): StudentProfileTag | null {
  const tier = ptptnFundingTier(ptptnSettings);
  if (tier) return { category: 'aid', label: AID_TIER_LABEL[tier] };
  if (ptptnSettings.originCountry === 'MY' && ptptnSettings.incomeCategory === 'above_ceiling') {
    return { category: 'aid', label: 'Not PTPTN Eligible (Income Ceiling)' };
  }
  return null;
}

function engagementTag(snapshots: SavedPathwaySnapshot[]): StudentProfileTag | null {
  const count = snapshots.length;
  if (count === 0) return null;
  if (count <= 2) return { category: 'engagement', label: 'Exploring' };
  if (count <= 5) return { category: 'engagement', label: 'Actively Comparing' };
  return { category: 'engagement', label: 'Power Planner' };
}

function arrangementTags(snapshots: SavedPathwaySnapshot[]): StudentProfileTag[] {
  const counts = new Map<SpecialArrangement, number>();
  for (const snapshot of snapshots) {
    for (const stage of snapshot.stages) {
      if (stage.specialArrangement) {
        counts.set(stage.specialArrangement, (counts.get(stage.specialArrangement) ?? 0) + 1);
      }
    }
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([arrangement]) => ({
      category: 'arrangement' as const,
      label: `Special Arrangement Interest: ${SPECIAL_ARRANGEMENT_LABEL[arrangement]}`,
    }));
}

export function computeStudentProfileTags(
  identity: StudentProfileIdentity,
  snapshots: SavedPathwaySnapshot[],
  ptptnSettings: PtptnSettings,
): StudentProfileTag[] {
  return [
    academicTag(identity),
    fieldTag(identity, snapshots),
    countryTag(snapshots),
    budgetTag(identity, snapshots),
    aidTag(ptptnSettings),
    engagementTag(snapshots),
    ...arrangementTags(snapshots),
  ].filter((tag): tag is StudentProfileTag => tag !== null);
}
