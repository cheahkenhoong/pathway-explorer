/**
 * Pure view-model helpers for the Recommend Pathways Report: route wording, the conditions
 * checklist rows, bucket captions, and the add-to-canvas chains for the routes a student ticks.
 */
import type {
  ConditionKey,
  ConditionResult,
  CondStatus,
  DataQuality,
  FitBucket,
  RankedEntry,
  RecommendCandidate,
  RouteChainStep,
  RouteIntent,
  RouteStage,
  RankedRoute,
  StageKind,
} from './recommendTypes';

export const INTENT_LABEL: Record<RouteIntent, string> = {
  local: 'In Malaysia',
  overseas: 'Overseas',
  'local-pre+abroad': 'Malaysia first, then overseas',
  transfer: 'Transfer abroad',
};

export const STAGE_LABEL: Record<StageKind, string> = {
  foundation: 'Foundation',
  preu: 'Pre-U',
  diploma: 'Diploma',
  degree: 'Degree',
};

/** The Pre-U programmes by their own short names (local literal table: nothing else reads it). */
const PREU_NAME: Record<string, string> = { a_level: 'A-Level', ibdp: 'IBDP', ausmat: 'AUSMAT', sace: 'SACE/SAM', cimp: 'CIMP', stpm: 'STPM', matrikulasi: 'Matriculation', uec: 'UEC' };

/** The stage type, naming the qualification where it is known: a Pre-U reads as "A-Level" (Monash's is "Pre-U (MUFY)"). */
export function stageLabel(st: Pick<RouteStage, 'kind' | 'graphNodeId'>): string {
  if (st.kind !== 'preu') return STAGE_LABEL[st.kind];
  return st.graphNodeId === 'mufy' ? 'Pre-U (MUFY)' : (PREU_NAME[st.graphNodeId] ?? STAGE_LABEL.preu);
}

export function formatYears(years: number): string {
  const rounded = Math.round(years * 10) / 10;
  return `${rounded} ${rounded === 1 ? 'yr' : 'yrs'}`;
}

export interface RouteStageView {
  /** The provider's own programme name, falling back to the stage type. */
  name: string;
  label: string;
  provider: string;
  years: string;
  costMYR: number;
  location: string;
}

export function routeStages(c: RecommendCandidate): RouteStageView[] {
  return c.stages.map((st) => ({ name: st.courseName ?? stageLabel(st), label: stageLabel(st), provider: st.providerName, years: formatYears(st.years), costMYR: st.costMYR, location: st.location }));
}

/** "Foundation → Degree at Sunway University" when one provider runs every stage, otherwise each stage names its provider. */
export function routeTitle(c: RecommendCandidate): string {
  const sameProvider = c.stages.every((st) => st.providerId === c.stages[0].providerId);
  if (sameProvider) return `${c.stages.map((st) => stageLabel(st)).join(' → ')} at ${c.stages[0].providerName}`;
  return c.stages.map((st) => `${stageLabel(st)} (${formatYears(st.years)}) at ${st.providerName}`).join(' → ');
}

/** The provider's own programme names, in order ("Foundation in Computing/IT → BSc (Hons) Computer Science"),
 * falling back to the stage type when a name is not on file. Names the provider only when stages differ. */
export function courseTitle(c: RecommendCandidate): string {
  const sameProvider = c.stages.every((st) => st.providerId === c.stages[0].providerId);
  return c.stages
    .map((st) => {
      const name = st.courseName ?? stageLabel(st);
      return sameProvider ? name : `${name} (${st.providerName})`;
    })
    .join(' → ');
}

export interface ChecklistRow {
  key: ConditionKey;
  status: CondStatus;
  detail: string;
  /** One of the student's chosen top priorities. */
  priority: boolean;
  quality: DataQuality;
}

/** Every preference the student set, priorities first. A set preference that cannot apply to this
 * route (status 'na', e.g. distance on an all-overseas route) stays visible as "not applicable";
 * preferences left at "no preference" are dropped. */
export function checklistRows(conditions: readonly ConditionResult[], priorities: readonly ConditionKey[], active: readonly ConditionKey[]): ChecklistRow[] {
  return conditions
    .filter((r) => r.status !== 'na' || active.includes(r.key))
    .map((r) => ({ key: r.key, status: r.status, detail: r.detail, priority: priorities.includes(r.key), quality: r.dataQuality }))
    .sort((a, b) => Number(b.priority) - Number(a.priority));
}

