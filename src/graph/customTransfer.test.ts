import { describe, expect, it } from 'vitest';
import type { Edge, GraphNode } from '../types/graph';
import { buildIndex } from './traversal';
import { createPathway, pathwayReducer } from './store';
import { mergeSyntheticTransfers } from './syntheticTransfers';

const node = (id: string, overrides: Partial<GraphNode> = {}): GraphNode => ({ id, type: 'programme', name: id, countryOrigin: 'MY', countryDestination: 'MY', ...overrides });
const edge = (id: string, from: string, to: string, extra: Partial<Edge> = {}): Edge => ({ id, from, to, kind: 'OPTIONAL', validity: 'VALID', ...extra });

function setup() {
  const index = buildIndex({
    nodes: {
      'degree-business': node('degree-business', { field: 'business' }),
      'uk-degree-business': node('uk-degree-business', { field: 'business', countryDestination: 'UK' }),
      'inst-home': node('inst-home', { type: 'institution' }),
      'uk-inst-bristol': node('uk-inst-bristol', { type: 'institution', countryDestination: 'UK' }),
    },
    edges: [
      edge('e-home', 'degree-business', 'inst-home', { offeringCostMYR: 90000, offeringDurationMonths: 36 }),
      edge('e-uk', 'uk-degree-business', 'uk-inst-bristol', { offeringCostMYR: 240000, offeringDurationMonths: 36, offeringScholarshipPct: 20 }),
    ],
  });
  let p = createPathway('spm');
  p = pathwayReducer(p, { type: 'ADD_CHILD', parentId: p.rootId, graphNodeId: 'degree-business', edgeId: null, childId: 'deg' });
  p = pathwayReducer(p, { type: 'SET_INSTITUTION', pathwayTreeNodeId: 'deg', institutionId: 'inst-home' });
  p = pathwayReducer(p, { type: 'ADD_TRANSFER', parentId: 'deg', childId: 'tr', transfer: { origin: 'custom', targetInstitutionId: 'uk-inst-bristol', targetCountry: 'UK', yearsAbroad: 2 } });
  return { index, p };
}

describe('a student-built transfer', () => {
  it("carries the target university's tuition scholarship on its synthetic edge, so the card and Cost Summary can apply it", () => {
    const { index, p } = setup();
    const merged = mergeSyntheticTransfers(p, index);
    expect(merged.graph.edges.find((e) => e.id === 'synth-edge-tr')?.offeringScholarshipPct).toBe(20);
  });
});

describe('SET_TRANSFER', () => {
  it('replaces a custom transfer (a new split and university) and keeps the node', () => {
    const { p } = setup();
    const q = pathwayReducer(p, { type: 'SET_TRANSFER', pathwayTreeNodeId: 'tr', transfer: { origin: 'custom', targetInstitutionId: 'uk-inst-x', targetCountry: 'UK', yearsAbroad: 1 } });
    expect(q.nodes.tr.transfer).toEqual({ origin: 'custom', targetInstitutionId: 'uk-inst-x', targetCountry: 'UK', yearsAbroad: 1 });
    expect(q.nodes.tr.graphNodeId).toBe(p.nodes.tr.graphNodeId);
  });

  it('drops the stages after it when the country changes, but keeps them when only the university changes', () => {
    const { p } = setup();
    const withNext = pathwayReducer(p, { type: 'ADD_CHILD', parentId: 'tr', graphNodeId: 'uk-master-business', edgeId: null, childId: 'm1' });
    expect(withNext.nodes.m1).toBeDefined();
    const sameCountry = pathwayReducer(withNext, { type: 'SET_TRANSFER', pathwayTreeNodeId: 'tr', transfer: { origin: 'custom', targetInstitutionId: 'uk-inst-x', targetCountry: 'UK', yearsAbroad: 2 } });
    expect(sameCountry.nodes.m1).toBeDefined();
    const otherCountry = pathwayReducer(withNext, { type: 'SET_TRANSFER', pathwayTreeNodeId: 'tr', transfer: { origin: 'custom', targetInstitutionId: 'au-inst-x', targetCountry: 'AU', yearsAbroad: 2 } });
    expect(otherCountry.nodes.m1).toBeUndefined();
    expect(otherCountry.nodes.tr.childrenIds).toEqual([]);
  });

  it('leaves official twinning transfers and ordinary nodes alone', () => {
    const { p } = setup();
    const official = pathwayReducer(p, { type: 'SET_TRANSFER', pathwayTreeNodeId: 'tr', transfer: { origin: 'official', targetInstitutionId: 'uk-inst-bristol', targetCountry: 'UK', yearsAbroad: 2 } });
    const asOfficial = { ...official, nodes: { ...official.nodes, tr: { ...official.nodes.tr, transfer: { origin: 'official' as const, targetInstitutionId: 'uk-inst-bristol', targetCountry: 'UK' as const, yearsAbroad: 2 } } } };
    expect(pathwayReducer(asOfficial, { type: 'SET_TRANSFER', pathwayTreeNodeId: 'tr', transfer: { origin: 'custom', targetInstitutionId: 'uk-inst-x', targetCountry: 'UK', yearsAbroad: 1 } })).toBe(asOfficial);
    expect(pathwayReducer(p, { type: 'SET_TRANSFER', pathwayTreeNodeId: 'deg', transfer: { origin: 'custom', targetInstitutionId: 'uk-inst-x', targetCountry: 'UK', yearsAbroad: 1 } })).toBe(p);
  });
});
