import type { Country } from '../types/graph';
import type { Pathway, PathwayTreeNode } from '../types/pathway';
import type { LeveledAggregateResults, LeveledResults } from '../types/eligibility';
import type { PtptnSettings } from '../engines/ptptn';
import type { GraphIndex } from './traversal';
import { validNextSteps } from './traversal';
import { getAncestorChain } from './summary';
import { computeMeritTierForNode } from './meritTier';
import { computeEffectiveOffering, effectiveGraphNode } from './effectiveProperties';
import { computeFeeBreakdown } from '../engines/scholarships';
import { ptptnAnnualAmount, ptptnFundingTier, ptptnLoanRowFor, ptptnProgrammeYears, ptptnStudyLevelForNode } from '../engines/ptptn';
import { universities, fields } from './pathwayData';
import { ukFields } from './ukPathwayData';
import { auFields } from './auPathwayData';
import { localPhaseOfferingFor } from './syntheticTransfers';
import { resolveSelectedCourse } from './courses';
import { specialScholarshipsForNode } from './specialScholarships';
import { instantWaiverMYRAt, instantWaiverRulesFor, instantWaiverStudentFor } from './instantWaivers';
import { fakeProgrammeDetails } from './programmeInfoContent';
import { formatExactDuration } from '../utils/format';

/** Field id -> display name per destination country — independent literal copy of GraphCanvas.tsx's own
 * (this codebase's "independent literal copies over coupling" convention). */
const FIELD_NAMES_BY_COUNTRY: Record<Country, Record<string, string>> = {
  MY: Object.fromEntries(fields.map((f) => [f.id, f.name])),
  UK: Object.fromEntries(ukFields.map((f) => [f.id, f.name])),
  AU: Object.fromEntries(auFields.map((f) => [f.id, f.name])),
};

/** Why a stage's figures cannot be worked out yet, shown as an italic note under the stage. */
export type CostSummaryNote =
  | 'choose-university'
  | 'no-fee-data'
  | 'merit-needs-results'
  | 'ptptn-needs-status'
  | 'ptptn-not-available'
  | 'ptptn-not-counted';

/** One year of a stage's estimated cost — see {@link splitAcrossYears}. */
export interface CostSummaryYear {
  /** 1-based year within the stage. */
  year: number;
  /** How many months of the stage fall in this year (12, except possibly the last). */
  months: number;
  netFeesMYR: number;
  netAfterPtptnMYR: number;
}

export interface CostSummaryStage {
  treeNodeId: string;
  /** 1-based position in the pathway, counting only the stages that cost something. */
  position: number;
  university: string | null;
  /** Where this stage is studied. */
  country: Country;
  course: string;
  durationLabel: string | null;
  /** The stage's typical fee range when no fixed fee is known for the chosen university (shown in the note); otherwise null. */
  typicalRangeMYR: { min: number; max: number } | null;
  /** False until a university with a known fee is chosen — every amount below is then 0 and excluded. */
  priced: boolean;
  /** Year-by-year estimate of the net fees, one entry per year of the programme; empty until the stage is priced. */
  years: CostSummaryYear[];
  grossTuitionMYR: number;
  ancillaryMYR: number;
  /** Gross tuition plus ancillary fees. */
  totalFeesMYR: number;
  meritMYR: number;
  /** Instant waivers that apply automatically at the chosen university (graph/instantWaivers.ts). */
  instantWaiversMYR: number;
  feeWaiversMYR: number;
  otherScholarshipsMYR: number;
  totalScholarshipsMYR: number;
  /** Total fees less scholarships. */
  netFeesMYR: number;
  /** The PTPTN loan actually counted against the net fee (0 when not applicable, unticked or capped out). */
  ptptnMYR: number;
  netAfterPtptnMYR: number;
  /** Whether the stage shows a PTPTN line at all. */
  hasPtptn: boolean;
  /** The include box of each deduction on the card (ticked unless the student switched it off). */
  meritIncluded: boolean;
  feeWaiversIncluded: boolean;
  otherScholarshipsIncluded: boolean;
  ptptnIncluded: boolean;
  /** Whether the stage shows merit / waiver / other lines at all. */
  hasMerit: boolean;
  /** True when the chosen university has any instant waiver at all (even if none applies to this student). */
  hasInstantWaivers: boolean;
  hasFeeWaivers: boolean;
  hasOtherScholarships: boolean;
  notes: CostSummaryNote[];
}

