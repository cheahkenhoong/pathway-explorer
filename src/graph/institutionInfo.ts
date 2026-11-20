/**
 * Resolves a StepOption (institution GraphNode + its offering Edge) into the flat
 * `InstitutionListItem` shape engines/institutionFilters.ts sorts/filters — the one place that
 * looks up the real per-institution record (location, rankings, Go8/Russell Group/Research
 * University, simulated subject rank) by country, mirroring the existing `universities.find(u =>
 * \`inst-${u.id}\` === ...)` / `ukUniversities.find(u => u.name === ...)` patterns already used
 * elsewhere in DetailPanel.tsx (e.g. currentUkAuGroup).
 */
import type { InstitutionListItem } from '../engines/institutionFilters';
import type { StepOption } from './traversal';
import { computeEffectiveOffering } from './effectiveProperties';
import { universities, demoSubjectRankings } from './pathwayData';
import { ukUniversities } from './ukPathwayData';
import { auUniversities } from './auPathwayData';

function resolveCostMYR(option: StepOption, creditTransferMonths: number): number | null {
  const { edge } = option;
  if (edge.offeringDurationMonths === undefined || edge.offeringCostMYR === undefined) return null;
  return computeEffectiveOffering(edge.offeringDurationMonths, edge.offeringCostMYR, creditTransferMonths).costMYR;
}

export function resolveInstitutionInfo(
  option: StepOption,
  country: 'MY' | 'UK' | 'AU',
  fieldId: string | undefined,
  creditTransferMonths: number,
): InstitutionListItem {
  const { node } = option;
  const costMYR = resolveCostMYR(option, creditTransferMonths);
  const base = { key: node.id, name: node.name, costMYR };

  if (country === 'UK') {
    const uni = ukUniversities.find((u) => u.name === node.name);
    return {
      ...base,
      campuses: uni?.campuses ?? [],
      qsRank: uni?.rankings?.qsWorld2026 ?? null,
      qsRankDisplay: uni?.rankings?.qsWorld2026Display ?? null,
      guardianRank: uni?.rankings?.guardian2026 ?? null,
      subjectRank: uni && fieldId ? (demoSubjectRankings.UK[uni.name]?.[fieldId] ?? null) : null,
      isPublic: false,
      isPrivate: false,
      isGo8: false,
      isRussellGroup: uni?.russell_group ?? false,
      isResearchUniversity: false,
    };
  }

  if (country === 'AU') {
    const uni = auUniversities.find((u) => u.name === node.name);
    return {
      ...base,
      campuses: uni?.campuses ?? [],
      qsRank: uni?.rankings?.qsWorld2026 ?? null,
      qsRankDisplay: uni?.rankings?.qsWorld2026Display ?? null,
      guardianRank: null,
      subjectRank: uni && fieldId ? (demoSubjectRankings.AU[uni.name]?.[fieldId] ?? null) : null,
      isPublic: false,
      isPrivate: false,
      isGo8: uni?.go8 ?? false,
      isRussellGroup: false,
      isResearchUniversity: false,
    };
  }

  // MY
  const uni = universities.find((u) => `inst-${u.id}` === node.id);
  return {
    ...base,
    campuses: uni?.campuses ?? [],
    qsRank: uni?.rankings?.qsWorld2026 ?? null,
    qsRankDisplay: uni?.rankings?.qsWorld2026Display ?? null,
    guardianRank: null,
    subjectRank: uni && fieldId ? (demoSubjectRankings.MY[uni.id]?.[fieldId] ?? null) : null,
    isPublic: uni?.scholarship_profile === 'PUBLIC',
    isPrivate: uni !== undefined && uni.scholarship_profile !== 'PUBLIC',
    isGo8: false,
    isRussellGroup: false,
    isResearchUniversity: uni?.researchUniversity ?? false,
  };
}
