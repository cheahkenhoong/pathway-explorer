import { localPhaseOfferingFor } from './syntheticTransfers';
import type { GraphIndex } from './traversal';
import type { Pathway, PathwayTreeNode } from '../types/pathway';
import { computeEffectiveOffering, computeEffectiveProperties } from './effectiveProperties';
import { activePathwayChildId, pathwayTopIds } from './pathwayBranches';

export interface ChainSummary {
  totalDurationMonths: { minMonths: number; maxMonths: number };
  totalCost: { minMYR: number; maxMYR: number };
  eligibleOptions: number;
  scholarships: number;
  /** Real Merit Scholarships plus any ticked Other Scholarships, summed across the whole chain —
   * see graph/scholarships.ts's chainScholarshipValueMYR. A range until every contributing
   * stage's institution is picked, then collapses toward a single fixed figure. */
  scholarshipValueMYR: { min: number; max: number };
  stages: number;
  country: 'Malaysia' | 'United Kingdom' | 'Australia';
  /** Display name of the chain's last node — what "up to here" refers to. */
  upToNodeName: string;
}

/** The root-to-node ancestor chain for `treeNodeId`, root first. */
export function getAncestorChain(pathway: Pathway, treeNodeId: string): PathwayTreeNode[] {
  const chain: PathwayTreeNode[] = [];
  let current: PathwayTreeNode | undefined = pathway.nodes[treeNodeId];
  while (current) {
    chain.unshift(current);
    current = current.parentId ? pathway.nodes[current.parentId] : undefined;
  }
  return chain;
}

/**
 * Every non-root node ACROSS THE WHOLE TREE (every branch, not just one root-to-leaf chain) that
 * offers a university/course choice — the canvas-wide "Ready To Apply" list (see App.tsx's
 * floating Ask a Counsellor button), as opposed to GraphCanvas.tsx's own per-card version which
 * only walks one leaf's ancestor chain. `offersChoice` is `(nodeId) =>
 * actions.institutionsFor(nodeId).length > 0` — kept as a callback rather than importing the
 * graph index here, so this stays a plain Pathway-only function like getAncestorChain above.
 * Depth-first from the root so branches come out in roughly the same left-to-right order they
 * appear on the canvas.
 */
export function collectApplicableStages(pathway: Pathway, offersChoice: (nodeId: string) => boolean): PathwayTreeNode[] {
  const result: PathwayTreeNode[] = [];
  function walk(nodeId: string) {
    const node = pathway.nodes[nodeId];
    if (!node) return;
    if (node.parentId !== null && offersChoice(node.id)) result.push(node);
    // Under the starting card the pathways go in list order (the student's own first, then a counsellor's).
    for (const childId of node.parentId === null ? pathwayTopIds(pathway) : node.childrenIds) walk(childId);
  }
  walk(pathway.rootId);
  return result;
}

/**
 * The nearest ancestor of `treeNodeId` (excluding itself) that ISN'T a synthesized mid-programme
 * transfer node (see types/pathway.ts's TransferSpec) — i.e. the last REAL graph-node context.
 * A transfer node's own results are never entered anywhere (nothing renders a results editor for
 * one), so a plain one-hop `pathway.nodes[treeNode.parentId]` lookup would read empty results for
 * whatever comes right after a transfer, even when the student's actual prior results (on the
 * real node the transfer followed) are known. Every "what did the student score at the preceding
 * level" lookup should walk through this helper instead of indexing `parentId` directly —
 * eligibility (useEligibility.ts), merit tier (useMeritTier.ts), and scholarships
 * (graph/scholarships.ts) all do.
 */
export function nearestRealAncestor(pathway: Pathway, treeNodeId: string): PathwayTreeNode | undefined {
  const chain = getAncestorChain(pathway, treeNodeId);
  for (let i = chain.length - 2; i >= 0; i--) {
    if (!chain[i].transfer) return chain[i];
  }
  return undefined;
}

/** Node count of the deepest leaf reachable from `treeNodeId`, itself included. */
function subtreeDepth(pathway: Pathway, treeNodeId: string): number {
  const node = pathway.nodes[treeNodeId];
  if (!node || node.childrenIds.length === 0) return 1;
  return 1 + Math.max(...node.childrenIds.map((id) => subtreeDepth(pathway, id)));
}

/**
 * The id of the deepest node reachable by descending from `treeNodeId` — used to distinguish a
 * "full pathway" total from the "up to the selected node" one, since a plan is only fully costed
 * once every stage down to its last node is accounted for, not just the ones already chosen. A
 * node can fork into several branches (student clicked "Add alternative"); when it does, the
 * deepest branch wins and ties break toward the first child — a stable default, not a claim that
 * branch is the "right" one (comparing branches side by side is a separate, bigger feature).
 * Returns `treeNodeId` itself when it has no children.
 */
