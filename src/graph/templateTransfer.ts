/**
 * The Template builder's free transfer: like "Build a transfer" on the canvas, any split, country and university that teaches the field can be
 * chosen, whether or not it is a listed arrangement (the screen warns when it is not). A listed one comes from the route engine; anything else is
 * made here from the plain Foundation/Pre-U/Diploma + Malaysian degree route, priced off each university's own rate as a built transfer is.
 */
import type { Dest, RecommendCandidate, RouteStage } from '../engines/recommendTypes';
import type { GraphIndex, StepOption } from './traversal';
import { foreignDegreeInstitutionsFor } from './traversal';
import { synthesizePhaseSplit } from './phaseSplit';

const degreeNodeFor = (field: string, country: Dest) => (country === 'MY' ? `degree-${field}` : `${country.toLowerCase()}-degree-${field}`);

/** The universities in a country that teach the field and could be moved to (not the one the student is already at). */
export function transferTargets(index: GraphIndex, field: string, country: Dest, fromInstId: string | null): StepOption[] {
  return foreignDegreeInstitutionsFor(index, field, country).filter((s) => s.node.id !== fromInstId);
}

/** How long a Malaysian university's own degree is, in months: what decides the years-at-home + years-abroad splits on offer. */
export function degreeMonthsAt(index: GraphIndex, field: string, instId: string): number | null {
  return index.graph.edges.find((e) => e.from === degreeNodeFor(field, 'MY') && e.to === instId)?.offeringDurationMonths ?? null;
}

const round = (n: number) => Math.round(n);

/** The plain route with its Malaysian degree cut short at `yearsAbroad` years from the end, the rest taken at `targetId`. Null when the target does not offer the field. */
export function customTransferRoute(base: RecommendCandidate, index: GraphIndex, field: string, dest: Dest, targetId: string, yearsAbroad: number): RecommendCandidate | null {
  const li = base.stages.map((s) => s.kind).lastIndexOf('degree');
  const local = base.stages[li];
  if (!local || local.location !== 'MY') return null;
  const targetDegree = degreeNodeFor(field, dest);
  const edge = index.graph.edges.find((e) => e.from === targetDegree && e.to === targetId);
  const targetNode = index.graph.nodes[targetId];
  if (!targetNode || edge?.offeringCostMYR === undefined || edge.offeringDurationMonths === undefined) return null;

  // As "Build a transfer" on the canvas: the split is of the home university's full degree, whatever credit an earlier stage gave.
  const homeEdge = index.graph.edges.find((e) => e.from === degreeNodeFor(field, 'MY') && e.to === local.providerId);
  const phase = synthesizePhaseSplit({
    sourceOfferingCostMYR: homeEdge?.offeringCostMYR ?? local.costMYR,
    sourceOfferingDurationMonths: homeEdge?.offeringDurationMonths ?? local.years * 12,
    yearsAbroad,
    targetOfferingCostMYR: edge.offeringCostMYR,
    targetOfferingDurationMonths: edge.offeringDurationMonths,
    costStrategy: 'always-real-rate',
  });
  const abroad: RouteStage = { kind: 'degree', location: dest, providerId: targetId, providerName: targetNode.name, graphNodeId: targetDegree, years: phase.remainingUkMonths / 12, costMYR: round(phase.ukPhaseCostMYR), courseName: null };
  const stages: RouteStage[] = [...base.stages.slice(0, li), ...(phase.myPhaseDurationMonths > 0 ? [{ ...local, years: phase.myPhaseDurationMonths / 12, costMYR: round(phase.myPhaseCostMYR), scholarship: undefined }] : []), abroad];
  const chain = base.chain.map((step, i) => (i === base.chain.length - 1 ? { ...step, transfer: { targetInstitutionId: targetId, targetCountry: dest, yearsAbroad: phase.remainingUkMonths / 12 } } : step));
  return {
    ...base,
    id: `${base.id}|built|${dest}|${targetId}|${yearsAbroad}`,
    dest,
    groupKey: `${dest}:${targetId}`,
    finalUniId: targetId,
    finalUniName: targetNode.name,
    intent: 'transfer',
    split: { localYears: phase.myPhaseDurationMonths / 12, abroadYears: phase.remainingUkMonths / 12 },
    stages,
    grossMYR: stages.reduce((n, s) => n + s.costMYR, 0),
    netMYR: null,
    waiverPct: null,
    totalYears: stages.reduce((n, s) => n + s.years, 0),
    tier: null,
    chain,
    partnerScore: undefined,
    partnerNote: 'Built by you',
  };
}
