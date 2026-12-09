/**
 * Synthesizes {node, edge} pairs for every mid-programme transfer in a student's pathway tree
 * (see types/pathway.ts's TransferSpec) and merges them onto a shallow copy of the static graph
 * index — see hooks/useGraphState.ts for why this stays a cheap, separate `[pathway]`-scoped
 * step rather than rebuilding the (large) base index itself.
 */
import type { Edge, GraphNode } from '../types/graph';
import type { GraphIndex } from './traversal';
import type { Pathway, PathwayTreeNode, TransferSpec } from '../types/pathway';
import { synthesizePhaseSplit } from './phaseSplit';
import type { PhaseSplitResult } from './phaseSplit';

interface SyntheticPiece {
  node: GraphNode;
  /** The edge from the local (parent) degree node to this synthetic node. */
  edge: Edge;
  /** Edges from this synthetic node onward, inherited from the real foreign degree node's own
   * non-institution outgoing edges (e.g. progression to a UK/AU Master's) — a specific
   * institution is already fixed for this transfer, so institution-pick edges are deliberately
   * excluded. */
  progressionEdges: Edge[];
}

interface ResolvedTransfer {
  transfer: TransferSpec;
  parent: PathwayTreeNode;
  parentGraphNode: GraphNode;
  targetDegreeId: string;
  targetEdge: Edge;
  targetInstitutionNode: GraphNode;
  split: PhaseSplitResult;
}

/** Resolves everything needed to price both phases of one tree node's transfer, or null when the
 * source data isn't available yet (e.g. the parent has no institution selected, or the target
 * institution doesn't actually offer this field — both just mean nothing renders, not an error).
 * Shared by `synthesizeOne` (the abroad phase) and `localPhaseOfferingFor` (the local phase),
 * since both need the exact same split computed off the exact same source/target offerings. */
function resolveTransfer(treeNode: PathwayTreeNode, pathway: Pathway, index: GraphIndex): ResolvedTransfer | null {
  const transfer = treeNode.transfer;
  if (!transfer || !treeNode.parentId) return null;
  const parent = pathway.nodes[treeNode.parentId];
  if (!parent) return null;
  const parentGraphNode = index.graph.nodes[parent.graphNodeId];
  if (!parentGraphNode?.field || !parent.selectedInstitutionId) return null;

  const sourceEdge = index.graph.edges.find(
    (e) => e.from === parent.graphNodeId && e.to === parent.selectedInstitutionId,
  );
  if (sourceEdge?.offeringCostMYR === undefined || sourceEdge?.offeringDurationMonths === undefined) return null;

  // Malaysian degree nodes carry no country prefix (degree-{field}); UK and AU ones do (uk-degree-{field}).
  const targetDegreeId = transfer.targetCountry === 'MY' ? `degree-${parentGraphNode.field}` : `${transfer.targetCountry.toLowerCase()}-degree-${parentGraphNode.field}`;
  const targetEdge = index.graph.edges.find((e) => e.from === targetDegreeId && e.to === transfer.targetInstitutionId);
  if (targetEdge?.offeringCostMYR === undefined || targetEdge?.offeringDurationMonths === undefined) return null;
  const targetInstitutionNode = index.graph.nodes[transfer.targetInstitutionId];
  if (!targetInstitutionNode) return null;

  const split = synthesizePhaseSplit({
    sourceOfferingCostMYR: sourceEdge.offeringCostMYR,
    sourceOfferingDurationMonths: sourceEdge.offeringDurationMonths,
    yearsAbroad: transfer.yearsAbroad,
    targetOfferingCostMYR: targetEdge.offeringCostMYR,
    targetOfferingDurationMonths: targetEdge.offeringDurationMonths,
    costStrategy: transfer.origin === 'official' && transfer.costBasis !== 'real-rate' ? 'real-rate-then-tenure-fallback' : 'always-real-rate',
  });

  return { transfer, parent, parentGraphNode, targetDegreeId, targetEdge, targetInstitutionNode, split };
}

/** Builds one tree node's synthetic piece — the ABROAD phase, priced off `split.ukPhaseCostMYR`/
 * `split.remainingUkMonths`. See `localPhaseOfferingFor` for the LOCAL phase (the original parent
 * card), which uses the same split's `myPhaseCostMYR`/`myPhaseDurationMonths` instead. */
