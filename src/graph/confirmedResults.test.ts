import { describe, expect, it } from 'vitest';
import type { Pathway, PathwayTreeNode } from '../types/pathway';
import type { AcademicResult } from '../types/eligibility';
import { confirmedResultsFor, resultsConfirmedOn } from './confirmedResults';
import { graph } from '../data/seed';
import { buildIndex } from './traversal';
import { explainNodeEligibility } from '../eligibility/engine';
import { allEligibilityRules } from '../eligibility/allRules';
import { computeEligibilityForNode } from '../hooks/useEligibility';

const base = { collapsed: false, minimized: false, source: 'manual', selectedInstitutionId: null, customInstitutionName: null, selectedCourseId: null, transfer: null } as const;

/** SPM -> A-Level -> Degree, with the chosen cards confirmed. */
function pathway(confirmed: { aLevel?: boolean; degree?: boolean }): Pathway {
  const nodes = {
    r: { ...base, id: 'r', graphNodeId: 'spm', parentId: null, edgeId: null, childrenIds: ['a'] },
    a: { ...base, id: 'a', graphNodeId: 'a_level', parentId: 'r', edgeId: 'x', childrenIds: ['d'], resultsConfirmed: confirmed.aLevel },
    d: { ...base, id: 'd', graphNodeId: 'degree-compsci', parentId: 'a', edgeId: 'y', childrenIds: [], resultsConfirmed: confirmed.degree },
  } as unknown as Record<string, PathwayTreeNode>;
  return { id: 'p', name: 'p', rootId: 'r', nodes, countryOrigin: 'MY', countryDestination: 'MY', createdAt: '', lastModified: '' } as unknown as Pathway;
}

const spm: AcademicResult[] = ['Bahasa Melayu', 'English', 'Mathematics', 'Additional Mathematics', 'Physics', 'History', 'Chemistry'].map((subject) => ({ subject, grade: 'A' }) as AcademicResult);
const aLevel: AcademicResult[] = ['Mathematics', 'Physics', 'Chemistry'].map((subject) => ({ subject, grade: 'A' }) as AcademicResult);
const saved = { spm, a_level: aLevel };

describe('confirmedResultsFor', () => {
  it('uses nothing on a card whose results nobody has confirmed', () => {
    expect(confirmedResultsFor(pathway({}), 'd', saved, {}).resultsByLevel).toEqual({});
  });
  it('uses everything on a card the student has confirmed', () => {
    expect(confirmedResultsFor(pathway({ degree: true }), 'd', saved, {}).resultsByLevel).toEqual(saved);
  });
  it('carries SPM grades confirmed on the A-Level card to the Degree, but not the A-Level grades', () => {
    expect(confirmedResultsFor(pathway({ aLevel: true }), 'd', saved, {}).resultsByLevel).toEqual({ spm });
  });
  it('does not let a confirmed card further down lend its results to the card above it', () => {
    expect(confirmedResultsFor(pathway({ degree: true }), 'a', saved, {}).resultsByLevel).toEqual({});
  });
  it('makes the Degree\'s SPM requirements count as met once the A-Level card is confirmed, A-Level still pending', () => {
    const checksFor = (p: Pathway) => {
      const { resultsByLevel } = confirmedResultsFor(p, 'd', saved, {});
      return explainNodeEligibility('degree-compsci', { resultsByLevel, parentLevelResults: resultsByLevel.a_level ?? [], parentNodeId: 'a_level', parentAggregateResult: undefined, nearestSecondaryAncestorId: 'spm' }, allEligibilityRules);
    };
    const spmChecks = (p: Pathway) => checksFor(p).filter((c) => c.section === 'SPM');
    expect(spmChecks(pathway({})).every((c) => c.missing)).toBe(true);
    const carried = pathway({ aLevel: true });
    expect(spmChecks(carried).length).toBeGreaterThan(0);
    expect(spmChecks(carried).every((c) => !c.missing && c.passed)).toBe(true);
    expect(checksFor(carried).filter((c) => c.section === 'A-Level').every((c) => c.missing)).toBe(true);
  });
  it('still waits for the Degree\'s own Done before giving a verdict', () => {
    const index = buildIndex(graph);
    expect(computeEligibilityForNode(pathway({ aLevel: true }), 'd', saved, {}, index)).toBe('UNKNOWN');
    expect(computeEligibilityForNode(pathway({ aLevel: true, degree: true }), 'd', saved, {}, index)).toBe('ELIGIBLE');
  });
});

/** Starting from a Diploma the student is already in -> Degree -> Master's, with the starting card confirmed or not. */
function diplomaStart(rootConfirmed: boolean): Pathway {
  const nodes = {
    r: { ...base, id: 'r', graphNodeId: 'diploma-compsci', parentId: null, edgeId: null, childrenIds: ['d'], resultsConfirmed: rootConfirmed },
    d: { ...base, id: 'd', graphNodeId: 'degree-compsci', parentId: 'r', edgeId: 'y', childrenIds: ['m'] },
    m: { ...base, id: 'm', graphNodeId: 'master-compsci', parentId: 'd', edgeId: 'z', childrenIds: [] },
  } as unknown as Record<string, PathwayTreeNode>;
  return { id: 'p', name: 'p', rootId: 'r', nodes, countryOrigin: 'MY', countryDestination: 'MY', createdAt: '', lastModified: '' } as unknown as Pathway;
}

describe('results entered on a starting programme', () => {
  const diplomaCgpa = { 'diploma-compsci': { kind: 'cgpa', value: 3.4 }, 'degree-compsci': { kind: 'cgpa', value: 3.1 } } as const;
  it('carry to every stage after the starting card once Done is pressed there', () => {
    expect(confirmedResultsFor(diplomaStart(true), 'd', {}, diplomaCgpa).aggregateResultsByLevel).toEqual({ 'diploma-compsci': diplomaCgpa['diploma-compsci'] });
    expect(confirmedResultsFor(diplomaStart(true), 'm', {}, diplomaCgpa).aggregateResultsByLevel).toEqual({ 'diploma-compsci': diplomaCgpa['diploma-compsci'] });
  });
  it('do not count before Done is pressed on the starting card', () => {
    expect(confirmedResultsFor(diplomaStart(false), 'd', {}, diplomaCgpa).aggregateResultsByLevel).toEqual({});
  });
  it("count as the next card's own results step, but not a later card's", () => {
    expect(resultsConfirmedOn(diplomaStart(true), 'd')).toBe(true);
    expect(resultsConfirmedOn(diplomaStart(false), 'd')).toBe(false);
    // The Master's card asks for the Degree results, which the starting card does not hold.
    expect(resultsConfirmedOn(diplomaStart(true), 'm')).toBe(false);
  });
  it('a school-qualification start never confirms anything by itself', () => {
    expect(resultsConfirmedOn(pathway({}), 'a')).toBe(false);
  });
});