export interface CostSummaryTotals {
  grossTuitionMYR: number;
  ancillaryMYR: number;
  totalFeesMYR: number;
  scholarshipsMYR: number;
  netFeesMYR: number;
  ptptnMYR: number;
  netAfterPtptnMYR: number;
}

export interface CostSummary {
  stages: CostSummaryStage[];
  totals: CostSummaryTotals;
  /** Stages still waiting for a university to be chosen. */
  unpricedCount: number;
}

/** The cost of every programme stage from the starting card down to `leafTreeNodeId`, worked out the same way the
 * card's own "3. See Fees & Scholarships" box does it (gross fee after credit transfer, merit / UK-AU scholarship,
 * ticked fee waivers and other scholarships, PTPTN), plus a placeholder ancillary fee. Every include-toggle and
 * confirmed-results rule is respected, so the numbers move as the student edits the pathway. */
export function computeCostSummary(
  pathway: Pathway,
  index: GraphIndex,
  leafTreeNodeId: string,
  resultsByLevel: LeveledResults,
  aggregateResultsByLevel: LeveledAggregateResults,
  ptptnSettings: PtptnSettings,
): CostSummary {
  const chain = getAncestorChain(pathway, leafTreeNodeId).filter((n) => n.parentId !== null);
  const stages: CostSummaryStage[] = [];
  for (const treeNode of chain) {
    const stage = stageFor(treeNode, stages.length + 1, pathway, index, resultsByLevel, aggregateResultsByLevel, ptptnSettings);
    if (stage) stages.push(stage);
  }
  const sum = (pick: (s: CostSummaryStage) => number) => stages.reduce((total, s) => total + pick(s), 0);
  return {
    stages,
    totals: {
      grossTuitionMYR: sum((s) => s.grossTuitionMYR),
      ancillaryMYR: sum((s) => s.ancillaryMYR),
      totalFeesMYR: sum((s) => s.totalFeesMYR),
      scholarshipsMYR: sum((s) => s.totalScholarshipsMYR),
      netFeesMYR: sum((s) => s.netFeesMYR),
      ptptnMYR: sum((s) => s.ptptnMYR),
      netAfterPtptnMYR: sum((s) => s.netAfterPtptnMYR),
    },
    unpricedCount: stages.filter((s) => !s.priced).length,
  };
}

