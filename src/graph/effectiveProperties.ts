import type { CostRange, DurationRange, GraphNode } from '../types/graph';

export interface EffectiveNodeProperties {
  duration?: DurationRange;
  cost?: CostRange;
  /** Set when the incoming edge granted advanced standing (e.g. Diploma credit transfer). */
  advancedStandingNote?: string;
}

/**
 * A node's duration/cost as experienced by *this* student, given how many months of advanced
 * standing they arrived with (e.g. 12 months for a Diploma holder entering a Bachelor's). A
 * Diploma holder sees a shorter duration and proportionally lower cost than a Foundation/STPM
 * entrant taking the full programme — min/max are each scaled from the same point in the
 * original range so a "fastest track" stays fastest and a "slowest track" stays slowest.
 */
export function computeEffectiveProperties(graphNode: GraphNode, exemptMonths: number): EffectiveNodeProperties {
  if (exemptMonths <= 0 || !graphNode.duration) {
    return { duration: graphNode.duration, cost: graphNode.cost };
  }

  const { minMonths, maxMonths } = graphNode.duration;
  const effectiveMin = Math.max(minMonths - exemptMonths, 0);
  const effectiveMax = Math.max(maxMonths - exemptMonths, effectiveMin);

  let cost = graphNode.cost;
  if (cost) {
    cost = {
      minMYR: minMonths > 0 ? Math.round((cost.minMYR * effectiveMin) / minMonths) : cost.minMYR,
      maxMYR: maxMonths > 0 ? Math.round((cost.maxMYR * effectiveMax) / maxMonths) : cost.maxMYR,
    };
  }

  return {
    duration: { minMonths: effectiveMin, maxMonths: effectiveMax },
    cost,
    advancedStandingNote: advancedStandingNote(exemptMonths),
  };
}

/** Convenience wrapper returning a GraphNode-shaped object with duration/cost overridden. */
export function effectiveGraphNode(graphNode: GraphNode, exemptMonths: number): GraphNode {
  const { duration, cost } = computeEffectiveProperties(graphNode, exemptMonths);
  return { ...graphNode, duration, cost };
}

export interface EffectiveOffering {
  durationMonths: number;
  costMYR: number;
}

/**
 * One institution's fixed duration/cost for a programme, adjusted for advanced standing.
 * Unlike computeEffectiveProperties this returns single numbers, not a range — once a student
 * has picked a specific institution there is no ambiguity left to show as a range.
 */
export function computeEffectiveOffering(
  offeringDurationMonths: number,
  offeringCostMYR: number,
  exemptMonths: number,
): EffectiveOffering {
  const effectiveMonths = Math.max(offeringDurationMonths - exemptMonths, 0);
  const costMYR =
    offeringDurationMonths > 0
      ? Math.round((offeringCostMYR * effectiveMonths) / offeringDurationMonths)
      : offeringCostMYR;
  return { durationMonths: effectiveMonths, costMYR };
}

function advancedStandingNote(exemptMonths: number): string {
  const years = exemptMonths / 12;
  return `Credit transfer applied: ${years} year${years === 1 ? '' : 's'} of advanced standing, so both duration and fees below only cover the remainder of the programme.`;
}
