import { describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { createPathway, pathwayReducer } from './store';
import {
  amountMYR,
  evaluateInstantWaivers,
  formatWaiverAmount,
  instantWaiverMYRAt,
  instantWaiverRulesFor,
  instantWaiverStudentFor,
  instantWaiverTotalMYR,
  institutionRegion,
} from './instantWaivers';
import type { InstantWaiverContext, InstantWaiverKind } from './instantWaivers';

const institutions = Object.values(graph.nodes).filter((n) => n.type === 'institution');
const foreign = institutions.filter((n) => institutionRegion(n.id) !== 'MY');
const baseCtx = (institutionId: string, over: Partial<InstantWaiverContext> = {}): InstantWaiverContext => ({
  institutionId,
  stageOk: true,
  fieldId: 'compsci',
  rootGraphNodeId: 'spm',
  originCountry: 'MY',
  ...over,
});

function share(kind: InstantWaiverKind, pool: typeof institutions): number {
  return pool.filter((n) => instantWaiverRulesFor(n.id).some((r) => r.kind === kind)).length / pool.length;
}

describe('instant waiver rules', () => {
  it('has institutions to work with', () => {
    expect(institutions.length).toBeGreaterThan(80);
    expect(foreign.length).toBeGreaterThan(50);
  });

  it('gives at least half of the universities each kind of waiver', () => {
    expect(share('early_bird', institutions)).toBeGreaterThanOrEqual(0.5);
    expect(share('field', institutions)).toBeGreaterThanOrEqual(0.5);
    expect(share('qualification', institutions)).toBeGreaterThanOrEqual(0.5);
    expect(share('country', foreign)).toBeGreaterThanOrEqual(0.5);
  });

  it('is the same every time (deterministic)', () => {
    const id = institutions[0].id;
    expect(JSON.stringify(instantWaiverRulesFor(id))).toBe(JSON.stringify(instantWaiverRulesFor(id)));
  });

  it('keeps amounts small: RM100-1,000 locally, £ / A$ abroad', () => {
    for (const n of institutions) {
      for (const r of instantWaiverRulesFor(n.id)) {
        const region = institutionRegion(n.id);
        expect(r.amount.currency).toBe(region === 'UK' ? 'GBP' : region === 'AU' ? 'AUD' : 'MYR');
        if (region === 'MY') expect(r.amount.value).toBeGreaterThanOrEqual(100);
        if (region === 'MY') expect(r.amount.value).toBeLessThanOrEqual(1000);
        expect(amountMYR(r.amount)).toBeLessThanOrEqual(3000);
      }
    }
  });

  it('only offers the country waiver at foreign universities', () => {
    for (const n of institutions.filter((i) => institutionRegion(i.id) === 'MY')) {
      expect(instantWaiverRulesFor(n.id).some((r) => r.kind === 'country')).toBe(false);
    }
  });

  it('formats amounts in the university currency and converts to an indicative RM', () => {
    expect(formatWaiverAmount({ value: 250, currency: 'GBP' })).toBe('£250');
    expect(formatWaiverAmount({ value: 300, currency: 'AUD' })).toBe('A$300');
    expect(formatWaiverAmount({ value: 500, currency: 'MYR' })).toBe('RM500');
    expect(amountMYR({ value: 100, currency: 'GBP' })).toBe(560);
    expect(amountMYR({ value: 100, currency: 'AUD' })).toBe(310);
  });
});

describe('instant waiver conditions', () => {
  // Find a university whose rules cover each kind, so the tests don't depend on one hard-coded name.
  const withKind = (kind: InstantWaiverKind, pool = institutions) => pool.find((n) => instantWaiverRulesFor(n.id).some((r) => r.kind === kind))!;

  it('early bird applies whenever the stage can carry waivers', () => {
    const uni = withKind('early_bird');
    const entry = evaluateInstantWaivers(baseCtx(uni.id)).find((e) => e.rule.kind === 'early_bird')!;
    expect(entry.applies).toBe(true);
    expect(evaluateInstantWaivers(baseCtx(uni.id, { stageOk: false })).every((e) => !e.applies)).toBe(true);
  });

  it('field waiver applies to STEM and not to a field outside its list', () => {
    const uni = withKind('field');
    const rule = instantWaiverRulesFor(uni.id).find((r) => r.kind === 'field')!;
    const stem = evaluateInstantWaivers(baseCtx(uni.id, { fieldId: 'engineering' })).find((e) => e.rule.kind === 'field')!;
    expect(stem.applies).toBe(true);
    expect(rule.fields).toContain('compsci');
    const law = evaluateInstantWaivers(baseCtx(uni.id, { fieldId: 'law' })).find((e) => e.rule.kind === 'field')!;
    expect(law.applies).toBe(false);
    expect(law.reason).toBeTruthy();
  });

  it('qualification waiver follows the starting qualification', () => {
    const uni = withKind('qualification');
    const rule = instantWaiverRulesFor(uni.id).find((r) => r.kind === 'qualification')!;
    const inList = rule.qualifications![0];
    expect(evaluateInstantWaivers(baseCtx(uni.id, { rootGraphNodeId: inList })).find((e) => e.rule.kind === 'qualification')!.applies).toBe(true);
    const out = evaluateInstantWaivers(baseCtx(uni.id, { rootGraphNodeId: 'spm' })).find((e) => e.rule.kind === 'qualification')!;
    expect(out.applies).toBe(false);
  });

  it('country waiver needs a Malaysian student and asks for the country when it is unknown', () => {
    const uni = withKind('country', foreign);
    const my = evaluateInstantWaivers(baseCtx(uni.id, { originCountry: 'MY' })).find((e) => e.rule.kind === 'country')!;
    const sg = evaluateInstantWaivers(baseCtx(uni.id, { originCountry: 'SG' })).find((e) => e.rule.kind === 'country')!;
    const unknown = evaluateInstantWaivers(baseCtx(uni.id, { originCountry: null })).find((e) => e.rule.kind === 'country')!;
    expect(my.applies).toBe(true);
    expect(sg.applies).toBe(false);
    expect(unknown.applies).toBe(false);
    expect(unknown.needsOrigin).toBe(true);
  });

  it('counts only the waivers that apply and were not switched off', () => {
    const uni = withKind('early_bird');
    const entries = evaluateInstantWaivers(baseCtx(uni.id));
    const total = instantWaiverTotalMYR(entries, []);
    const early = entries.find((e) => e.rule.kind === 'early_bird')!;
    expect(total).toBeGreaterThanOrEqual(early.amountMYR);
    expect(instantWaiverTotalMYR(entries, entries.map((e) => e.rule.id))).toBe(0);
  });
});

describe('instant waivers on a card', () => {
  it('is 0 until a university is chosen, and the opt-out reducer switches one off and back on', () => {
    const uni = institutions.find((n) => instantWaiverRulesFor(n.id).some((r) => r.kind === 'early_bird') && institutionRegion(n.id) === 'MY')!;
    const programme = Object.values(graph.nodes).find((n) => n.id.startsWith('degree-') && graph.edges.some((e) => e.from === n.id && e.to === uni.id))!;
    let pathway = createPathway('spm');
    pathway = pathwayReducer(pathway, { type: 'ADD_CHILD', parentId: pathway.rootId, graphNodeId: programme.id, edgeId: 'x' });
    const id = pathway.nodes[pathway.rootId].childrenIds[0];
    const student = instantWaiverStudentFor(pathway, 'MY');
    expect(instantWaiverMYRAt(programme, pathway.nodes[id].selectedInstitutionId, student, [])).toBe(0);

    pathway = pathwayReducer(pathway, { type: 'SET_INSTITUTION', pathwayTreeNodeId: id, institutionId: uni.id });
    const on = instantWaiverMYRAt(programme, uni.id, student, pathway.nodes[id].instantWaiverOptOuts);
    expect(on).toBeGreaterThan(0);

    const earlyId = `${uni.id}:early_bird`;
    pathway = pathwayReducer(pathway, { type: 'TOGGLE_INSTANT_WAIVER', pathwayTreeNodeId: id, waiverId: earlyId });
    expect(pathway.nodes[id].instantWaiverOptOuts).toEqual([earlyId]);
    expect(instantWaiverMYRAt(programme, uni.id, student, pathway.nodes[id].instantWaiverOptOuts)).toBeLessThan(on);
    pathway = pathwayReducer(pathway, { type: 'TOGGLE_INSTANT_WAIVER', pathwayTreeNodeId: id, waiverId: earlyId });
    expect(pathway.nodes[id].instantWaiverOptOuts).toEqual([]);
  });

  it('the line tick box switches every listed waiver off and back on', () => {
    let pathway = createPathway('spm');
    pathway = pathwayReducer(pathway, { type: 'ADD_CHILD', parentId: pathway.rootId, graphNodeId: 'foundation-compsci', edgeId: 'x' });
    const id = pathway.nodes[pathway.rootId].childrenIds[0];
    pathway = pathwayReducer(pathway, { type: 'SET_INSTANT_WAIVERS_ON', pathwayTreeNodeId: id, waiverIds: ['u:early_bird', 'u:field'], on: false });
    expect(pathway.nodes[id].instantWaiverOptOuts).toEqual(['u:early_bird', 'u:field']);
    pathway = pathwayReducer(pathway, { type: 'SET_INSTANT_WAIVERS_ON', pathwayTreeNodeId: id, waiverIds: ['u:early_bird', 'u:field'], on: true });
    expect(pathway.nodes[id].instantWaiverOptOuts).toEqual([]);
  });
});
