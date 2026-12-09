import { describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { buildIndex } from '../graph/traversal';
import { buildCandidateIndex, degreeProvidersFor } from '../graph/recommendCandidates';
import { BUDGET_BANDS, RANK_LIMITS, filterByBudget, filterByRank, routeCostMYR, FIELD_PAGE_SIZE, FIELD_STYLE_ORDER, countByDest, filterByDest, groupByUniversity, groupRange, pageWindow, universityCounts, paginate, partnerOf, routesByStyle, sortRoutes, styleEmptyReason, shapeOf } from './fieldRoutesView';
import { routeStyleOf } from './recommendReportView';
import { isPopularUni } from '../data/readyMadeMock';

const index = buildIndex(graph);
const build = (fieldId: string, root: string) => buildCandidateIndex({ index, fieldId, rootNodeId: root, resultsByLevel: {} as never, aggregateResultsByLevel: {} as never });

/** Fields only the UK and/or Australia teach (no Malaysian programme), added to test the search. */
const OVERSEAS_ONLY: Record<string, { UK: boolean; AU: boolean }> = {
  zoology: { UK: true, AU: true },
  forensic: { UK: true, AU: true },
  marine_bio: { UK: true, AU: true },
  env_sci: { UK: true, AU: true },
  neuroscience: { UK: true, AU: true },
  genetics: { UK: true, AU: true },
  astrophysics: { UK: true, AU: true },
  geology: { UK: true, AU: true },
  sports_sci: { UK: true, AU: true },
  conservation: { UK: true, AU: true },
  criminology: { UK: true, AU: true },
  aerospace: { UK: true, AU: true },
  paramedic: { UK: true, AU: true },
  agri_sci: { UK: true, AU: true },
  speech_path: { UK: false, AU: true },
  mining_eng: { UK: false, AU: true },
};

describe('overseas-only fields', () => {
  it.each(Object.entries(OVERSEAS_ONLY))('%s is taught overseas and not in Malaysia', (id, where) => {
    expect(degreeProvidersFor(index, 'MY', id)).toHaveLength(0);
    expect(degreeProvidersFor(index, 'UK', id).length > 0).toBe(where.UK);
    expect(degreeProvidersFor(index, 'AU', id).length > 0).toBe(where.AU);
  });

  it('has at least a handful of universities per country that teaches it', () => {
    for (const [id, where] of Object.entries(OVERSEAS_ONLY)) {
      if (where.UK) expect(degreeProvidersFor(index, 'UK', id).length).toBeGreaterThanOrEqual(10);
      if (where.AU) expect(degreeProvidersFor(index, 'AU', id).length).toBeGreaterThanOrEqual(8);
    }
  });
});

describe('field routes view', () => {
  const cands = build('zoology', 'spm');
  const spm = routesByStyle(cands.candidates);
  const env = { uni: cands.uni };

  it('splits routes by how they start, and from SPM a field not taught in Malaysia has no "all in Malaysia" option', () => {
    expect(spm.local).toHaveLength(0);
    expect(spm['local-predegree'].length).toBeGreaterThan(0);
    expect(spm.overseas.length).toBeGreaterThan(0);
    for (const style of FIELD_STYLE_ORDER) for (const r of spm[style]) expect(routeStyleOf(r.candidate)).toBe(style);
  });

  it('counts a style\'s routes by country and can narrow to one', () => {
    const counts = countByDest(spm['local-predegree']);
    expect(counts.MY).toBe(0);
    expect(counts.UK + counts.AU).toBe(spm['local-predegree'].length);
    expect(filterByDest(spm['local-predegree'], 'UK')).toHaveLength(counts.UK);
    expect(filterByDest(spm['local-predegree'], 'all')).toHaveLength(spm['local-predegree'].length);
  });

  it('sorts by fees, by length, or by popular university', () => {
    const cost = (r: (typeof spm.overseas)[number]) => r.candidate.netMYR ?? r.candidate.grossMYR;
    const byCost = sortRoutes(spm['local-predegree'], 'cost', env).map(cost);
    expect(byCost).toEqual([...byCost].sort((a, b) => a - b));
    const years = sortRoutes(spm['local-predegree'], 'years', env).map((r) => r.candidate.totalYears);
    expect(years).toEqual([...years].sort((a, b) => a - b));
    // Popular: the universities students most often pick (the editorial list) come before all the others.
    const popular = sortRoutes(spm['local-predegree'], 'popular', env);
    const flags = popular.map((r) => isPopularUni(r.candidate.dest, r.candidate.finalUniName));
    expect(flags.some(Boolean)).toBe(true);
    expect(flags.some((f) => !f)).toBe(true);
    expect(flags).toEqual([...flags].sort((x, y) => Number(y) - Number(x)));
  });

  it('does not change the order of the routes it is given', () => {
    const before = spm.overseas.map((r) => r.candidate.id);
    sortRoutes(spm.overseas, 'years', env);
    expect(spm.overseas.map((r) => r.candidate.id)).toEqual(before);
  });

  it('offers only straight-overseas routes from a Pre-U start, since there is no Malaysian degree to bridge from', () => {
    const aLevel = routesByStyle(build('zoology', 'a_level').candidates);
    expect(aLevel.overseas.length).toBeGreaterThan(0);
    expect(aLevel['local-predegree']).toHaveLength(0);
    expect(aLevel['local-transfer']).toHaveLength(0);
    expect(aLevel.local).toHaveLength(0);
  });

  it('explains an empty option', () => {
    const providers = { MY: 0, UK: 12, AU: 9 };
    expect(styleEmptyReason('overseas', 4, providers)).toBeNull();
    expect(styleEmptyReason('local', 0, providers)).toBe('not-offered');
    expect(styleEmptyReason('local-transfer', 0, providers)).toBe('no-route');
    expect(styleEmptyReason('overseas', 0, { MY: 5, UK: 0, AU: 0 })).toBe('not-offered');
  });
});

describe('paging', () => {
  const items = Array.from({ length: 25 }, (_, i) => i + 1);
  it('shows ten a page and says which', () => {
    expect(FIELD_PAGE_SIZE).toBe(10);
    const p1 = paginate(items, 1);
    expect(p1).toMatchObject({ items: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], page: 1, pages: 3, from: 1, to: 10, total: 25 });
    expect(paginate(items, 3)).toMatchObject({ items: [21, 22, 23, 24, 25], from: 21, to: 25 });
  });
  it('clamps a page number into range and copes with an empty list', () => {
    expect(paginate(items, 99).page).toBe(3);
    expect(paginate(items, 0).page).toBe(1);
    expect(paginate([], 1)).toMatchObject({ items: [], pages: 1, from: 0, to: 0, total: 0 });
  });
  it('lists the page numbers around the current page', () => {
    expect(pageWindow(1, 3)).toEqual([1, 2, 3]);
    expect(pageWindow(1, 10)).toEqual([1, 2, '…', 10]);
    expect(pageWindow(5, 10)).toEqual([1, '…', 4, 5, 6, '…', 10]);
    expect(pageWindow(10, 10)).toEqual([1, '…', 9, 10]);
    expect(pageWindow(3, 5)).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('one card per university', () => {
  const cands = build('compsci', 'spm');
  const env = { uni: cands.uni };
  const preDegree = routesByStyle(cands.candidates)['local-predegree'];
  const groups = groupByUniversity(preDegree, 'cost', env);

  it('collapses many routes into one group per graduating university', () => {
    expect(groups.length).toBeLessThan(preDegree.length / 3);
    expect(new Set(groups.map((g) => g.uniId)).size).toBe(groups.length);
    // Different kinds of route to the same university share its card.
    expect(groups.some((g) => new Set(g.routes.map((r) => shapeOf(r.candidate))).size > 1)).toBe(true);
    expect(groups.reduce((n, g) => n + g.routes.length, 0)).toBe(preDegree.length);
    for (const g of groups) for (const r of g.routes) expect(r.candidate.finalUniId).toBe(g.uniId);
  });

  it('orders the universities by their best route, so sorting by fees gives different universities, not repeats', () => {
    const best = groups.map((g) => g.routes[0].candidate.netMYR ?? g.routes[0].candidate.grossMYR);
    expect(best).toEqual([...best].sort((a, b) => a - b));
    for (const g of groups) {
      const costs = g.routes.map((r) => r.candidate.netMYR ?? r.candidate.grossMYR);
      expect(costs).toEqual([...costs].sort((a, b) => a - b));
    }
  });

  it('re-picks each university\'s best route for the chosen sort', () => {
    const byYears = groupByUniversity(preDegree, 'years', env);
    for (const g of byYears) {
      const years = g.routes.map((r) => r.candidate.totalYears);
      expect(years).toEqual([...years].sort((a, b) => a - b));
    }
    const lead = byYears[0].routes[0].candidate.totalYears;
    expect(byYears.every((g) => g.routes[0].candidate.totalYears >= lead)).toBe(true);
  });

  it('groups a university\'s routes by the Malaysian college they start at', () => {
    const multi = groups.find((g) => g.partners.length > 1);
    expect(multi).toBeDefined();
    for (const g of groups) {
      expect(g.partners.reduce((n, p) => n + p.routes.length, 0)).toBe(g.routes.length);
      for (const p of g.partners) for (const r of p.routes) expect(partnerOf(r.candidate)?.id ?? 'direct').toBe(p.key);
      expect(new Set(g.partners.map((p) => p.key)).size).toBe(g.partners.length);
    }
  });

  it('lists a move from a university abroad after the ways that start in Malaysia', () => {
    const withMoves = buildCandidateIndex({ index, fieldId: 'business', rootNodeId: 'spm', resultsByLevel: {} as never, aggregateResultsByLevel: {} as never, includeUpgrades: true });
    const env = { uni: withMoves.uni };
    const mixed = groupByUniversity([...Object.values(routesByStyle(withMoves.candidates)).flat()], 'popular', env).filter((g) => g.partners.some((p) => p.abroad));
    expect(mixed.length).toBeGreaterThan(0);
    for (const g of mixed) {
      const firstAbroad = g.partners.findIndex((p) => p.abroad);
      expect(g.partners.slice(firstAbroad).every((p) => p.abroad), g.uniName).toBe(true);
    }
  });

  it('knows a straight-overseas route has no Malaysian college, and reports a university\'s cheapest fee and shortest time', () => {
    const overseas = routesByStyle(cands.candidates).overseas;
    // (A transfer between two universities abroad names the one it comes from.)
    expect(overseas.filter((r) => !r.candidate.split).every((r) => partnerOf(r.candidate) === null)).toBe(true);
    const g = groups[0];
    const range = groupRange(g);
    expect(range.fromCostMYR).toBe(Math.min(...g.routes.map((r) => r.candidate.netMYR ?? r.candidate.grossMYR)));
    expect(range.fromYears).toBe(Math.min(...g.routes.map((r) => r.candidate.totalYears)));
  });

  it('counts universities, not routes, in all and per country', () => {
    const counts = universityCounts(preDegree);
    expect(counts.total).toBe(new Set(groups.map((g) => g.uniId)).size);
    expect(counts.byDest.MY).toBe(0);
    expect(counts.byDest.UK + counts.byDest.AU).toBe(counts.total);
    expect(counts.total).toBeLessThan(preDegree.length);
  });
});

describe('budget and ranking filters', () => {
  const cands = build('compsci', 'spm');
  const routes = Object.values(routesByStyle(cands.candidates)).flat();

  it('budget bands cover every route exactly once', () => {
    const per = BUDGET_BANDS.map((b) => filterByBudget(routes, b));
    expect(per.reduce((n, r) => n + r.length, 0)).toBe(routes.length);
    for (const [i, b] of BUDGET_BANDS.entries()) expect(per[i].every((r) => routeCostMYR(r) >= b.min && routeCostMYR(r) < b.max)).toBe(true);
    expect(filterByBudget(routes, null)).toHaveLength(routes.length);
  });

  it('ranking keeps only universities inside the QS top N, and top 100 is within top 200', () => {
    const uni = cands.uni;
    const t100 = filterByRank(routes, 100, uni);
    const t300 = filterByRank(routes, 200, uni);
    expect(t100.length).toBeLessThanOrEqual(t300.length);
    expect(t300.every((r) => (uni[r.candidate.finalUniId]?.qsWorld ?? Infinity) <= 200)).toBe(true);
    expect(filterByRank(routes, null, uni)).toHaveLength(routes.length);
    expect(RANK_LIMITS).toEqual([50, 100, 200, 500]);
  });
});