/** Met out of the preferences that apply to the route (not-applicable ones are left out). */
export function conditionTally(rows: readonly ChecklistRow[]): { met: number; total: number } {
  const applicable = rows.filter((r) => r.status !== 'na');
  return { met: applicable.filter((r) => r.status === 'met').length, total: applicable.length };
}

export function bucketCaption(bucket: FitBucket, activePriorities: number): string {
  switch (bucket) {
    case 'best':
      return activePriorities === 1 ? 'Meets your priority' : `Meets all ${activePriorities} priorities`;
    case 'good':
      return `Meets ${activePriorities - 1} of ${activePriorities} priorities`;
    case 'relevant':
      return 'Meets fewer priorities';
    case 'all':
      return 'Everything in your scope';
  }
}

/** The fit categories that exist for this many priorities, so an empty one can still be shown as "0". */
export function visibleBuckets(activePriorities: number): FitBucket[] {
  if (activePriorities === 0) return ['all'];
  return activePriorities === 1 ? ['best', 'relevant'] : ['best', 'good', 'relevant'];
}

export const BUCKET_TITLE: Record<FitBucket, string> = { best: 'Best Fit', good: 'Good Fit', relevant: 'Relevant Fit', all: 'All matches' };

export function chainsFor(routes: readonly RankedRoute[]): RouteChainStep[][] {
  return routes.map((r) => r.candidate.chain).filter((chain) => chain.length > 0);
}

export type RouteStyle = 'local' | 'local-predegree' | 'local-transfer' | 'overseas';

export const ROUTE_STYLE_LABEL: Record<RouteStyle, string> = {
  local: 'All in Malaysia',
  'local-predegree': 'Malaysia pre-degree → overseas degree',
  'local-transfer': 'Part-degree in Malaysia → transfer',
  overseas: 'Straight overseas',
};

export function routeStyleOf(c: RecommendCandidate): RouteStyle {
  switch (c.intent) {
    case 'local-pre+abroad':
      return 'local-predegree';
    case 'transfer':
      return 'local-transfer';
    case 'overseas':
      return 'overseas';
    case 'local':
      return 'local';
  }
}

export interface RouteGroup {
  style: RouteStyle;
  label: string;
  routes: RankedRoute[];
}

/** Splits a university's ranked routes by how they start, keeping every route. Groups are ordered
 * by their best-ranked route and each keeps the incoming (best-first) order. */
export function groupRoutesByStyle(routes: readonly RankedRoute[]): RouteGroup[] {
  const groups: RouteGroup[] = [];
  for (const r of routes) {
    const style = routeStyleOf(r.candidate);
    let g = groups.find((x) => x.style === style);
    if (!g) {
      g = { style, label: ROUTE_STYLE_LABEL[style], routes: [] };
      groups.push(g);
    }
    g.routes.push(r);
  }
  return groups;
}

export interface MatrixRow {
  key: ConditionKey;
  /** One of the student's chosen top priorities. */
  priority: boolean;
}

export interface MatrixColumn {
  groupKey: string;
  uniName: string;
  bucket: FitBucket;
  /** Status of every row for this university's best route. */
  cells: Partial<Record<ConditionKey, CondStatus>>;
  details: Partial<Record<ConditionKey, string>>;
  met: number;
  /** Rows that apply to this university (not-applicable ones are excluded). */
  total: number;
}

export interface FitMatrix {
  rows: MatrixRow[];
  columns: MatrixColumn[];
}

/** The at-a-glance grid: one row per preference the student set (priorities first), one column per
 * university in report order, each cell the status of that university's best route. */
export function buildFitMatrix(entries: readonly RankedEntry[], priorities: readonly ConditionKey[], active: readonly ConditionKey[]): FitMatrix {
  const rows: MatrixRow[] = [...active]
    .map((key) => ({ key, priority: priorities.includes(key) }))
    .sort((a, b) => Number(b.priority) - Number(a.priority));
  const columns = entries.map((entry): MatrixColumn => {
    const cells: MatrixColumn['cells'] = {};
    const details: MatrixColumn['details'] = {};
    let met = 0;
    let total = 0;
    for (const row of rows) {
      const result = entry.best.conditions.find((c) => c.key === row.key);
      if (!result) continue;
      cells[row.key] = result.status;
      details[row.key] = result.detail;
      if (result.status !== 'na') total++;
      if (result.status === 'met') met++;
    }
    return { groupKey: entry.groupKey, uniName: entry.uniName, bucket: entry.bucket, cells, details, met, total };
  });
  return { rows, columns };
}
