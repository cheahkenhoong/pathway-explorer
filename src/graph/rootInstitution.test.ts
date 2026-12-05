import { describe, expect, it } from 'vitest';
import { GENERIC_PREU_ROUTE_IDS } from './generateFieldGraph';
import { PREU_ROOTS_THAT_ASK, rootAsksInstitution, rootInstitutionState } from './rootInstitution';
import { createPathway, pathwayReducer } from './store';

const node = (over: Partial<Parameters<typeof rootInstitutionState>[2]> = {}) => ({ selectedInstitutionId: null, customInstitutionName: null, institutionSkipped: false, childrenIds: [] as string[], ...over });

describe('rootAsksInstitution', () => {
  it('asks for pre-university programmes, foundations, diplomas, degrees and Master\'s', () => {
    for (const id of ['a_level', 'ibdp', 'ausmat', 'sace', 'cimp', 'mufy', 'matrikulasi', 'foundation-science-track', 'foundation-compsci', 'diploma-business', 'degree-law', 'master-ai']) {
      expect(rootAsksInstitution(id)).toBe(true);
    }
  });
  it('does not ask for school-system or secondary starts', () => {
    for (const id of ['uec', 'stpm', 'spm', 'igcse', 'ibmyp', '__unset__']) expect(rootAsksInstitution(id)).toBe(false);
  });
  it('covers every pre-university route except UEC and STPM, so a new one cannot be forgotten', () => {
    expect([...PREU_ROOTS_THAT_ASK].sort()).toEqual(GENERIC_PREU_ROUTE_IDS.filter((id) => id !== 'uec' && id !== 'stpm').sort());
  });
});

describe('rootInstitutionState', () => {
  it('asks until the student answers', () => {
    expect(rootInstitutionState('a_level', 12, node())).toBe('ask');
  });
  it('is chosen once an institution is picked, or typed in', () => {
    expect(rootInstitutionState('a_level', 12, node({ selectedInstitutionId: 'inst-x' }))).toBe('chosen');
    expect(rootInstitutionState('a_level', 12, node({ customInstitutionName: 'My College' }))).toBe('chosen');
  });
  it('is generic when the student chose to stay generic', () => {
    expect(rootInstitutionState('diploma-business', 5, node({ institutionSkipped: true }))).toBe('generic');
  });
  it('never asks a pathway that already has stages, nor a start with nothing to choose, nor UEC/STPM', () => {
    expect(rootInstitutionState('a_level', 12, node({ childrenIds: ['c1'] }))).toBe('generic');
    expect(rootInstitutionState('a_level', 0, node())).toBe('none');
    expect(rootInstitutionState('uec', 20, node())).toBe('none');
    expect(rootInstitutionState('stpm', 20, node())).toBe('none');
  });
});

describe('SET_INSTITUTION_SKIPPED', () => {
  it('records that the student chose to stay generic, and can undo it', () => {
    const p = createPathway('a_level');
    const skipped = pathwayReducer(p, { type: 'SET_INSTITUTION_SKIPPED', pathwayTreeNodeId: p.rootId, skipped: true });
    expect(skipped.nodes[p.rootId].institutionSkipped).toBe(true);
    const undone = pathwayReducer(skipped, { type: 'SET_INSTITUTION_SKIPPED', pathwayTreeNodeId: p.rootId, skipped: false });
    expect(undone.nodes[p.rootId].institutionSkipped).toBeFalsy();
    expect(pathwayReducer(p, { type: 'SET_INSTITUTION_SKIPPED', pathwayTreeNodeId: 'missing', skipped: true })).toBe(p);
  });
});
