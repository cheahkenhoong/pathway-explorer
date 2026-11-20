import { describe, expect, it } from 'vitest';
import { isDegreeOrAbove, needsCreditTransferNotice, priorUniversity } from './creditTransfer';
import { createPathway, pathwayReducer } from './store';

/** SPM -> Foundation (at `foundationUni`) -> returns the pathway and the Foundation's tree id. */
function withFoundation(foundationUni: string | null) {
  let p = createPathway('spm');
  p = pathwayReducer(p, { type: 'ADD_CHILD', parentId: p.rootId, graphNodeId: 'foundation-engineering', edgeId: 'e-spm-foundation-engineering', initialInstitutionId: foundationUni });
  return { p, foundationId: p.nodes[p.rootId].childrenIds[0] };
}

describe('isDegreeOrAbove', () => {
  it('covers degree, master and PhD, local and overseas, and the degree stages of transfer pathways', () => {
    for (const id of ['degree-business', 'master-law', 'phd-ai', 'uk-degree-compsci', 'au-master-business', 'uk-phd-law', 'master-clinical-psych', 'transfer-GT-A001-local', 'transfer-GT-A001-award']) expect(isDegreeOrAbove(id)).toBe(true);
  });
  it('does not cover earlier stages', () => {
    for (const id of ['spm', 'foundation-engineering', 'diploma-business', 'a_level', 'uk-foundation-arts-track', 'transfer-GT-A001-preu', 'inst-sunway']) expect(isDegreeOrAbove(id)).toBe(false);
  });
});

describe('needsCreditTransferNotice', () => {
  it('is true for a degree at a different university from the Foundation before it', () => {
    const { p, foundationId } = withFoundation('inst-sunway');
    expect(needsCreditTransferNotice(p, foundationId, 'degree-engineering', { kind: 'real', key: 'inst-monash' })).toBe(true);
    expect(needsCreditTransferNotice(p, foundationId, 'master-engineering', { kind: 'custom', key: 'Some Other College' })).toBe(true);
  });

  it('is false at the same university, for earlier stages, and while either university is not chosen yet', () => {
    const { p, foundationId } = withFoundation('inst-sunway');
    expect(needsCreditTransferNotice(p, foundationId, 'degree-engineering', { kind: 'real', key: 'inst-sunway' })).toBe(false);
    expect(needsCreditTransferNotice(p, foundationId, 'diploma-engineering', { kind: 'real', key: 'inst-monash' })).toBe(false);
    expect(needsCreditTransferNotice(p, foundationId, 'degree-engineering', null)).toBe(false);
    const none = withFoundation(null);
    expect(needsCreditTransferNotice(none.p, none.foundationId, 'degree-engineering', { kind: 'real', key: 'inst-monash' })).toBe(false);
  });

  it('looks back past a stage with no university to the nearest one that has one, and treats a built transfer as its target', () => {
    const { p, foundationId } = withFoundation('inst-sunway');
    let q = pathwayReducer(p, { type: 'ADD_CHILD', parentId: foundationId, graphNodeId: 'degree-engineering', edgeId: 'e-foundation-engineering-degree-engineering', childId: 'deg' });
    expect(priorUniversity(q, 'deg')).toEqual({ kind: 'real', key: 'inst-sunway' });
    q = pathwayReducer(q, { type: 'SET_INSTITUTION', pathwayTreeNodeId: 'deg', institutionId: 'inst-sunway' });
    q = pathwayReducer(q, { type: 'ADD_TRANSFER', parentId: 'deg', childId: 'tr', transfer: { origin: 'custom', targetInstitutionId: 'inst-southampton', targetCountry: 'UK', yearsAbroad: 2 } });
    expect(priorUniversity(q, 'tr')).toEqual({ kind: 'real', key: 'inst-southampton' });
    expect(needsCreditTransferNotice(q, 'deg', 'degree-engineering', { kind: 'real', key: 'inst-southampton' })).toBe(true);
  });
});
