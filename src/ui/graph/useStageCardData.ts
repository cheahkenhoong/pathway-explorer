import { nearestRealAncestor } from '../../graph/summary';
import { resultsConfirmedOn } from '../../graph/confirmedResults';
import { cardStepLocks, hasChosenUniversity, isResultsStepComplete, isUniCourseStepComplete } from '../../graph/cardSteps';
import type { PathwayActions } from '../../hooks/useGraphState';
import { useEligibility, useLeveledResults } from '../../hooks/useEligibility';
import { useMeritTier } from '../../hooks/useMeritTier';
import { usePtptnSettings } from '../../hooks/usePtptn';
import { computeEffectiveOffering, effectiveGraphNode } from '../../graph/effectiveProperties';
import { computeFeeBreakdown, rangeOf } from '../../engines/scholarships';
import type { FeeBreakdown } from '../../engines/scholarships';
import { instantWaiverMYRAt, instantWaiverStudentFor } from '../../graph/instantWaivers';
import { ptptnAnnualAmount, ptptnFundingTier, ptptnLoanRowFor, ptptnProgrammeYears, ptptnStudyLevelForNode } from '../../engines/ptptn';
import { universities } from '../../graph/pathwayData';
import { localPhaseOfferingFor } from '../../graph/syntheticTransfers';
import { resolveSelectedCourse } from '../../graph/courses';
import { fields } from '../../graph/pathwayData';
import { ukFields } from '../../graph/ukPathwayData';
import { auFields } from '../../graph/auPathwayData';
import type { GraphIndex } from '../../graph/traversal';
import type { Country, Edge } from '../../types/graph';
import type { Pathway } from '../../types/pathway';

/** Field id -> display name, per destination country — independent duplicate of
 * AddNextStepMenu.tsx's/DetailPanel.tsx's own FIELD_NAMES_BY_COUNTRY (see this codebase's
 * "independent literal copies over coupling" convention). Needed to re-derive a selected course's
 * display name (graph/courses.ts takes an already-resolved field display name). */
const FIELD_NAMES_BY_COUNTRY: Record<Country, Record<string, string>> = {
  MY: Object.fromEntries(fields.map((f) => [f.id, f.name])),
  UK: Object.fromEntries(ukFields.map((f) => [f.id, f.name])),
  AU: Object.fromEntries(auFields.map((f) => [f.id, f.name])),
};

/**
 * Everything one pathway card shows, worked out from the tree: its institution and course, its fixed offering or indicative
 * range, gross and net fees (merit, UK/AU scholarship, PTPTN) and whether its first two steps are done. Shared by the desktop
 * card (GraphCanvas's PathwayBranch) and the mobile stage card so the two can never disagree. null when the node is gone.
 */
