/**
 * Pure bucket logic for the Ready-Made Pathways screen. Every bucket is a different ranking of the same
 * universities and routes for one field and destination, so a university can appear in several buckets.
 * Nothing here filters on the student's results or preferences.
 */
import type { ListEntry } from './recommendListicle';
import type { BudgetTier, DataQuality, Dest, RankedRoute, UniInfo } from './recommendTypes';

export type BucketId =
  | 'value'
  | 'standard'
  | 'premium'
  | 'worldOverall'
  | 'worldSubject'
  | 'popular'
  | 'fastest'
  | 'flexible'
  | 'bigCity'
  | 'suburban';

export type BucketGroup = 'budget' | 'ranking' | 'style' | 'campus';

export interface BucketDef {
  id: BucketId;
  label: string;
  group: BucketGroup;
  blurb: string;
  /** How trustworthy the data behind the bucket is. */
  quality: DataQuality;
}

export const BUCKET_GROUP_LABEL: Record<BucketGroup, string> = {
  budget: 'Budget',
  ranking: 'Ranking',
  style: 'Style',
  campus: 'Campus',
};

export const BUCKETS: BucketDef[] = [
  { id: 'value', label: 'Value Budget', group: 'budget', blurb: 'Lowest-cost routes, cheapest first.', quality: 'sourced' },
  { id: 'standard', label: 'Standard Budget', group: 'budget', blurb: 'Mid-range routes, cheapest first.', quality: 'sourced' },
  { id: 'premium', label: 'Premium Budget', group: 'budget', blurb: 'Higher-cost routes, cheapest first.', quality: 'sourced' },
  { id: 'worldOverall', label: 'World Ranking: Overall', group: 'ranking', blurb: 'Best QS World University Rankings 2026 position.', quality: 'sourced' },
  { id: 'worldSubject', label: 'World Ranking: By Subject', group: 'ranking', blurb: 'Best QS World University Rankings by Subject 2026 position for this field.', quality: 'sourced' },
  { id: 'popular', label: 'Most Popular', group: 'style', blurb: 'Hype campuses and where most international students choose.', quality: 'placeholder' },
  { id: 'fastest', label: 'Fastest Path', group: 'style', blurb: 'Fewest years to the degree, including top-up and professional routes.', quality: 'sourced' },
  { id: 'flexible', label: 'Most Flexible', group: 'style', blurb: 'International Pre-U routes that keep the most destinations open.', quality: 'sourced' },
  { id: 'bigCity', label: 'Big City Campus', group: 'campus', blurb: 'Campuses in a major city.', quality: 'placeholder' },
  { id: 'suburban', label: 'Suburban Campus', group: 'campus', blurb: 'Campuses outside the city centre.', quality: 'placeholder' },
];

export interface BucketContext {
  fieldId: string;
  isPopular: (uniName: string) => boolean;
  subjectRank: (uni: UniInfo) => number | null;
  /** The published position as shown to the student ("86", or a band such as "201–250"). */
  subjectRankLabel?: (uni: UniInfo) => string | null;
  /** Destinations a Pre-U node leads on to, for this field. */
  openDests: (preNodeId: string) => Dest[];
}

export interface BucketItem {
  entry: ListEntry;
  rank: number;
  reason: string;
}

const DEST_NAME: Record<Dest, string> = { MY: 'Malaysia', UK: 'UK', AU: 'Australia' };
const rm = (amount: number) => `RM${Math.round(amount / 1000)}k`;
const years = (y: number) => `${Math.round(y * 10) / 10} ${Math.round(y * 10) / 10 === 1 ? 'yr' : 'yrs'}`;
const cost = (r: RankedRoute) => r.candidate.netMYR ?? r.candidate.grossMYR;
const byName = (a: ListEntry, b: ListEntry) => (a.uniName < b.uniName ? -1 : a.uniName > b.uniName ? 1 : 0);
const qsOf = (e: ListEntry) => e.info?.qsWorld ?? Infinity;

function withRoutes(entry: ListEntry, routes: RankedRoute[]): ListEntry {
  return { ...entry, routes };
}

function tierBucket(entries: ListEntry[], tier: BudgetTier): { entry: ListEntry; reason: string; sort: number }[] {
  return entries
    .map((e) => {
      const routes = e.routes.filter((r) => r.candidate.tier === tier).sort((a, b) => cost(a) - cost(b) || a.candidate.totalYears - b.candidate.totalYears);
      return { entry: withRoutes(e, routes), sort: routes.length ? cost(routes[0]) : Infinity, routes };
    })
    .filter((x) => x.routes.length > 0)
    .map((x) => ({ entry: x.entry, sort: x.sort, reason: `From ${rm(x.sort)}` }));
}

function campusBucket(entries: ListEntry[], type: 'city' | 'outOfTown'): { entry: ListEntry; reason: string; sort: number }[] {
  return entries
    .filter((e) => e.info?.campuses[0]?.type === type)
    .map((e) => ({ entry: e, sort: qsOf(e), reason: type === 'city' ? `City campus, ${e.info!.campuses[0].city}` : `Outside the centre, ${e.info!.campuses[0].city}` }));
}

