import type { Pathway } from '../types/pathway';
import type { LeveledAggregateResults, LeveledResults } from '../types/eligibility';
import type { ScholarshipOpportunity } from '../types/scholarship';
import type { GraphIndex } from './traversal';
import { validNextSteps } from './traversal';
import { scholarshipOpportunities } from '../data/scholarships';
import { getAncestorChain, nearestRealAncestor } from './summary';
import { computeMeritTierForNode } from './meritTier';
import { computeFeeBreakdown, rangeOf } from '../engines/scholarships';
import { computeEffectiveOffering, effectiveGraphNode } from './effectiveProperties';
import { instantWaiverMYRAt, instantWaiverStudentFor } from './instantWaivers';
import type { PtptnOriginCountry } from '../engines/ptptn';
import { loadFromStorage } from '../persistence/localStorageAdapter';

/** Scholarships the student actually qualifies for at one tree-node instance, based on the
 * results of whichever level precedes it in their pathway. */
export function scholarshipsForTreeNode(
  pathway: Pathway,
  treeNodeId: string,
  resultsByLevel: LeveledResults,
): ScholarshipOpportunity[] {
  const treeNode = pathway.nodes[treeNodeId];
  if (!treeNode) return [];
  const parent = nearestRealAncestor(pathway, treeNodeId);
  const precedingResults = parent ? (resultsByLevel[parent.graphNodeId] ?? []) : [];
  return scholarshipOpportunities.filter(
    (s) => s.nodeId === treeNode.graphNodeId && s.evaluate(precedingResults),
  );
}

/** Total qualifying scholarships across the whole root-to-node chain — feeds the summary bar. */
export function chainQualifyingScholarshipCount(
  pathway: Pathway,
  treeNodeId: string,
  resultsByLevel: LeveledResults,
): number {
  const chain = getAncestorChain(pathway, treeNodeId);
  return chain.reduce(
    (count, treeNode) => count + scholarshipsForTreeNode(pathway, treeNode.id, resultsByLevel).length,
    0,
  );
}

/** Real Merit Scholarship deduction for one tree node — the same fixed-vs-range rule as
 * DetailPanel.tsx's own feeBreakdown: a range before an institution is picked, a single fixed
 * figure once one is. Returns null when this node has no applicable merit tier, is excluded, or
 * `meritScholarshipIncluded` has been unticked (see types/pathway.ts). Deliberately mirrors
 * DetailPanel.tsx's own grossFeeRange computation (selectedOffering-vs-node.cost) rather than
 * GraphCanvas.tsx's transfer-aware one, so a node's contribution to this chain total always
 * matches what its own detail panel would show for it. */
function meritDeductionForNode(
  pathway: Pathway,
  index: GraphIndex,
  treeNodeId: string,
  resultsByLevel: LeveledResults,
  aggregateResultsByLevel: LeveledAggregateResults,
): { min: number; max: number } | null {
  const treeNode = pathway.nodes[treeNodeId];
  if (!treeNode || treeNode.meritScholarshipIncluded === false) return null;
  const meritTier = computeMeritTierForNode(pathway, index, treeNodeId, resultsByLevel, aggregateResultsByLevel);
  if (!meritTier || meritTier.excluded || !meritTier.waiverPercent) return null;

  const graphNode = index.graph.nodes[treeNode.graphNodeId];
  if (!graphNode) return null;
  const incomingEdge = treeNode.edgeId ? index.graph.edges.find((e) => e.id === treeNode.edgeId) : undefined;
  const exemptMonths = incomingEdge?.advancedStandingMonths ?? 0;
  const displayNode = effectiveGraphNode(graphNode, exemptMonths);

  const offeringEdge = treeNode.selectedInstitutionId
    ? index.graph.edges.find((e) => e.from === treeNode.graphNodeId && e.to === treeNode.selectedInstitutionId)
    : undefined;
  const grossFeeRange =
    offeringEdge?.offeringDurationMonths !== undefined && offeringEdge?.offeringCostMYR !== undefined
      ? (() => {
          const { costMYR } = computeEffectiveOffering(offeringEdge.offeringDurationMonths!, offeringEdge.offeringCostMYR!, exemptMonths);
          return { min: costMYR, max: costMYR };
        })()
      : displayNode.cost
        ? { min: displayNode.cost.minMYR, max: displayNode.cost.maxMYR }
        : null;
  if (!grossFeeRange) return null;

  return computeFeeBreakdown(grossFeeRange, meritTier.waiverPercent).deductionMYR;
}

