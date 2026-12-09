import { describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { buildIndex } from './traversal';
import { createPathway, pathwayReducer } from './store';
import { mergeSyntheticTransfers } from './syntheticTransfers';
import { computeChainSummary, stageFigures } from './summary';
import { buildSavedPathwaySnapshot } from './buildSavedPathwaySnapshot';

const base = buildIndex(graph);

describe('a pathway with a transfer', () => {
  let pathway = createPathway('a_level');
  pathway = pathwayReducer(pathway, { type: 'ADD_CHILD', parentId: pathway.rootId, graphNodeId: 'au-degree-business', edgeId: null, childId: 'first', initialInstitutionId: 'au-inst-rmit-university' });
  pathway = pathwayReducer(pathway, { type: 'ADD_TRANSFER', parentId: 'first', childId: 'moved', transfer: { origin: 'custom', targetInstitutionId: 'au-inst-university-of-melbourne', targetCountry: 'AU', yearsAbroad: 2 } });
  const index = mergeSyntheticTransfers(pathway, base);
  const full = index.graph.edges.find((e) => e.from === 'au-degree-business' && e.to === 'au-inst-rmit-university')!.offeringDurationMonths!;

  // The starting qualification is part of the chain's total too.
  const start = stageFigures(index, pathway.nodes[pathway.rootId]).maxMonths;
  it('counts the degree once, split between the two universities', () => {
    expect(computeChainSummary(pathway, index, 'moved', 0).totalDurationMonths.maxMonths).toBe(start + full);
  });
  it('names the university transferred to', () => {
    const snap = buildSavedPathwaySnapshot(pathway, index, 'moved', {}, {}, 'student', 'Pathway 1', null);
    expect(snap.stages.at(-1)!.universityName).toBe('University of Melbourne');
    expect(snap.totalDurationMonths.maxMonths).toBe(start + full);
  });
});