function synthesizeOne(treeNode: PathwayTreeNode, pathway: Pathway, index: GraphIndex): SyntheticPiece | null {
  const resolved = resolveTransfer(treeNode, pathway, index);
  if (!resolved) return null;
  const { transfer, parent, parentGraphNode, targetDegreeId, targetEdge, targetInstitutionNode, split } = resolved;

  const node: GraphNode = {
    id: treeNode.graphNodeId,
    type: 'programme',
    name: `${parentGraphNode.name} — remainder at ${targetInstitutionNode.name}`,
    description: `${split.myPhaseDurationMonths / 12} year(s) of ${parentGraphNode.name.replace(/^Bachelor's — /, '')} at your first university, then ${split.remainingUkMonths / 12} year(s) at ${targetInstitutionNode.name} for the rest of the programme.`,
    duration: { minMonths: split.remainingUkMonths, maxMonths: split.remainingUkMonths },
    cost: { minMYR: split.ukPhaseCostMYR, maxMYR: split.ukPhaseCostMYR },
    countryOrigin: 'MY',
    countryDestination: transfer.targetCountry,
    field: parentGraphNode.field,
    transferMeta: { origin: transfer.origin, costBasis: split.costBasis, warning: split.warning },
  };

  const edge: Edge = {
    id: treeNode.edgeId ?? `synth-edge-${treeNode.id}`,
    from: parent.graphNodeId,
    to: treeNode.graphNodeId,
    kind: 'OPTIONAL',
    validity: 'VALID',
    offeringDurationMonths: split.remainingUkMonths,
    offeringCostMYR: split.ukPhaseCostMYR,
    offeringCourseName: targetEdge.offeringCourseName,
    // The target university's own UK/AU tuition scholarship, so the card and Cost Summary can apply it to the transfer's fee.
    offeringScholarshipPct: targetEdge.offeringScholarshipPct,
    offeringAnnualGBP: targetEdge.offeringAnnualGBP,
    offeringCostGBP: targetEdge.offeringCostGBP,
    offeringAnnualAUD: targetEdge.offeringAnnualAUD,
    offeringCostAUD: targetEdge.offeringCostAUD,
  };

  // Inherit the real foreign degree node's own progression options (e.g. -> uk-master-{field}),
  // minus its institution picks — the target institution is already fixed for this transfer.
  const progressionEdges: Edge[] = (index.outgoing[targetDegreeId] ?? [])
    .filter((e) => index.graph.nodes[e.to]?.type !== 'institution')
    .map((e) => ({ ...e, id: `synth-progress-${treeNode.id}-${e.id}`, from: treeNode.graphNodeId }));

  return { node, edge, progressionEdges };
}

/** The LOCAL phase's prorated duration/cost for a degree node that has (at least) one transfer
 * child — e.g. Southampton's 2+2: 2 years / 50% of the package total, instead of the
 * institution's full 4-year/100% offering. Returns null when the node has no transfer child, or
 * when the transfer's source data isn't resolvable yet (see resolveTransfer). When a node somehow
 * has more than one transfer child (a student-built edge case; the official-twinning mechanic
 * never creates more than one), the first one found wins — the local card can only show one
 * split at a time regardless. */
export function localPhaseOfferingFor(
  parentTreeNodeId: string,
  pathway: Pathway,
  index: GraphIndex,
): { durationMonths: number; costMYR: number } | null {
  const parent = pathway.nodes[parentTreeNodeId];
  if (!parent) return null;
  for (const childId of parent.childrenIds) {
    const child = pathway.nodes[childId];
    if (!child?.transfer) continue;
    const resolved = resolveTransfer(child, pathway, index);
    if (!resolved) continue;
    return { durationMonths: resolved.split.myPhaseDurationMonths, costMYR: resolved.split.myPhaseCostMYR };
  }
  return null;
}

/**
 * Merges every valid synthetic transfer piece found in `pathway` onto a shallow copy of the base
 * static `index`. Cheap — only walks `pathway.nodes` (at most a few dozen entries) — leaving the
 * expensive O(edges) `buildIndex()` work untouched. Returns `baseIndex` unchanged (same
 * reference) when there are no transfers, so callers can memoize on this cheaply.
 */
export function mergeSyntheticTransfers(pathway: Pathway, baseIndex: GraphIndex): GraphIndex {
  const pieces: SyntheticPiece[] = [];
  for (const treeNode of Object.values(pathway.nodes)) {
    const piece = synthesizeOne(treeNode, pathway, baseIndex);
    if (piece) pieces.push(piece);
  }
  if (pieces.length === 0) return baseIndex;

  const nodes = { ...baseIndex.graph.nodes };
  const edges = [...baseIndex.graph.edges];
  const outgoing = { ...baseIndex.outgoing };
  const incoming = { ...baseIndex.incoming };

  for (const { node, edge, progressionEdges } of pieces) {
    nodes[node.id] = node;
    edges.push(edge);
    outgoing[edge.from] = [...(outgoing[edge.from] ?? []), edge];
    incoming[edge.to] = [...(incoming[edge.to] ?? []), edge];

    for (const progressionEdge of progressionEdges) {
      edges.push(progressionEdge);
      outgoing[progressionEdge.from] = [...(outgoing[progressionEdge.from] ?? []), progressionEdge];
      incoming[progressionEdge.to] = [...(incoming[progressionEdge.to] ?? []), progressionEdge];
    }
  }

  return { graph: { nodes, edges }, outgoing, incoming };
}
