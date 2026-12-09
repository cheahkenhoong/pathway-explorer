import type { Dest, RankedRoute, RecommendCandidate, UniInfo } from './recommendTypes';
import { routeStyleOf, stageLabel } from './recommendReportView';
import type { RouteStyle } from './recommendReportView';
import { isPopularUni } from '../data/readyMadeMock';
import { QS_WORLD_LIMITS } from '../data/qsRanking';
import { homeCampusFor } from '../graph/twinningArrangements';
import type { QsWorldLimit } from '../data/qsRanking';

/**
 * The logic behind the field-search results box (ui/recommend/FieldSearchScreen.tsx): routes to one field are first split by HOW they
 * start (all in Malaysia, pre-university here then abroad, twinning/transfer, straight overseas), then one option is opened as a sorted,
 * paged list so a student is never shown hundreds of cards at once.
 */

export type FieldRouteSort = 'cost' | 'years' | 'popular' | 'qs';

/** The four ways to get there, in the order they are offered: staying put first, going straight abroad last. */
export const FIELD_STYLE_ORDER: readonly RouteStyle[] = ['local', 'local-predegree', 'local-transfer', 'overseas'];

/** Routes shown on one page. */
export const FIELD_PAGE_SIZE = 10;

const toRoute = (candidate: RecommendCandidate): RankedRoute => ({ candidate, conditions: [], priorityMet: [], otherMet: 0 });
const costOf = (r: RankedRoute) => r.candidate.netMYR ?? r.candidate.grossMYR;
/** What a route costs the student: after scholarship when there is one, otherwise the gross fee. */
export const routeCostMYR = costOf;

/** A field's routes split by how they start. Every style is present, possibly empty. */
export function routesByStyle(candidates: readonly RecommendCandidate[]): Record<RouteStyle, RankedRoute[]> {
  const out: Record<RouteStyle, RankedRoute[]> = { local: [], 'local-predegree': [], 'local-transfer': [], overseas: [] };
  for (const c of candidates) out[routeStyleOf(c)].push(toRoute(c));
  return out;
}

/** How many of these routes end in each country ("UK 30 · Australia 18"). */
export function countByDest(routes: readonly RankedRoute[]): Record<Dest, number> {
  const out: Record<Dest, number> = { MY: 0, UK: 0, AU: 0 };
  for (const r of routes) out[r.candidate.dest] += 1;
  return out;
}

export const filterByDest = (routes: readonly RankedRoute[], dest: Dest | 'all'): RankedRoute[] => (dest === 'all' ? [...routes] : routes.filter((r) => r.candidate.dest === dest));

/** Total-fee bands for the budget filter (MYR, whole pathway). `max` is exclusive; the last band has no ceiling. */
export interface BudgetBand {
  id: string;
  label: string;
  min: number;
  max: number;
}
export const BUDGET_BANDS: readonly BudgetBand[] = [
  { id: 'b1', label: 'Under RM100k', min: 0, max: 100_000 },
  { id: 'b2', label: 'RM100k – 200k', min: 100_000, max: 200_000 },
  { id: 'b3', label: 'RM200k – 300k', min: 200_000, max: 300_000 },
  { id: 'b4', label: 'RM300k – 400k', min: 300_000, max: 400_000 },
  { id: 'b5', label: 'Over RM400k', min: 400_000, max: Infinity },
];

/** Keeps the routes whose total fee falls in the band (null = no budget filter). */
export function filterByBudget(routes: readonly RankedRoute[], band: BudgetBand | null): RankedRoute[] {
  if (!band) return [...routes];
  return routes.filter((r) => {
    const c = costOf(r);
    return c >= band.min && c < band.max;
  });
}

/** The ranking choices: a university's QS World rank must be this number or better. */
export const RANK_LIMITS = QS_WORLD_LIMITS;
export type RankLimit = QsWorldLimit;

/** Keeps the routes that end at a university ranked within the QS World top `limit` (unranked universities are left out). null = no ranking filter. */
export function filterByRank(routes: readonly RankedRoute[], limit: RankLimit | null, uni: Record<string, UniInfo | undefined>): RankedRoute[] {
  if (limit === null) return [...routes];
  return routes.filter((r) => {
    const q = uni[r.candidate.finalUniId]?.qsWorld;
    return q != null && q <= limit;
  });
}

