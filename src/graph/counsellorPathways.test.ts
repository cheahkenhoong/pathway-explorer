import { describe, expect, it } from 'vitest';
import { createPathway, pathwayReducer } from './store';
import { chainStepsForLeaf } from './counsellorPathways';

function pathwayWithTransfer() {
  let pathway = createPathway('spm');
  pathway = pathwayReducer(pathway, { type: 'ADD_CHILD', parentId: pathway.rootId, graphNodeId: 'degree-engineering', edgeId: null, childId: 'ptn-a', initialInstitutionId: 'inst-sunway', initialCourseId: null });
  pathway = pathwayReducer(pathway, {
    type: 'ADD_TRANSFER',
    parentId: 'ptn-a',
    childId: 'ptn-b',
    transfer: { origin: 'custom', targetInstitutionId: 'inst-taylors', targetCountry: 'MY', yearsAbroad: 2 },
  });
  return pathway;
}

describe('chainStepsForLeaf', () => {
  it('lists each card after the starting card with its university', () => {
    let pathway = createPathway('spm');
    pathway = pathwayReducer(pathway, { type: 'ADD_CHILD', parentId: pathway.rootId, graphNodeId: 'foundation-psychology', edgeId: null, childId: 'ptn-a', initialInstitutionId: 'inst-sunway', initialCourseId: null });
    expect(chainStepsForLeaf(pathway, 'ptn-a')).toEqual([{ graphNodeId: 'foundation-psychology', institution: { kind: 'real', instId: 'inst-sunway' } }]);
  });

  it('marks a card with no university chosen as none, and carries a typed university name across', () => {
    let pathway = createPathway('spm');
    pathway = pathwayReducer(pathway, { type: 'ADD_CHILD', parentId: pathway.rootId, graphNodeId: 'foundation-psychology', edgeId: null, childId: 'ptn-a', initialInstitutionId: null, initialCourseId: null });
    expect(chainStepsForLeaf(pathway, 'ptn-a')[0].institution).toEqual({ kind: 'none' });
    pathway = pathwayReducer(pathway, { type: 'SET_CUSTOM_INSTITUTION', pathwayTreeNodeId: 'ptn-a', name: 'My College' });
    expect(chainStepsForLeaf(pathway, 'ptn-a')[0].institution).toEqual({ kind: 'custom', name: 'My College' });
  });

  it('folds a transfer card into the step before it instead of listing it as a step', () => {
    const steps = chainStepsForLeaf(pathwayWithTransfer(), 'ptn-b');
    expect(steps).toHaveLength(1);
    expect(steps[0].graphNodeId).toBe('degree-engineering');
    expect(steps[0].transfer).toEqual({ targetInstitutionId: 'inst-taylors', targetCountry: 'MY', yearsAbroad: 2 });
  });

  it('is empty for the starting card itself', () => {
    const pathway = createPathway('spm');
    expect(chainStepsForLeaf(pathway, pathway.rootId)).toEqual([]);
  });
});