/** UK/AU tuition-scholarship deduction for one tree node — mirrors DetailPanel.tsx's own
 * ukAuFeeBreakdown computation exactly (a flat per-institution-group percentage, not the
 * grade-tiered merit ladder meritDeductionForNode covers, since computeMeritTierForNode always
 * returns null for UK/AU node ids). Returns null for MY-destination nodes,
 * `meritScholarshipIncluded === false` (the same include/exclude toggle covers both merit AND
 * tuition scholarship — see DetailPanel.tsx), or when no offering on this node carries a
 * scholarship percentage at all. Without this, chainScholarshipValueMYR silently dropped every
 * UK/AU node's scholarship from the summary bar total. */
function ukAuDeductionForNode(
  pathway: Pathway,
  index: GraphIndex,
  treeNodeId: string,
): { min: number; max: number } | null {
  const treeNode = pathway.nodes[treeNodeId];
  if (!treeNode || treeNode.meritScholarshipIncluded === false) return null;
  const graphNode = index.graph.nodes[treeNode.graphNodeId];
  if (!graphNode || (graphNode.countryDestination !== 'UK' && graphNode.countryDestination !== 'AU')) return null;

  const incomingEdge = treeNode.edgeId ? index.graph.edges.find((e) => e.id === treeNode.edgeId) : undefined;
  const exemptMonths = incomingEdge?.advancedStandingMonths ?? 0;
  const displayNode = effectiveGraphNode(graphNode, exemptMonths);

  const offeringEdge = treeNode.selectedInstitutionId
    ? index.graph.edges.find((e) => e.from === treeNode.graphNodeId && e.to === treeNode.selectedInstitutionId)
    : undefined;
  const grossFeeRange =
    offeringEdge?.offeringDurationMonths !== undefined && offeringEdge?.offeringCostMYR !== undefined
      ? (() => {
          const { costMYR } = computeEffectiveOffering(offeringEdge.offeringDurationMonths!, offeringEdge.offeringCostMYR!, exemptMonths);
          return { min: costMYR, max: costMYR };
        })()
      : displayNode.cost
        ? { min: displayNode.cost.minMYR, max: displayNode.cost.maxMYR }
        : null;
  if (!grossFeeRange) return null;

  const institutionOptions = validNextSteps(index, treeNode.graphNodeId).filter((s) => s.node.type === 'institution');
  const scholarshipPercent =
    offeringEdge?.offeringScholarshipPct !== undefined
      ? { min: offeringEdge.offeringScholarshipPct, max: offeringEdge.offeringScholarshipPct }
      : rangeOf(institutionOptions.map((s) => s.edge.offeringScholarshipPct));
  if (!scholarshipPercent) return null;

  return computeFeeBreakdown(grossFeeRange, scholarshipPercent).deductionMYR;
}

/** Real Merit Scholarships (per meritDeductionForNode), UK/AU Tuition Scholarships (per
 * ukAuDeductionForNode — a node is never both, since MY vs UK/AU destination is mutually
 * exclusive per node), plus any simulated Other Scholarships ticked at any stage (see
 * specialScholarshipSelections in types/pathway.ts), summed across the whole root-to-node chain —
 * feeds the summary bar's "Scholarships you qualify for" total. A range while any contributing
 * node still has an indicative (no-institution) gross fee or waiver range; collapses toward a
 * single fixed figure as each stage's institution gets picked, same as any individual node's own
 * fee breakdown does. */
export function chainScholarshipValueMYR(
  pathway: Pathway,
  index: GraphIndex,
  treeNodeId: string,
  resultsByLevel: LeveledResults,
  aggregateResultsByLevel: LeveledAggregateResults,
  // Defaults to the student's saved "country I'm from" (the same stored answer usePtptnSettings reads) so the many callers that
  // only hold a pathway still count country-based instant waivers.
  originCountry: PtptnOriginCountry | null = loadFromStorage<PtptnOriginCountry | null>('originCountry', null),
): { min: number; max: number } {
  const chain = getAncestorChain(pathway, treeNodeId);
  const student = instantWaiverStudentFor(pathway, originCountry);
  let min = 0;
  let max = 0;
  for (const treeNode of chain) {
    const graphNode = index.graph.nodes[treeNode.graphNodeId];
    const instant = graphNode ? instantWaiverMYRAt(graphNode, treeNode.selectedInstitutionId, student, treeNode.instantWaiverOptOuts) : 0;
    min += instant;
    max += instant;
    const meritDeduction = meritDeductionForNode(pathway, index, treeNode.id, resultsByLevel, aggregateResultsByLevel);
    if (meritDeduction) {
      min += meritDeduction.min;
      max += meritDeduction.max;
    }
    const ukAuDeduction = ukAuDeductionForNode(pathway, index, treeNode.id);
    if (ukAuDeduction) {
      min += ukAuDeduction.min;
      max += ukAuDeduction.max;
    }
    for (const selection of Object.values(treeNode.specialScholarshipSelections ?? {})) {
      if (selection.selected) {
        min += selection.amountMYR;
        max += selection.amountMYR;
      }
    }
  }
  return { min, max };
}