export function useStageCardData(treeNodeId: string, pathway: Pathway, index: GraphIndex, actions: PathwayActions) {
  const eligibility = useEligibility(treeNodeId);
  const meritTier = useMeritTier(treeNodeId);
  const ptptnSettings = usePtptnSettings();
  const { resultsByLevel, aggregateResultsByLevel } = useLeveledResults();
  const treeNode = pathway.nodes[treeNodeId];
  const graphNode = treeNode ? index.graph.nodes[treeNode.graphNodeId] : undefined;
  if (!treeNode || !graphNode) return null;

  const edge = treeNode.edgeId ? index.graph.edges.find((e) => e.id === treeNode.edgeId) : undefined;
  const isRoot = treeNode.parentId === null;
  const hasChildren = treeNode.childrenIds.length > 0;
  const nextOptions = actions.nextStepsFor(treeNodeId);
  const institutions = actions.institutionsFor(treeNodeId);
  // The card's three buttons open in order (see graph/cardSteps.ts): 1. results, 2. university & course (needs results, unless a
  // university is already chosen), 3. fees (needs both). A step that does not exist for this card (no earlier qualification, or no
  // universities to choose) never blocks.
  const previousQualification = isRoot ? undefined : nearestRealAncestor(pathway, treeNodeId);
  const resultsStepComplete =
    !previousQualification ||
    (resultsConfirmedOn(pathway, treeNodeId) && isResultsStepComplete(resultsByLevel, aggregateResultsByLevel, previousQualification.graphNodeId));
  const uniStepComplete = isUniCourseStepComplete(treeNode, graphNode, institutions);
  const { uniLocked: uniStepLocked, feesLocked: feesStepLocked } = cardStepLocks({
    resultsComplete: resultsStepComplete,
    uniComplete: uniStepComplete,
    uniChosen: hasChosenUniversity(treeNode),
  });
  // A transfer card has no chosen university of its own; the one the student moves to is its university (its campus photo and logo).
  const transferTargetId = treeNode.transfer?.targetInstitutionId ?? null;
  const institutionName = treeNode.customInstitutionName
    ? treeNode.customInstitutionName
    : treeNode.selectedInstitutionId
      ? (index.graph.nodes[treeNode.selectedInstitutionId]?.name ?? null)
      : transferTargetId
        ? (index.graph.nodes[transferTargetId]?.name ?? null)
        : null;
  const exemptMonths = edge?.advancedStandingMonths ?? 0;
  const displayNode = effectiveGraphNode(graphNode, exemptMonths);

  // A transfer stage has no institution picked on its own card: its university is the transfer's target, and its priced offering
  // (with the target's own tuition scholarship) is carried on the edge leading into it (the same rule graph/costSummary.ts uses).
  const offeringEdge = treeNode.transfer
    ? edge
    : treeNode.selectedInstitutionId
      ? index.graph.edges.find((e) => e.from === graphNode.id && e.to === treeNode.selectedInstitutionId)
      : undefined;
  const selectedCourse =
    treeNode.selectedCourseId && treeNode.selectedInstitutionId && graphNode.field
      ? resolveSelectedCourse(treeNode.selectedCourseId, {
          graphNodeId: graphNode.id,
          fieldId: graphNode.field,
          fieldDisplayName: FIELD_NAMES_BY_COUNTRY[graphNode.countryDestination][graphNode.field] ?? graphNode.name,
          institutionGraphNodeId: treeNode.selectedInstitutionId,
          institutionName: institutionName ?? '',
          offeringCourseName: offeringEdge?.offeringCourseName ?? null,
        })
      : null;
  const finalDisplayNode = selectedCourse ? { ...displayNode, name: selectedCourse.name } : displayNode;
  // A transfer child (Southampton-style 2+2, official or student-built) splits this card's own
  // duration/cost between a local and an abroad phase — when one exists, this card shows the
  // prorated LOCAL share instead of the institution's full, un-split offering.
  const localPhaseOffering = localPhaseOfferingFor(treeNodeId, pathway, index);
  const fixedOffering = localPhaseOffering
    ? computeEffectiveOffering(localPhaseOffering.durationMonths, localPhaseOffering.costMYR, exemptMonths)
    : offeringEdge?.offeringDurationMonths !== undefined && offeringEdge?.offeringCostMYR !== undefined
      ? computeEffectiveOffering(offeringEdge.offeringDurationMonths, offeringEdge.offeringCostMYR, exemptMonths)
      : null;
  // Same fixed-vs-range fallback pattern as DetailPanel.tsx: a selected institution's own fixed
  // offering, else the (already credit-transfer-prorated) displayNode's indicative range.
  const grossFeeRange = fixedOffering
    ? { min: fixedOffering.costMYR, max: fixedOffering.costMYR }
    : displayNode.cost
      ? { min: displayNode.cost.minMYR, max: displayNode.cost.maxMYR }
      : null;
  // UK/AU's own fixed per-institution tuition-scholarship percentage (see DetailPanel.tsx's
  // identical computation) — meritTier is always null for these (MY-only engine), so this is a
  // separate, additive source of the same compact strikethrough gross->net display. Fixed once an
  // institution is picked; otherwise the range across every institution offering this node. null
  // when no offering of this node carries a scholarship figure at all (e.g. UK/AU PhD).
  const ukAuScholarshipPercent =
    graphNode.countryDestination !== 'MY'
      ? offeringEdge?.offeringScholarshipPct !== undefined
        ? { min: offeringEdge.offeringScholarshipPct, max: offeringEdge.offeringScholarshipPct }
        : rangeOf(index.graph.edges.filter((e) => e.from === graphNode.id).map((e) => e.offeringScholarshipPct))
      : null;
  // Excludes tier === 'below': some VALUE-profile universities carry a flat, non-grade-based
  // registration discount even below the merit floor (scholarships.json's waiver_by_tier.VALUE
  // "below": "10%") — DetailPanel spells that out with its own "not grade-based" caption, but this
  // compact card has no room for that caveat, so showing it here would misread as an earned merit
  // scholarship. Diploma→Degree progression (tier === null) is unrelated and still shown.
  const baseFeeBreakdown =
    treeNode.meritScholarshipIncluded !== false && meritTier?.tier !== 'below' && meritTier?.waiverPercent && grossFeeRange
      ? computeFeeBreakdown(grossFeeRange, meritTier.waiverPercent)
      : treeNode.meritScholarshipIncluded !== false && ukAuScholarshipPercent && grossFeeRange
        ? computeFeeBreakdown(grossFeeRange, ukAuScholarshipPercent)
        : null;

  // PTPTN loan estimate (see engines/ptptn.ts and DetailPanel.tsx's identical, fuller
  // computation) — a FLAT RM deduction, not a percentage of gross, so it's merged into whatever
  // net figure baseFeeBreakdown already produced (or into a fresh gross-only breakdown if none
  // applies) rather than going through computeFeeBreakdown's percent-based math.
  const ptptnStudyLevel = ptptnSettings.originCountry === 'MY' ? ptptnStudyLevelForNode(graphNode) : null;
  const ptptnTier = ptptnFundingTier(ptptnSettings);

  function ptptnAnnualForEdge(e: Edge): number | null {
    if (!ptptnStudyLevel || !ptptnTier) return null;
    const uni = universities.find((u) => `inst-${u.id}` === e.to);
    if (!uni) return null;
    const row = ptptnLoanRowFor(ptptnStudyLevel, uni);
    return row ? ptptnAnnualAmount(row, ptptnTier) : null;
  }

  const ptptnAnnualRange = ptptnStudyLevel
    ? offeringEdge
      ? (() => {
          const amt = ptptnAnnualForEdge(offeringEdge);
          return amt !== null ? { min: amt, max: amt } : null;
        })()
      : rangeOf(index.graph.edges.filter((e) => e.from === graphNode.id).map((e) => ptptnAnnualForEdge(e) ?? undefined))
    : null;
  const ptptnYearsRange = ptptnStudyLevel
    ? fixedOffering
      ? { min: ptptnProgrammeYears(fixedOffering.durationMonths), max: ptptnProgrammeYears(fixedOffering.durationMonths) }
      : displayNode.duration
        ? { min: ptptnProgrammeYears(displayNode.duration.minMonths), max: ptptnProgrammeYears(displayNode.duration.maxMonths) }
        : null
    : null;
  const ptptnTotalRange =
    ptptnAnnualRange && ptptnYearsRange
      ? { min: ptptnAnnualRange.min * ptptnYearsRange.min, max: ptptnAnnualRange.max * ptptnYearsRange.max }
      : null;

  // Instant waivers (graph/instantWaivers.ts): flat RM taken off once a university is chosen — before the PTPTN estimate, so the
  // card, the university list's row and Step 3 all agree.
  const instantStudent = instantWaiverStudentFor(pathway, ptptnSettings.originCountry);
  const instantWaiverMYR = instantWaiverMYRAt(graphNode, treeNode.selectedInstitutionId, instantStudent, treeNode.instantWaiverOptOuts);

  function withFlatDeduction(base: FeeBreakdown | null, amountMYR: number): FeeBreakdown | null {
    if (!grossFeeRange || amountMYR <= 0) return base;
    const start = base ?? {
      grossMYR: grossFeeRange,
      waiverPercent: { min: 0, max: 0 },
      deductionMYR: { min: 0, max: 0 },
      netMYR: grossFeeRange,
    };
    const netMin = Math.max(0, start.netMYR.min - amountMYR);
    const netMax = Math.max(0, start.netMYR.max - amountMYR);
    return {
      ...start,
      deductionMYR: { min: start.deductionMYR.min + (start.netMYR.min - netMin), max: start.deductionMYR.max + (start.netMYR.max - netMax) },
      netMYR: { min: netMin, max: netMax },
    };
  }

  const afterInstant = withFlatDeduction(baseFeeBreakdown, instantWaiverMYR);
  const feeBreakdown =
    treeNode.ptptnLoanIncluded !== false && ptptnTotalRange && grossFeeRange
      ? (() => {
          const base = afterInstant ?? {
            grossMYR: grossFeeRange,
            waiverPercent: { min: 0, max: 0 },
            deductionMYR: { min: 0, max: 0 },
            netMYR: grossFeeRange,
          };
          return {
            ...base,
            netMYR: {
              min: Math.max(0, base.netMYR.min - ptptnTotalRange.min),
              max: Math.max(0, base.netMYR.max - ptptnTotalRange.max),
            },
          };
        })()
      : afterInstant;

  // What the "3. See Fees & Scholarships" box is given. Normally the card's own tree node and university list; for a transfer, the
  // target university stands in as the chosen one (and the only one), so the box can price the stage and offer its scholarships.
  const transferTarget = treeNode.transfer ? index.graph.nodes[treeNode.transfer.targetInstitutionId] : undefined;
  const feesTreeNode = transferTarget && edge ? { ...treeNode, selectedInstitutionId: transferTarget.id } : treeNode;
  const feesInstitutions = transferTarget && edge ? [{ node: transferTarget, edge: { ...edge, to: transferTarget.id } }] : institutions;

  return {
    treeNode,
    graphNode,
    feesTreeNode,
    feesInstitutions,
    edge,
    isRoot,
    hasChildren,
    eligibility,
    meritTier,
    nextOptions,
    institutions,
    resultsStepComplete,
    uniStepComplete,
    uniStepLocked,
    feesStepLocked,
    institutionName,
    transferTargetId,
    exemptMonths,
    displayNode,
    offeringEdge,
    selectedCourse,
    finalDisplayNode,
    fixedOffering,
    grossFeeRange,
    ukAuScholarshipPercent,
    baseFeeBreakdown,
    feeBreakdown,
    instantStudent,
    instantWaiverMYR,
  };
}

export type StageCardData = NonNullable<ReturnType<typeof useStageCardData>>;