/** What the "Popular" order needs to know about a route's university. */
export interface PopularityEnv {
  uni: Record<string, UniInfo | undefined>;
}

/** Popular = the universities students most often pick (an editorial list), then the best QS world rank; fees break ties. */
function popularityKey(r: RankedRoute, env: PopularityEnv): [number, number] {
  const c = r.candidate;
  const editorial = isPopularUni(c.dest, c.finalUniName) ? 0 : 1;
  return [editorial, env.uni[c.finalUniId]?.qsWorld ?? Number.MAX_SAFE_INTEGER];
}

/** The routes in the chosen order: lowest fees first, shortest first, or most popular university first. */
export function sortRoutes(routes: readonly RankedRoute[], sort: FieldRouteSort, env: PopularityEnv): RankedRoute[] {
  const byCost = (a: RankedRoute, b: RankedRoute) => costOf(a) - costOf(b) || a.candidate.totalYears - b.candidate.totalYears;
  const byYears = (a: RankedRoute, b: RankedRoute) => a.candidate.totalYears - b.candidate.totalYears || costOf(a) - costOf(b);
  const byPopular = (a: RankedRoute, b: RankedRoute) => {
    const [ae, aq] = popularityKey(a, env);
    const [be, bq] = popularityKey(b, env);
    return ae - be || aq - bq || byCost(a, b);
  };
  // The QS world ranking of the university the degree is finished at; unranked ones last.
  const qs = (r: RankedRoute) => env.uni[r.candidate.finalUniId]?.qsWorld ?? Number.MAX_SAFE_INTEGER;
  const byQs = (a: RankedRoute, b: RankedRoute) => qs(a) - qs(b) || a.candidate.finalUniName.localeCompare(b.candidate.finalUniName) || byCost(a, b);
  const cmp = sort === 'cost' ? byCost : sort === 'years' ? byYears : sort === 'qs' ? byQs : byPopular;
  return [...routes].sort((a, b) => cmp(a, b) || (a.candidate.id < b.candidate.id ? -1 : 1));
}

export interface Page<T> {
  items: T[];
  /** 1-based, clamped into range. */
  page: number;
  pages: number;
  /** 1-based position of the first and last item shown (0 when there are none). */
  from: number;
  to: number;
  total: number;
}

export function paginate<T>(all: readonly T[], page: number, size = FIELD_PAGE_SIZE): Page<T> {
  const pages = Math.max(1, Math.ceil(all.length / size));
  const p = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  const start = (p - 1) * size;
  const items = all.slice(start, start + size);
  return { items, page: p, pages, from: items.length ? start + 1 : 0, to: start + items.length, total: all.length };
}

/** The page numbers to show in a pager: first, last and the neighbours of the current page, with "…" for gaps: 1 … 4 5 6 … 10. */
export function pageWindow(page: number, pages: number): (number | '…')[] {
  const keep = new Set([1, pages, page - 1, page, page + 1]);
  const nums = [...keep].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  const out: (number | '…')[] = [];
  nums.forEach((n, i) => {
    if (i > 0 && n - nums[i - 1] > 1) out.push(n - nums[i - 1] === 2 ? n - 1 : '…');
    out.push(n);
  });
  return out;
}

/** Why an option has no routes: its country (or countries) doesn't teach the field at all, or it does but no route starts from the student's qualification. */
export function styleEmptyReason(style: RouteStyle, routeCount: number, providers: Record<Dest, number>): 'not-offered' | 'no-route' | null {
  if (routeCount > 0) return null;
  const taughtWhere = style === 'local' ? providers.MY : providers.UK + providers.AU;
  return taughtWhere === 0 ? 'not-offered' : 'no-route';
}

// ---------------------------------------------------------------------------------------------
// One card per graduating university
// ---------------------------------------------------------------------------------------------

/** One Malaysian college (or the "no college" case) through which a university can be reached. */
export interface PartnerGroup {
  /** The college's institution id, or 'direct' when the route has no Malaysian college before the final university. */
  key: string;
  name: string | null;
  /** The route moves on from a university abroad (not from Malaysia): listed after the ones that start in Malaysia. */
  abroad: boolean;
  /** This college's routes to the university, best first in the chosen order. */
  routes: RankedRoute[];
}

