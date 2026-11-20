import type { Edge, GraphNode } from '../types/graph';

/**
 * Every university + course choice must give the student ONE definite fee and duration. The source data has a few gaps
 * (Monash has no separate Foundation row, IBDP rows carry no fee, master's/PhD rows carry no duration), so this fills them
 * with a deterministic placeholder and marks the edge `offeringEstimated` so real figures can replace it later.
 *
 * - Duration: the stage's own shortest duration, else a typical one for the level (master's 18 months, PhD 36, otherwise 12).
 * - Fee: the middle of the stage's programme-wide range, scaled by how expensive that university is on its other priced
 *   offerings (its median fee relative to those stages' midpoints, kept between 0.7x and 1.5x), rounded to RM500 and kept inside
 *   the stage's own range, so a premium university lands in the upper half and a budget one in the lower.
 *
 * Official transfer stages (`transfer-*`) are left alone: their fees come from the twinning phase split, not from this edge.
 */
const TYPICAL_MONTHS: Record<string, number> = { master: 18, phd: 36 };

function levelOf(node: GraphNode): string | undefined {
  return (node as { level?: string }).level;
}

function midpoint(node: GraphNode): number | null {
  return node.cost ? (node.cost.minMYR + node.cost.maxMYR) / 2 : null;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function fillMissingOfferings(nodes: Record<string, GraphNode>, edges: Edge[]): Edge[] {
  const isInstitutionEdge = (e: Edge) => nodes[e.to]?.type === 'institution' && nodes[e.from] !== undefined && !e.from.startsWith('transfer-');
  const complete = (e: Edge) => e.offeringDurationMonths !== undefined && e.offeringCostMYR !== undefined;

  // How expensive each university is, from the offerings the source data does price.
  const ratios = new Map<string, number[]>();
  for (const e of edges) {
    if (!isInstitutionEdge(e) || e.offeringCostMYR === undefined) continue;
    const mid = midpoint(nodes[e.from]);
    if (!mid) continue;
    ratios.set(e.to, [...(ratios.get(e.to) ?? []), e.offeringCostMYR / mid]);
  }
  const tier = (institutionId: string) => {
    const r = ratios.get(institutionId);
    return r && r.length ? Math.min(1.5, Math.max(0.7, median(r))) : 1;
  };

  return edges.map((e) => {
    if (!isInstitutionEdge(e) || complete(e)) return e;
    const stage = nodes[e.from];
    const duration = e.offeringDurationMonths ?? stage.duration?.minMonths ?? TYPICAL_MONTHS[levelOf(stage) ?? ''] ?? 12;
    let cost = e.offeringCostMYR;
    if (cost === undefined) {
      const mid = midpoint(stage);
      if (mid === null || !stage.cost) return e; // nothing to base a fee on; the data test flags this
      cost = Math.min(stage.cost.maxMYR, Math.max(stage.cost.minMYR, Math.round((mid * tier(e.to)) / 500) * 500));
    }
    return { ...e, offeringDurationMonths: duration, offeringCostMYR: cost, offeringEstimated: true };
  });
}