/** Items for one bucket, best first, capped at `limit`. */
export function computeBucket(id: BucketId, entries: readonly ListEntry[], ctx: BucketContext, limit = 10): BucketItem[] {
  let ranked: { entry: ListEntry; reason: string; sort: number }[] = [];

  switch (id) {
    case 'value':
    case 'standard':
    case 'premium':
      ranked = tierBucket([...entries], id);
      break;
    case 'worldOverall':
      ranked = entries.filter((e) => e.info?.qsWorld != null).map((e) => ({ entry: e, sort: e.info!.qsWorld!, reason: `QS World #${e.info!.qsWorld}` }));
      break;
    case 'worldSubject':
      ranked = entries.flatMap((e) => {
        const rank = e.info ? ctx.subjectRank(e.info) : null;
        return rank == null ? [] : [{ entry: e, sort: rank, reason: `QS subject rank #${(e.info && ctx.subjectRankLabel?.(e.info)) || rank}` }];
      });
      break;
    case 'popular':
      ranked = entries.filter((e) => ctx.isPopular(e.uniName)).map((e) => ({ entry: e, sort: qsOf(e), reason: 'Popular with international students' }));
      break;
    case 'fastest': {
      const all = entries.flatMap((e) => e.routes.map((r) => r.candidate.totalYears)).sort((a, b) => a - b);
      const typical = all.length ? all[Math.floor(all.length / 2)] : 0;
      ranked = entries
        .filter((e) => e.routes.length > 0)
        .map((e) => {
          // Fewest years first; on a tie, fewer stages (fewer hand-overs), then lower cost.
          const order = (r: RankedRoute) => r.candidate.totalYears * 1e12 + r.candidate.stages.length * 1e9 + cost(r);
          const routes = [...e.routes].sort((a, b) => order(a) - order(b));
          const best = routes[0].candidate;
          const saved = Math.round((typical - best.totalYears) * 12);
          return { entry: withRoutes(e, routes), sort: order(routes[0]), reason: `${years(best.totalYears)}${saved >= 6 ? `, ${saved} months faster than typical` : `, ${best.stages.length} ${best.stages.length === 1 ? 'stage' : 'stages'}`}` };
        });
      break;
    }
    case 'flexible':
      ranked = entries
        .map((e) => {
          const preu = e.routes
            .filter((r) => r.candidate.stages[0]?.kind === 'preu')
            .map((r) => ({ r, open: ctx.openDests(r.candidate.stages[0].graphNodeId) }))
            .sort((a, b) => b.open.length - a.open.length || cost(a.r) - cost(b.r));
          return { e, preu };
        })
        .filter((x) => x.preu.length > 0)
        .map((x) => ({
          entry: withRoutes(x.e, x.preu.map((p) => p.r)),
          sort: -x.preu[0].open.length * 1e6 + qsOf(x.e),
          reason: `Keeps ${x.preu[0].open.map((d) => DEST_NAME[d]).join(', ')} open`,
        }));
      break;
    case 'bigCity':
      ranked = campusBucket([...entries], 'city');
      break;
    case 'suburban':
      ranked = campusBucket([...entries], 'outOfTown');
      break;
  }

  return ranked
    .sort((a, b) => a.sort - b.sort || byName(a.entry, b.entry))
    .slice(0, limit)
    .map((x, i) => ({ entry: x.entry, rank: i + 1, reason: x.reason }));
}

export type BudgetLens = 'value' | 'standard' | 'premium';
export type RankingLens = 'worldOverall' | 'worldSubject';

/**
 * A budget lens and a ranking lens applied together. The budget lens narrows each university to its routes
 * in that tier (cheapest first) and drops universities with none; the ranking lens then orders what is left.
 * Either can be absent: budget alone is the cheapest-first list, ranking alone is that ranking, and with
 * neither every university is listed in QS World order with unranked ones last.
 */
export function computeStacked(budget: BudgetLens | null, ranking: RankingLens | null, entries: readonly ListEntry[], ctx: BucketContext, limit = 10): BucketItem[] {
  if (budget && !ranking) return computeBucket(budget, entries, ctx, limit);
  if (!budget && ranking) return computeBucket(ranking, entries, ctx, limit);
  if (!budget) {
    return [...entries]
      .sort((a, b) => qsOf(a) - qsOf(b) || byName(a, b))
      .slice(0, limit)
      .map((entry, i) => ({ entry, rank: i + 1, reason: entry.info?.qsWorld != null ? `QS World #${entry.info.qsWorld}` : 'Not ranked by QS World' }));
  }
  const inTier = tierBucket([...entries], budget);
  const from = new Map(inTier.map((x) => [x.entry.uniId, x.reason]));
  const ranked = computeBucket(ranking!, inTier.map((x) => x.entry), ctx, Infinity);
  return ranked.slice(0, limit).map((x, i) => ({ ...x, rank: i + 1, reason: `${x.reason} · ${from.get(x.entry.uniId)}` }));
}
