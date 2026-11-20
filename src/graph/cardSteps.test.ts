import { describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { createPathway, pathwayReducer } from './store';
import { cardStepLocks, hasChosenUniversity, isResultsStepComplete, isUniCourseStepComplete, resultsStepCounts } from './cardSteps';
import type { StepOption } from './traversal';

const option = {} as StepOption;

function degreeNode(institutionId: string | null, courseId: string | null) {
  let p = createPathway('spm');
  p = pathwayReducer(p, { type: 'ADD_CHILD', parentId: p.rootId, graphNodeId: 'degree-compsci', edgeId: null, childId: 'd' });
  if (institutionId) p = pathwayReducer(p, { type: 'SET_INSTITUTION', pathwayTreeNodeId: 'd', institutionId });
  if (courseId) p = pathwayReducer(p, { type: 'SET_COURSE', pathwayTreeNodeId: 'd', courseId });
  return p.nodes.d;
}

describe('isUniCourseStepComplete', () => {
  const degree = graph.nodes['degree-compsci'];

  it('is open when the card has no universities to choose from', () => {
    expect(isUniCourseStepComplete(degreeNode(null, null), degree, [])).toBe(true);
  });

  it('needs a university, and a course too where the card has a course catalogue', () => {
    expect(isUniCourseStepComplete(degreeNode(null, null), degree, [option])).toBe(false);
    expect(isUniCourseStepComplete(degreeNode('inst-apu', null), degree, [option])).toBe(false);
    expect(isUniCourseStepComplete(degreeNode('inst-apu', 'degree-compsci:inst-apu:general'), degree, [option])).toBe(true);
  });

  it('needs only a university on a card without a course catalogue', () => {
    const foundation = graph.nodes['foundation-compsci'];
    let p = createPathway('spm');
    p = pathwayReducer(p, { type: 'ADD_CHILD', parentId: p.rootId, graphNodeId: 'foundation-compsci', edgeId: null, childId: 'f' });
    expect(isUniCourseStepComplete(p.nodes.f, foundation, [option])).toBe(false);
    p = pathwayReducer(p, { type: 'SET_INSTITUTION', pathwayTreeNodeId: 'f', institutionId: 'inst-apu' });
    expect(isUniCourseStepComplete(p.nodes.f, foundation, [option])).toBe(true);
  });

  it('treats a typed-in university as complete', () => {
    let p = createPathway('spm');
    p = pathwayReducer(p, { type: 'ADD_CHILD', parentId: p.rootId, graphNodeId: 'degree-compsci', edgeId: null, childId: 'd' });
    p = pathwayReducer(p, { type: 'SET_CUSTOM_INSTITUTION', pathwayTreeNodeId: 'd', name: 'My College' });
    expect(isUniCourseStepComplete(p.nodes.d, degree, [option])).toBe(true);
  });
});

describe('resultsStepCounts', () => {
  it('counts one item per qualification section and one for the overall score', () => {
    const checks = [
      { section: 'SPM', missing: false },
      { section: 'SPM', missing: true },
      { section: 'SPM', aggregate: true, missing: false },
    ] as never;
    expect(resultsStepCounts({ checks }, null)).toEqual({ filled: 1, total: 2 });
  });

  it('fills the single item once results are entered and confirmed, for a card with no entry rule (a Master or PhD)', () => {
    expect(resultsStepCounts(null, null)).toEqual({ filled: 0, total: 1 });
    expect(resultsStepCounts(null, null, true)).toEqual({ filled: 1, total: 1 });
  });

  it('falls back to a single item from the eligibility verdict', () => {
    expect(resultsStepCounts(null, 'ELIGIBLE')).toEqual({ filled: 1, total: 1 });
    expect(resultsStepCounts(null, 'UNKNOWN')).toEqual({ filled: 0, total: 1 });
    expect(resultsStepCounts(null, null)).toEqual({ filled: 0, total: 1 });
  });
});

describe('isResultsStepComplete', () => {
  it('is complete once any result or an overall score is entered for the previous qualification', () => {
    expect(isResultsStepComplete({}, {}, 'spm')).toBe(false);
    expect(isResultsStepComplete({ spm: [] }, {}, 'spm')).toBe(false);
    expect(isResultsStepComplete({ spm: [{}] }, {}, 'spm')).toBe(true);
    expect(isResultsStepComplete({}, { a_level: { value: 12 } }, 'a_level')).toBe(true);
    expect(isResultsStepComplete({ stpm: [{}] }, {}, 'spm')).toBe(false);
  });
});

describe('cardStepLocks', () => {
  it('keeps the university step locked until results are in, unless a university is already chosen', () => {
    expect(cardStepLocks({ resultsComplete: false, uniComplete: false, uniChosen: false }).uniLocked).toBe(true);
    expect(cardStepLocks({ resultsComplete: true, uniComplete: false, uniChosen: false }).uniLocked).toBe(false);
    expect(cardStepLocks({ resultsComplete: false, uniComplete: false, uniChosen: true }).uniLocked).toBe(false);
  });

  it('opens fees only when both results and the university step are complete', () => {
    expect(cardStepLocks({ resultsComplete: true, uniComplete: false, uniChosen: true }).feesLocked).toBe(true);
    expect(cardStepLocks({ resultsComplete: false, uniComplete: true, uniChosen: true }).feesLocked).toBe(true);
    expect(cardStepLocks({ resultsComplete: true, uniComplete: true, uniChosen: true }).feesLocked).toBe(false);
  });
});

describe('hasChosenUniversity', () => {
  it('is true for a real, a typed-in or a transfer university, false for none', () => {
    expect(hasChosenUniversity(degreeNode(null, null))).toBe(false);
    expect(hasChosenUniversity(degreeNode('inst-apu', null))).toBe(true);
    expect(hasChosenUniversity({ ...degreeNode(null, null), customInstitutionName: 'Somewhere' })).toBe(true);
  });
});