function stageFor(
  treeNode: PathwayTreeNode,
  position: number,
  pathway: Pathway,
  index: GraphIndex,
  resultsByLevel: LeveledResults,
  aggregateResultsByLevel: LeveledAggregateResults,
  ptptnSettings: PtptnSettings,
): CostSummaryStage | null {
  const graphNode = index.graph.nodes[treeNode.graphNodeId];
  if (!graphNode) return null;

  const hasInstitutionChoice = validNextSteps(index, graphNode.id).some((s) => s.node.type === 'institution');
  const edge = treeNode.edgeId ? index.graph.edges.find((e) => e.id === treeNode.edgeId) : undefined;
  const exemptMonths = edge?.advancedStandingMonths ?? 0;
  const displayNode = effectiveGraphNode(graphNode, exemptMonths);
  // A transfer stage (e.g. the UK remainder of a 2+2) has no institution picked on its own card: its university is
  // the transfer's target, and its priced offering is carried on the edge leading into it.
  const institutionId = treeNode.selectedInstitutionId ?? treeNode.transfer?.targetInstitutionId ?? null;
  const offeringEdge = treeNode.transfer
    ? edge
    : treeNode.selectedInstitutionId
      ? index.graph.edges.find((e) => e.from === graphNode.id && e.to === treeNode.selectedInstitutionId)
      : undefined;

  const localPhase = localPhaseOfferingFor(treeNode.id, pathway, index);
  const fixedOffering = localPhase
    ? computeEffectiveOffering(localPhase.durationMonths, localPhase.costMYR, exemptMonths)
    : offeringEdge?.offeringDurationMonths !== undefined && offeringEdge?.offeringCostMYR !== undefined
      ? computeEffectiveOffering(offeringEdge.offeringDurationMonths, offeringEdge.offeringCostMYR, exemptMonths)
      : null;

  // A stage with nothing to pay and nothing to choose (no institutions, no fee data) is not a costed programme.
  if (!hasInstitutionChoice && !fixedOffering && !displayNode.cost) return null;

  const universityName = treeNode.customInstitutionName
    ? treeNode.customInstitutionName
    : institutionId
      ? (index.graph.nodes[institutionId]?.name ?? null)
      : null;
  const selectedCourse =
    treeNode.selectedCourseId && treeNode.selectedInstitutionId && graphNode.field
      ? resolveSelectedCourse(treeNode.selectedCourseId, {
          graphNodeId: graphNode.id,
          fieldId: graphNode.field,
          fieldDisplayName: FIELD_NAMES_BY_COUNTRY[graphNode.countryDestination][graphNode.field] ?? graphNode.name,
          institutionGraphNodeId: treeNode.selectedInstitutionId,
          institutionName: universityName ?? '',
          offeringCourseName: offeringEdge?.offeringCourseName ?? null,
        })
      : null;
  const course = selectedCourse ? selectedCourse.name : displayNode.name;

  const notes: CostSummaryNote[] = [];
  const base = {
    treeNodeId: treeNode.id,
    position,
    university: universityName,
    country: graphNode.countryDestination,
    course,
    durationLabel: fixedOffering ? formatExactDuration(fixedOffering.durationMonths) : null,
    typicalRangeMYR: null as { min: number; max: number } | null,
  };
  const empty = {
    years: [] as CostSummaryYear[],
    grossTuitionMYR: 0,
    ancillaryMYR: 0,
    totalFeesMYR: 0,
    meritMYR: 0,
    instantWaiversMYR: 0,
    feeWaiversMYR: 0,
    otherScholarshipsMYR: 0,
    totalScholarshipsMYR: 0,
    netFeesMYR: 0,
    ptptnMYR: 0,
    netAfterPtptnMYR: 0,
    hasPtptn: false,
    meritIncluded: true,
    feeWaiversIncluded: true,
    otherScholarshipsIncluded: true,
    ptptnIncluded: true,
    hasMerit: false,
    hasInstantWaivers: false,
    hasFeeWaivers: false,
    hasOtherScholarships: false,
  };
  if (!fixedOffering) {
    // A university IS chosen but the data holds no fixed fee for it (e.g. "no separate Foundation" at Monash): say so, with the
    // stage's typical range when there is one, rather than telling the student to choose a university they already chose.
    if (universityName) {
      const cost = displayNode.cost;
      return { ...base, ...empty, typicalRangeMYR: cost ? { min: cost.minMYR, max: cost.maxMYR } : null, priced: false, notes: ['no-fee-data'] };
    }
    return { ...base, ...empty, priced: false, notes: ['choose-university'] };
  }

  const grossTuition = fixedOffering.costMYR;

  // Placeholder ancillary fee, seeded exactly as the Programme Info popup seeds it so both show the same figure.
  const detailsSeed = treeNode.selectedCourseId ?? `${graphNode.id}:${institutionId ?? treeNode.customInstitutionName ?? 'unknown'}`;
  const ancillary = fakeProgrammeDetails(detailsSeed, '', [], grossTuition).ancillaryFeeMYR;
  const totalFees = grossTuition + ancillary;

  // Merit scholarship (Malaysia, grade-tiered) or the flat UK/AU tuition scholarship; both sit behind the same include box.
  const meritTier = computeMeritTierForNode(pathway, index, treeNode.id, resultsByLevel, aggregateResultsByLevel);
  const gross = { min: grossTuition, max: grossTuition };
  const meritFromTier = meritTier && !meritTier.excluded && meritTier.waiverPercent ? computeFeeBreakdown(gross, meritTier.waiverPercent) : null;
  const ukAuPercent =
    graphNode.countryDestination !== 'MY' && offeringEdge?.offeringScholarshipPct !== undefined
      ? { min: offeringEdge.offeringScholarshipPct, max: offeringEdge.offeringScholarshipPct }
      : null;
  const meritBreakdown = meritFromTier ?? (ukAuPercent ? computeFeeBreakdown(gross, ukAuPercent) : null);
  const hasMerit = meritTier !== null || ukAuPercent !== null;
  const meritIncluded = treeNode.meritScholarshipIncluded !== false;
  const merit = meritBreakdown && meritIncluded ? Math.round(meritBreakdown.deductionMYR.min) : 0;
  if (meritTier?.resultsPending && meritIncluded) notes.push('merit-needs-results');

  // Instant waivers: automatic, already part of the net fee in the university list, so counted here whenever one applies.
  const instantWaivers = Math.round(
    instantWaiverMYRAt(graphNode, institutionId, instantWaiverStudentFor(pathway, ptptnSettings.originCountry), treeNode.instantWaiverOptOuts),
  );
  const hasInstantWaivers = institutionId !== null && instantWaiverRulesFor(institutionId).length > 0;

  // Conditional waivers and other scholarships: what is ticked inside each popup, counted only while its include box is ticked.
  const selections = treeNode.specialScholarshipSelections ?? {};
  const special = specialScholarshipsForNode(graphNode);
  const ticked = (isWaiver: boolean) =>
    special
      .filter((s) => (s.category === 'waiver') === isWaiver)
      .reduce((total, s) => total + (selections[s.id]?.selected ? selections[s.id].amountMYR : 0), 0);
  const hasFeeWaivers = special.some((s) => s.category === 'waiver');
  const hasOtherScholarships = special.some((s) => s.category !== 'waiver');
  const feeWaivers = treeNode.feeWaiversIncluded !== false ? ticked(true) : 0;
  const otherScholarships = treeNode.otherScholarshipsIncluded !== false ? ticked(false) : 0;

  // Scholarships can never take the fee below zero; the larger lines give way last-in-first-out.
  const totalScholarships = Math.min(totalFees, merit + instantWaivers + feeWaivers + otherScholarships);
  const netFees = totalFees - totalScholarships;

  // PTPTN: a flat amount per year, for Malaysians only, counted while its include box is ticked.
  let ptptn = 0;
  let hasPtptn = false;
  const studyLevel = ptptnSettings.originCountry === 'MY' ? ptptnStudyLevelForNode(graphNode) : null;
  if (studyLevel) {
    hasPtptn = true;
    const tier = ptptnFundingTier(ptptnSettings);
    const uni = treeNode.selectedInstitutionId ? universities.find((u) => `inst-${u.id}` === treeNode.selectedInstitutionId) : undefined;
    const row = uni ? ptptnLoanRowFor(studyLevel, uni) : null;
    if (ptptnSettings.incomeCategory === null) notes.push('ptptn-needs-status');
    else if (!tier || !row) notes.push('ptptn-not-available');
    else if (treeNode.ptptnLoanIncluded === false) notes.push('ptptn-not-counted');
    else {
      const loan = ptptnAnnualAmount(row, tier) * ptptnProgrammeYears(fixedOffering.durationMonths);
      ptptn = Math.min(loan, netFees);
    }
  }

  return {
    ...base,
    priced: true,
    years: splitAcrossYears(fixedOffering.durationMonths, netFees, netFees - ptptn),
    grossTuitionMYR: grossTuition,
    ancillaryMYR: ancillary,
    totalFeesMYR: totalFees,
    meritMYR: merit,
    instantWaiversMYR: instantWaivers,
    feeWaiversMYR: feeWaivers,
    otherScholarshipsMYR: otherScholarships,
    totalScholarshipsMYR: totalScholarships,
    netFeesMYR: netFees,
    ptptnMYR: ptptn,
    netAfterPtptnMYR: netFees - ptptn,
    hasPtptn,
    meritIncluded,
    feeWaiversIncluded: treeNode.feeWaiversIncluded !== false,
    otherScholarshipsIncluded: treeNode.otherScholarshipsIncluded !== false,
    ptptnIncluded: treeNode.ptptnLoanIncluded !== false,
    hasMerit,
    hasInstantWaivers,
    hasFeeWaivers,
    hasOtherScholarships,
    notes,
  };
}

/** Spreads a stage's net fees evenly, by months, over the years of the programme. The dataset holds one total fee per
 * programme, not a fee per year, so this is an estimate: a real first-year fee, yearly fee rise or a first-year-only
 * scholarship would shift the figures between years. Whole-ringgit amounts; the last year takes the rounding remainder so
 * the years always add back to the stage total. */
export function splitAcrossYears(durationMonths: number, netFeesMYR: number, netAfterPtptnMYR: number): CostSummaryYear[] {
  if (!(durationMonths > 0)) return [];
  const yearCount = Math.ceil(durationMonths / 12);
  const years: CostSummaryYear[] = [];
  let netUsed = 0;
  let afterUsed = 0;
  for (let i = 0; i < yearCount; i++) {
    const months = Math.min(12, durationMonths - i * 12);
    const last = i === yearCount - 1;
    const net = last ? netFeesMYR - netUsed : Math.round((netFeesMYR * months) / durationMonths);
    const after = last ? netAfterPtptnMYR - afterUsed : Math.round((netAfterPtptnMYR * months) / durationMonths);
    netUsed += net;
    afterUsed += after;
    years.push({ year: i + 1, months, netFeesMYR: net, netAfterPtptnMYR: after });
  }
  return years;
}