export function deepestDescendantId(pathway: Pathway, treeNodeId: string): string {
  let current = pathway.nodes[treeNodeId];
  if (!current) return treeNodeId;
  while (current.childrenIds.length > 0) {
    // The root's children are separate pathways: follow the one on show.
    if (current.parentId === null) {
      const active = activePathwayChildId(pathway);
      // Starting a new pathway: nothing below the root is on show yet.
      if (!active) return current.id;
      current = pathway.nodes[active];
      continue;
    }
    let bestChildId = current.childrenIds[0];
    let bestDepth = subtreeDepth(pathway, bestChildId);
    for (const childId of current.childrenIds.slice(1)) {
      const depth = subtreeDepth(pathway, childId);
      if (depth > bestDepth) {
        bestChildId = childId;
        bestDepth = depth;
      }
    }
    current = pathway.nodes[bestChildId];
  }
  return current.id;
}

/** One card's own duration and cost, as the chain summary adds them up: its chosen university's fixed offering (adjusted for advanced
 * standing) once one is picked, otherwise the card's indicative range. A missing duration or cost counts as zero. */
export function stageFigures(
  index: GraphIndex,
  treeNode: PathwayTreeNode,
  /** Pass the tree so a degree that is left part-way (a transfer below it) counts only the years spent there. */
  pathway?: Pathway,
): { minMonths: number; maxMonths: number; minCost: number; maxCost: number } {
  const node = index.graph.nodes[treeNode.graphNodeId];
  const figures = { minMonths: 0, maxMonths: 0, minCost: 0, maxCost: 0 };
  if (!node) return figures;
  const localPhase = pathway ? localPhaseOfferingFor(treeNode.id, pathway, index) : null;
  if (localPhase) return { minMonths: localPhase.durationMonths, maxMonths: localPhase.durationMonths, minCost: localPhase.costMYR, maxCost: localPhase.costMYR };
  const incomingEdge = treeNode.edgeId ? index.graph.edges.find((e) => e.id === treeNode.edgeId) : undefined;
  const exemptMonths = incomingEdge?.advancedStandingMonths ?? 0;
  const offeringEdge = treeNode.selectedInstitutionId
    ? index.graph.edges.find((e) => e.from === treeNode.graphNodeId && e.to === treeNode.selectedInstitutionId)
    : undefined;
  if (offeringEdge?.offeringDurationMonths !== undefined && offeringEdge?.offeringCostMYR !== undefined) {
    const { durationMonths, costMYR } = computeEffectiveOffering(offeringEdge.offeringDurationMonths, offeringEdge.offeringCostMYR, exemptMonths);
    return { minMonths: durationMonths, maxMonths: durationMonths, minCost: costMYR, maxCost: costMYR };
  }
  const { duration, cost } = computeEffectiveProperties(node, exemptMonths);
  if (duration) {
    figures.minMonths = duration.minMonths;
    figures.maxMonths = duration.maxMonths;
  }
  if (cost) {
    figures.minCost = cost.minMYR;
    figures.maxCost = cost.maxMYR;
  }
  return figures;
}

/**
 * A live, approximate summary of one root-to-node chain (spec §10) — total duration and cost
 * add up the actual qualifications/programmes chosen along the path. Figures are additive
 * over the chain's nodes — indicative only, never presented as precise. `qualifyingScholarships`
 * is passed in rather than computed here so this stays decoupled from the results/eligibility
 * layer (see graph/scholarships.ts for how it's derived from the student's actual results).
 */
export function computeChainSummary(
  pathway: Pathway,
  index: GraphIndex,
  treeNodeId: string,
  qualifyingScholarships: number,
  scholarshipValueMYR: { min: number; max: number } = { min: 0, max: 0 },
): ChainSummary {
  const chain = getAncestorChain(pathway, treeNodeId);

  let minMonths = 0;
  let maxMonths = 0;
  let minCost = 0;
  let maxCost = 0;
  let eligibleOptions = 0;
  let stages = 0;
  let country: ChainSummary['country'] = 'Malaysia';
  let upToNodeName = '';

  for (const treeNode of chain) {
    const node = index.graph.nodes[treeNode.graphNodeId];
    if (!node) continue;
    if (node.countryDestination === 'UK') country = 'United Kingdom';
    else if (node.countryDestination === 'AU') country = 'Australia';
    upToNodeName = node.name;

    // Once a specific institution is picked, its fixed offering is used instead of the node's range.
    const figures = stageFigures(index, treeNode, pathway);
    minMonths += figures.minMonths;
    maxMonths += figures.maxMonths;
    minCost += figures.minCost;
    maxCost += figures.maxCost;

    if (node.institutionCount) eligibleOptions += node.institutionCount;
    if (node.type === 'qualification' || node.type === 'programme') stages += 1;
  }

  return {
    totalDurationMonths: { minMonths, maxMonths },
    totalCost: { minMYR: minCost, maxMYR: maxCost },
    eligibleOptions,
    scholarships: qualifyingScholarships,
    scholarshipValueMYR,
    stages,
    country,
    upToNodeName,
  };
}