/** Every way to graduate from one university, best first in the chosen order. */
export interface UniGroup {
  uniId: string;
  uniName: string;
  dest: Dest;
  routes: RankedRoute[];
  partners: PartnerGroup[];
  /** The key of the university's own Malaysian branch campus among `partners` (shown first and opened by default), or null. */
  homeCampusKey: string | null;
}

/** The college or university a route comes through before the final one (Taylor's, Sunway…), or null when it has none. */
export function partnerOf(c: RecommendCandidate): { id: string; name: string; abroad: boolean } | null {
  // A transfer comes from its first degree's university; otherwise from the Malaysian college the route starts at.
  const from = c.split ? c.stages[c.stages.length - 2] : c.stages.find((s) => s.location === 'MY' && s.providerId !== c.finalUniId);
  return from && from.providerId !== c.finalUniId ? { id: from.providerId, name: from.providerName, abroad: from.location !== 'MY' } : null;
}

/** A route's kind, as the cards name it. */
export const shapeOf = (c: RecommendCandidate): string => {
  if (c.label) return c.label;
  if (c.pathway === 'Degree only') return 'Degree';
  // "International Pre-U + Degree" names the actual Pre-U when it is known: "A-Level + Degree".
  const pre = c.pathway === 'International Pre-U + Degree' ? c.stages.find((st) => st.kind === 'preu') : undefined;
  return pre && stageLabel(pre) !== 'Pre-U' ? `${stageLabel(pre)} + Degree` : c.pathway;
};

/**
 * Collapses a list of routes into one group per graduating university (Foundation, Pre-University, "Taylor's to Sunderland" and "Sunway to
 * Sunderland" are all ways inside ONE Sunderland card, each listed as its own option), each holding its routes grouped by Malaysian college. The groups come out in the order of
 * their best route under `sort`, so sorting by fees puts the cheapest university first and no university takes up the whole page.
 */
export function groupByUniversity(routes: readonly RankedRoute[], sort: FieldRouteSort, env: PopularityEnv): UniGroup[] {
  const sorted = sortRoutes(routes, sort, env);
  const byUni = new Map<string, RankedRoute[]>();
  for (const r of sorted) {
    const key = r.candidate.finalUniId;
    const list = byUni.get(key);
    if (list) list.push(r);
    else byUni.set(key, [r]);
  }
  return [...byUni.values()].map((rs) => {
    const uniId = rs[0].candidate.finalUniId;
    const partners = new Map<string, PartnerGroup>();
    for (const r of rs) {
      const p = partnerOf(r.candidate);
      const key = p?.id ?? 'direct';
      const group = partners.get(key);
      if (group) group.routes.push(r);
      else partners.set(key, { key, name: p?.name ?? null, abroad: p?.abroad ?? false, routes: [r] });
    }
    // An overseas university's own Malaysian branch campus (Monash Malaysia for Monash) comes first, ahead of other colleges; a move from
    // another university abroad comes last, after everything that starts in Malaysia.
    const home = homeCampusFor(uniId);
    const ordered = [...partners.values()].sort((a, b) => Number(b.key === home) - Number(a.key === home) || Number(a.abroad) - Number(b.abroad));
    return { uniId, uniName: rs[0].candidate.finalUniName, dest: rs[0].candidate.dest, routes: rs, partners: ordered, homeCampusKey: home && partners.has(home) ? home : null };
  });
}

/** The lowest total fee and the shortest time among a university's routes: the "from RM190k · from 3 yrs" on its card. */
export function groupRange(group: UniGroup): { fromCostMYR: number; fromYears: number; afterScholarship: boolean } {
  const cheapest = group.routes.reduce((a, b) => (costOf(b) < costOf(a) ? b : a));
  return { fromCostMYR: costOf(cheapest), fromYears: Math.min(...group.routes.map((r) => r.candidate.totalYears)), afterScholarship: cheapest.candidate.netMYR !== null };
}

/** How many different universities a list of routes reaches, in all and per country. */
export function universityCounts(routes: readonly RankedRoute[]): { total: number; byDest: Record<Dest, number> } {
  const seen: Record<Dest, Set<string>> = { MY: new Set(), UK: new Set(), AU: new Set() };
  for (const r of routes) seen[r.candidate.dest].add(r.candidate.finalUniId);
  return { total: seen.MY.size + seen.UK.size + seen.AU.size, byDest: { MY: seen.MY.size, UK: seen.UK.size, AU: seen.AU.size } };
}
