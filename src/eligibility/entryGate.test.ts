import { describe, expect, it } from 'vitest';
import { allEligibilityRules } from './allRules';
import { evaluateEntryGate } from './entryGate';
import type { AcademicResult, EligibilityContext } from '../types/eligibility';

const SPM_SUBJECTS = [
  'Bahasa Melayu',
  'Sejarah',
  'English',
  'Mathematics',
  'Additional Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'Science',
];

function spm(grade: string, overrides: Record<string, string> = {}): AcademicResult[] {
  return SPM_SUBJECTS.map((subject) => ({ subject, grade: overrides[subject] ?? grade }));
}

const spmContext = (results: AcademicResult[]): EligibilityContext => ({
  resultsByLevel: { spm: results },
  parentLevelResults: results,
  parentNodeId: 'spm',
  nearestSecondaryAncestorId: 'spm',
});

function stpmToMedicine(cgpa: number): EligibilityContext {
  const stpmResults = ['Biology', 'Chemistry', 'Physics', 'Mathematics'].map((subject) => ({ subject, grade: 'A' }));
  return {
    resultsByLevel: { spm: spm('A'), stpm: stpmResults },
    parentLevelResults: stpmResults,
    parentNodeId: 'stpm',
    parentAggregateResult: { kind: 'cgpa', value: cgpa },
    nearestSecondaryAncestorId: 'spm',
  };
}

describe('evaluateEntryGate', () => {
  it('SPM all A+ into a Computer Science Foundation is comfortable on a sourced, assumed-grade basis', () => {
    const result = evaluateEntryGate('foundation-compsci', spmContext(spm('A+')), allEligibilityRules, { qualificationId: 'spm' });
    expect(result.label).toBe('comfortable');
    expect(result.minMarginSteps).toBeGreaterThan(1);
    expect(result.basis).toBe('sourced');
    expect(result.checks.some((c) => c.unit === 'gradeSteps')).toBe(true);
    expect(result.caveats.some((c) => /assumed/i.test(c))).toBe(true);
  });

  it('defaults the qualification to the parent node when none is given', () => {
    const result = evaluateEntryGate('foundation-compsci', spmContext(spm('A+')), allEligibilityRules);
    expect(result.label).toBe('comfortable');
  });

  it('Mathematics F where the field needs a Mathematics credit fails', () => {
    const results = spm('A+', { Mathematics: 'F', 'Additional Mathematics': 'F' });
    const result = evaluateEntryGate('foundation-engineering', spmContext(results), allEligibilityRules, { qualificationId: 'spm' });
    expect(result.label).toBe('fail');
    expect(result.minMarginSteps).toBeLessThan(0);
    expect(result.checks.find((c) => c.label === 'Mathematics taken')?.passed).toBe(false);
  });

  it('a grade exactly at the assumed minimum is Just Meets', () => {
    const result = evaluateEntryGate('foundation-engineering', spmContext(spm('C')), allEligibilityRules, { qualificationId: 'spm' });
    expect(result.label).toBe('just');
    expect(result.minMarginSteps).toBe(0);
  });

  it('an unmet alternative inside a satisfied OR group does not fail the gate', () => {
    // Computer Science asks for Additional Mathematics/Mathematics plus a Science/Technology/Engineering OR group.
    const results = spm('A+').filter((r) => !['Technology', 'Engineering'].includes(r.subject));
    const result = evaluateEntryGate('foundation-compsci', spmContext(results), allEligibilityRules, { qualificationId: 'spm' });
    expect(result.label).not.toBe('fail');
  });

  it('a Foundation with no subject bar still has the 5-credit floor, so it is no longer without a numeric bar', () => {
    const result = evaluateEntryGate('foundation-business', spmContext(spm('A+')), allEligibilityRules, { qualificationId: 'spm' });
    expect(result.basis).toBe('generic-floor');
    expect(result.checks.some((c) => c.unit === 'credits')).toBe(true);
  });

  it('flags generic floors as a placeholder basis', () => {
    const result = evaluateEntryGate('diploma-business', spmContext(spm('A+')), allEligibilityRules, { qualificationId: 'spm' });
    expect(result.basis).toBe('generic-floor');
    expect(result.checks.some((c) => c.unit === 'credits')).toBe(true);
  });

  it('Medicine: interview/entrance-test gates are caveats and never fail an otherwise comfortable student', () => {
    const result = evaluateEntryGate('degree-medicine', stpmToMedicine(3.9), allEligibilityRules, { qualificationId: 'spm' });
    expect(result.label).toBe('comfortable');
    expect(result.caveats.join(' ')).toMatch(/MMI/);
    expect(result.caveats.join(' ')).toMatch(/Entrance test/);
  });

  it('turns an STPM CGPA margin into steps: just over the bar is Just Meets, below it fails', () => {
    const just = evaluateEntryGate('degree-medicine', stpmToMedicine(3.2), allEligibilityRules, { qualificationId: 'spm' });
    const cgpaCheck = just.checks.find((c) => c.unit === 'cgpa');
    expect(cgpaCheck?.margin).toBeCloseTo(0.2, 5);
    expect(cgpaCheck?.steps).toBeCloseTo(0.2 / 0.3, 5);
    expect(just.label).toBe('just');

    const below = evaluateEntryGate('degree-medicine', stpmToMedicine(2.5), allEligibilityRules, { qualificationId: 'spm' });
    expect(below.label).toBe('fail');
    expect(below.minMarginSteps).toBeLessThan(0);
  });

  it('returns a neutral Just Meets with a caveat when no rule gates the node', () => {
    const result = evaluateEntryGate('no-such-node', spmContext(spm('A+')), allEligibilityRules);
    expect(result).toEqual({
      label: 'just',
      minMarginSteps: null,
      checks: [],
      caveats: ['No entry rule on file for this gate'],
      basis: 'none',
    });
  });
});
