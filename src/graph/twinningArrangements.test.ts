import { describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { buildIndex } from './traversal';
import { createPathway, pathwayReducer } from './store';
import { mergeSyntheticTransfers } from './syntheticTransfers';
import { FIELD_CATALOG } from './fieldCatalog';
import { TWINNING_PARTNERS, homeCampusFor, isTwinningPair, officialChildrenToRemove, planTwinningChange, selectedTwinningKey, splitsForPair, transferSpecFor, twinningOptionsFor, twinningSummaryFor } from './twinningArrangements';
import { buildCandidateIndex } from './recommendCandidates';
import { groupByUniversity } from '../engines/fieldRoutesView';
import type { TwinningOption } from './twinningArrangements';

const index = buildIndex(graph);
const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const myIds = Object.keys(TWINNING_PARTNERS);
const offeredFields = (myId: string) => FIELD_CATALOG.filter((f) => (index.outgoing[`degree-${f.id}`] ?? []).some((e) => e.to === myId && e.offeringCostMYR !== undefined && e.offeringDurationMonths !== undefined));
const allOptions: TwinningOption[] = myIds.flatMap((id) => offeredFields(id).flatMap((f) => twinningOptionsFor(index, id, f.id)));

describe('the partner table', () => {
  it('names only real Malaysian universities and real UK and Australian partners', () => {
    for (const [myId, set] of Object.entries(TWINNING_PARTNERS)) {
      expect(index.graph.nodes[myId]?.type, myId).toBe('institution');
      for (const name of set.uk) expect(index.graph.nodes[`uk-inst-${slug(name)}`], name).toBeDefined();
      for (const name of set.au) expect(index.graph.nodes[`au-inst-${slug(name)}`], name).toBeDefined();
    }
  });
  it('covers private colleges and overseas branch campuses, not the public universities', () => {
    expect(myIds.length).toBeGreaterThanOrEqual(15);
    for (const publicUni of ['inst-um', 'inst-ukm', 'inst-usm', 'inst-upm', 'inst-utm']) expect(myIds).not.toContain(publicUni);
  });
});

describe('twinningOptionsFor', () => {
  it('gives every configured university options for nearly every field it teaches', () => {
    for (const myId of myIds) {
      const fields = offeredFields(myId);
      const withOptions = fields.filter((f) => twinningOptionsFor(index, myId, f.id).length > 0);
      expect(withOptions.length / fields.length, myId).toBeGreaterThanOrEqual(0.8);
    }
  });

  it('is plentiful enough to be found: well over a thousand options across the table', () => {
    expect(allOptions.length).toBeGreaterThan(1000);
  });

  it('only offers splits that fit the Malaysian programme and the partner, and the target really teaches the field', () => {
    for (const o of allOptions) {
      const mine = index.outgoing[`degree-${o.fieldId}`].find((e) => e.to === o.myInstitutionId)!;
      const target = index.outgoing[`${o.targetCountry.toLowerCase()}-degree-${o.fieldId}`].find((e) => e.to === o.targetInstitutionId)!;
      expect(target.offeringCostMYR).toBeGreaterThan(0);
      expect(o.localYears + o.yearsAbroad).toBe(Math.round(mine.offeringDurationMonths! / 12));
      expect(o.yearsAbroad).toBeLessThanOrEqual(target.offeringDurationMonths! / 12);
      expect(o.localYears).toBeGreaterThanOrEqual(1);
      expect(o.label).toBe(`${o.localYears}+${o.yearsAbroad}`);
      expect(o.totalMYR).toBeGreaterThan(0);
      expect(o.verified).toBe(false);
    }
  });

  it('uses every kind of split: 1+2, 2+1, 2+2, 1+3, 3+1, 2+3 and 3+2', () => {
    const labels = new Set(allOptions.map((o) => o.label));
    for (const label of ['1+2', '2+1', '2+2', '1+3', '3+1', '2+3', '3+2']) expect(labels, label).toContain(label);
  });

  it('keeps 2+3 and 3+2 to the five-year programmes (medicine, dentistry, veterinary)', () => {
    const fiveYear = new Set(['medicine', 'dentistry', 'vetmed']);
    for (const o of allOptions.filter((x) => x.label === '2+3' || x.label === '3+2')) expect(fiveYear.has(o.fieldId), o.key).toBe(true);
    expect(allOptions.some((o) => o.fieldId === 'medicine' && o.label === '2+3')).toBe(true);
  });

  it('is deterministic, with unique keys, UK first then Australia, cheapest first within a country', () => {
    const a = twinningOptionsFor(index, 'inst-taylors', 'compsci');
    expect(twinningOptionsFor(index, 'inst-taylors', 'compsci')).toEqual(a);
    expect(new Set(a.map((o) => o.key)).size).toBe(a.length);
    const countries = a.map((o) => o.targetCountry);
    expect(countries).toEqual([...countries].sort((x, y) => (x === y ? 0 : x === 'UK' ? -1 : 1)));
    for (const c of ['UK', 'AU'] as const) {
      const costs = a.filter((o) => o.targetCountry === c).map((o) => o.totalMYR);
      expect(costs).toEqual([...costs].sort((x, y) => x - y));
    }
  });

  it('gives a branch campus every split to its home campus, including the existing Southampton 2+2 in engineering', () => {
    const southampton = twinningOptionsFor(index, 'inst-southampton', 'engineering');
    const home = southampton.filter((o) => o.targetInstitutionId === 'uk-inst-university-of-southampton');
    expect(home.map((o) => o.label).sort()).toEqual(['1+3', '2+2', '3+1']);
    // Other UK universities are offered too, with one or two splits each.
    const others = southampton.filter((o) => o.targetInstitutionId !== 'uk-inst-university-of-southampton');
    expect(others.length).toBeGreaterThan(0);
    for (const o of others) expect(others.filter((x) => x.targetInstitutionId === o.targetInstitutionId).length).toBeLessThanOrEqual(2);
    expect(twinningOptionsFor(index, 'inst-monash', 'compsci').every((o) => o.targetCountry === 'AU')).toBe(true);
  });

  it('is empty for a university with no partners or a field it does not teach', () => {
    expect(twinningOptionsFor(index, 'inst-um', 'compsci')).toEqual([]);
    expect(twinningOptionsFor(index, 'inst-taylors', 'zoology')).toEqual([]);
  });

  it('summarises for the university list', () => {
    const s = twinningSummaryFor(index, 'inst-taylors', 'compsci');
    expect(s.count).toBe(twinningOptionsFor(index, 'inst-taylors', 'compsci').length);
    expect(s.countries).toEqual(['UK', 'AU']);
    expect(s.labels.length).toBeGreaterThan(0);
  });
});

describe('picking an option', () => {
  const option = twinningOptionsFor(index, 'inst-taylors', 'compsci')[0];

  function withDegree() {
    const p = createPathway('spm');
    const a = pathwayReducer(p, { type: 'ADD_CHILD', parentId: p.rootId, graphNodeId: 'degree-compsci', edgeId: 'e-spm-degree-compsci' });
    const topId = a.nodes[a.rootId].childrenIds[0];
    return { pathway: pathwayReducer(a, { type: 'SET_INSTITUTION', pathwayTreeNodeId: topId, institutionId: 'inst-taylors' }), topId };
  }

  it('turns into an official, real-rate transfer spec', () => {
    expect(transferSpecFor(option)).toEqual({ origin: 'official', targetInstitutionId: option.targetInstitutionId, targetCountry: option.targetCountry, yearsAbroad: option.yearsAbroad, costBasis: 'real-rate' });
  });

  it('adds the transfer, replaces a different one, does nothing for the same one, and clears', () => {
    const { pathway, topId } = withDegree();
    const spec = transferSpecFor(option);
    const first = planTwinningChange(pathway, topId, spec);
    expect(first).toEqual({ ok: true, removeChildIds: [], add: spec });
    const withTwin = pathwayReducer(pathway, { type: 'ADD_TRANSFER', parentId: topId, transfer: spec, childId: 'twin1' });
    expect(planTwinningChange(withTwin, topId, spec)).toEqual({ ok: true, removeChildIds: [], add: null });
    const other = twinningOptionsFor(index, 'inst-taylors', 'compsci')[3];
    expect(planTwinningChange(withTwin, topId, transferSpecFor(other))).toEqual({ ok: true, removeChildIds: ['twin1'], add: transferSpecFor(other) });
    expect(planTwinningChange(withTwin, topId, null)).toEqual({ ok: true, removeChildIds: ['twin1'], add: null });
    expect(selectedTwinningKey(twinningOptionsFor(index, 'inst-taylors', 'compsci'), withTwin.nodes['twin1'].transfer)).toBe(option.key);
  });

  it('refuses when the degree already has an ordinary next stage', () => {
    const { pathway, topId } = withDegree();
    const master = index.outgoing['degree-compsci'].find((e) => e.to.startsWith('master-'));
    if (!master) return;
    const withNext = pathwayReducer(pathway, { type: 'ADD_CHILD', parentId: topId, graphNodeId: master.to, edgeId: master.id });
    expect(planTwinningChange(withNext, topId, transferSpecFor(option))).toEqual({ ok: false, reason: 'has-next-stage' });
  });

  it('keeps a picked twin when the same university is selected again, and drops it when the university changes or is cleared', () => {
    const { pathway, topId } = withDegree();
    const withTwin = pathwayReducer(pathway, { type: 'ADD_TRANSFER', parentId: topId, transfer: transferSpecFor(option), childId: 'twin1' });
    expect(officialChildrenToRemove(withTwin, topId, 'inst-taylors', null)).toEqual([]);
    expect(officialChildrenToRemove(withTwin, topId, 'inst-sunway', null)).toEqual(['twin1']);
    expect(officialChildrenToRemove(withTwin, topId, null, null)).toEqual(['twin1']);
  });

  it('prices a picked twin at each side\'s own rate, unlike the Southampton package arrangement', () => {
    const { pathway, topId } = withDegree();
    const withTwin = pathwayReducer(pathway, { type: 'ADD_TRANSFER', parentId: topId, transfer: transferSpecFor(option), childId: 'twin1' });
    const merged = mergeSyntheticTransfers(withTwin, index);
    const synth = merged.graph.nodes[withTwin.nodes['twin1'].graphNodeId];
    expect(synth.transferMeta?.origin).toBe('official');
    expect(synth.transferMeta?.costBasis).toBe('real-rate');
    // The whole-programme estimate on the option equals what the card shows: local phase cost + abroad phase cost.
    const mine = index.outgoing['degree-compsci'].find((e) => e.to === 'inst-taylors')!;
    const localCost = Math.round((mine.offeringCostMYR! / (mine.offeringDurationMonths! / 12)) * option.localYears);
    expect(synth.cost!.minMYR + localCost).toBeCloseTo(option.totalMYR, -1);
  });
});

describe('Find your field of study uses the same arrangements', () => {
  const build = (fieldId: string) => buildCandidateIndex({ index, fieldId, rootNodeId: 'spm', resultsByLevel: {} as never, aggregateResultsByLevel: {} as never }).candidates;
  const transfers = (fieldId: string) => build(fieldId).filter((c) => c.intent === 'transfer');

  it('scores a listed twinning pair 3 with its own note', () => {
    const listed = transfers('compsci').filter((c) => isTwinningPair(c.stages.find((s) => s.location === 'MY')!.providerId, c.finalUniId));
    expect(listed.length).toBeGreaterThan(0);
    for (const c of listed) {
      expect(c.partnerScore).toBeGreaterThanOrEqual(3);
    }
    expect(listed.some((c) => c.partnerNote === 'Twinning partner')).toBe(true);
  });

  it('only uses splits the course box offers for a listed pair', () => {
    for (const c of transfers('compsci')) {
      const home = c.stages.find((s) => s.location === 'MY' && s.kind === 'degree')!;
      if (!isTwinningPair(home.providerId, c.finalUniId)) continue;
      const mine = index.outgoing['degree-compsci'].find((e) => e.to === home.providerId)!;
      const target = index.outgoing[`${c.dest.toLowerCase()}-degree-compsci`].find((e) => e.to === c.finalUniId)!;
      const allowed = splitsForPair(home.providerId, c.finalUniId, 'compsci', mine.offeringDurationMonths!, target.offeringDurationMonths!).map(([l, a]) => `${l}+${a}`);
      expect(allowed, c.id).toContain(`${c.split!.localYears}+${c.split!.abroadYears}`);
    }
  });

  it('shows 2+2, 1+3 and 3+1 for engineering, and 2+3 / 3+2 for medicine', () => {
    const eng = new Set(transfers('engineering').map((c) => `${c.split!.localYears}+${c.split!.abroadYears}`));
    expect([...eng].some((l) => l === '1+3' || l === '3+1')).toBe(true);
    expect(eng.has('2+2')).toBe(true);
    const med = new Set(transfers('medicine').map((c) => `${c.split!.localYears}+${c.split!.abroadYears}`));
    expect([...med].some((l) => l === '2+3' || l === '3+2')).toBe(true);
  });
});

describe('home campus of an overseas university', () => {
  it('finds the Malaysian branch campus of the universities that have one', () => {
    expect(homeCampusFor('au-inst-monash-university')).toBe('inst-monash');
    expect(homeCampusFor('uk-inst-university-of-nottingham')).toBe('inst-nottingham');
    expect(homeCampusFor('uk-inst-university-of-sunderland')).toBeNull();
  });
});

describe('a university card puts its own Malaysian campus first', () => {
  it('lists Monash Malaysia ahead of other colleges for Monash', () => {
    const ci = buildCandidateIndex({ index, fieldId: 'compsci', rootNodeId: 'spm', resultsByLevel: {} as never, aggregateResultsByLevel: {} as never });
    const routes = ci.candidates.filter((c) => c.finalUniId === 'au-inst-monash-university').map((candidate) => ({ candidate }) as never);
    const group = groupByUniversity(routes, 'popular', { uni: ci.uni });
    expect(group).toHaveLength(1);
    expect(group[0].homeCampusKey).toBe('inst-monash');
    expect(group[0].partners[0].key).toBe('inst-monash');
  });
});
