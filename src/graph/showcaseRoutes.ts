/**
 * Ways to reach a showcased university's programme from the student's starting point (University Showcase
 * screens). Built from the recommender's route candidates: Degree uses the routes that finish at the
 * university, Foundation/Diploma keep only its first stage of any route that starts there, and Master's adds
 * its Master's stage after a degree route there.
 */
import type { RecommendCandidate, RouteChainStep } from '../engines/recommendTypes';
import { SHOWCASE_LEVEL_LABEL, showcaseOffering } from './showcaseProgrammes';
import { rootKindOf } from './recommendCandidates';
import type { ShowcaseLevel } from './showcaseProgrammes';
import type { GraphIndex } from './traversal';

export interface ShowcaseRouteStage {
  name: string;
  level: ShowcaseLevel;
  provider: string;
  years: number;
  costMYR: number;
}

export interface ShowcaseRoute {
  id: string;
  stages: ShowcaseRouteStage[];
  totalYears: number;
  grossMYR: number;
  /** After the first-stage merit waiver; null when none applies. */
  netMYR: number | null;
  waiverPct: number | null;
  chain: RouteChainStep[];
  notes: string[];
}

function stageName(c: RecommendCandidate, i: number): string {
  const st = c.stages[i];
  return st.courseName ?? SHOWCASE_LEVEL_LABEL[st.kind === 'preu' ? 'foundation' : st.kind];
}

function fromStages(c: RecommendCandidate, count: number, extra: { stage: ShowcaseRouteStage; step: RouteChainStep } | null): ShowcaseRoute {
  const stages: ShowcaseRouteStage[] = c.stages.slice(0, count).map((st, i) => ({ name: stageName(c, i), level: st.kind === 'preu' ? 'foundation' : st.kind, provider: st.providerName, years: st.years, costMYR: st.costMYR }));
  const chain: RouteChainStep[] = c.chain.slice(0, count).map((s) => ({ ...s, transfer: undefined }));
  if (extra) {
    stages.push(extra.stage);
    chain.push(extra.step);
  }
  const grossMYR = stages.reduce((sum, s) => sum + s.costMYR, 0);
  // Only the first stage carries a merit waiver, so the amount saved is the same whichever stages are kept.
  const saved = c.netMYR !== null ? c.grossMYR - c.netMYR : 0;
  const netMYR = c.netMYR !== null ? Math.max(0, grossMYR - saved) : null;
  return {
    id: chain.map((s) => `${s.graphNodeId}@${s.institution.kind === 'real' ? s.institution.instId : '?'}`).join('>'),
    stages,
    totalYears: stages.reduce((sum, s) => sum + s.years, 0),
    grossMYR,
    netMYR,
    waiverPct: netMYR !== null && grossMYR > 0 ? Math.round(((grossMYR - netMYR) / grossMYR) * 100) : null,
    chain,
    notes: c.dataFlags,
  };
}

const byCost = (a: ShowcaseRoute, b: ShowcaseRoute) => a.grossMYR - b.grossMYR || a.totalYears - b.totalYears || (a.id < b.id ? -1 : 1);

/** A single-stage route straight into the university's Foundation or Diploma (the recommender only builds the
 * routes the app recommends, mostly Foundation → Degree). Only meaningful for a student starting from school. */
function directEntryRoute(index: GraphIndex, instId: string, fieldId: string, level: 'foundation' | 'diploma'): ShowcaseRoute | null {
  const o = showcaseOffering(index, instId, level, fieldId);
  if (!o) return null;
  const nodeId = `${level}-${fieldId}`;
  return {
    id: `${nodeId}@${instId}`,
    stages: [{ name: o.edge.offeringCourseName ?? SHOWCASE_LEVEL_LABEL[level], level, provider: index.graph.nodes[instId]?.name ?? instId, years: o.months / 12, costMYR: o.feeMYR }],
    totalYears: o.months / 12,
    grossMYR: o.feeMYR,
    netMYR: null,
    waiverPct: null,
    chain: [{ graphNodeId: nodeId, institution: { kind: 'real', instId } }],
    notes: [],
  };
}

export function showcaseRoutesFor(
  index: GraphIndex,
  instId: string,
  candidates: readonly RecommendCandidate[],
  fieldId: string,
  level: ShowcaseLevel,
  rootNodeId: string,
): ShowcaseRoute[] {
  const mine = candidates.filter((c) => c.dest === 'MY' && c.fieldId === fieldId);
  const routes = new Map<string, ShowcaseRoute>();
  const add = (r: ShowcaseRoute) => {
    if (!routes.has(r.id)) routes.set(r.id, r);
  };

  if (level === 'foundation' || level === 'diploma') {
    for (const c of mine) {
      const first = c.stages[0];
      if (first && first.providerId === instId && first.kind === level) add(fromStages(c, 1, null));
    }
    if (routes.size === 0 && rootKindOf(rootNodeId) === 'secondary') {
      const direct = directEntryRoute(index, instId, fieldId, level);
      if (direct) add(direct);
    }
  } else if (level === 'degree') {
    for (const c of mine) if (c.finalUniId === instId) add(fromStages(c, c.stages.length, null));
  } else {
    const master = showcaseOffering(index, instId, 'master', fieldId);
    if (master) {
      for (const c of mine) {
        if (c.finalUniId !== instId) continue;
        add(
          fromStages(c, c.stages.length, {
            stage: { name: master.edge.offeringCourseName ?? SHOWCASE_LEVEL_LABEL.master, level: 'master', provider: c.finalUniName, years: master.months / 12, costMYR: master.feeMYR },
            step: { graphNodeId: `master-${fieldId}`, institution: { kind: 'real', instId } },
          }),
        );
      }
    }
  }
  return [...routes.values()].sort(byCost);
}
