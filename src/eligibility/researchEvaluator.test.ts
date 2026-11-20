import { describe, expect, it } from 'vitest';
import { evaluateCondition } from './researchEvaluator';
import type { ConditionEvalContext } from './researchEvaluator';
import type { RequirementCondition } from '../engines/researchTypes';

function results(...pairs: [string, string][]): ConditionEvalContext['subjectResults'] {
  return pairs.map(([subject, grade]) => ({ subject, grade }));
}

describe('evaluateCondition', () => {
  it('AND requires every child to pass', () => {
    const condition: RequirementCondition = {
      kind: 'and',
      children: [{ kind: 'subject', subject: 'Biology' }, { kind: 'subject', subject: 'Chemistry' }],
    };
    const passing = evaluateCondition(condition, { subjectResults: results(['Biology', 'A'], ['Chemistry', 'A']) });
    expect(passing.passed).toBe(true);

    const failing = evaluateCondition(condition, { subjectResults: results(['Biology', 'A']) });
    expect(failing.passed).toBe(false);
  });

  it('OR requires only one child to pass', () => {
    const condition: RequirementCondition = {
      kind: 'or',
      children: [{ kind: 'subject', subject: 'Physics' }, { kind: 'subject', subject: 'Mathematics' }],
    };
    const passing = evaluateCondition(condition, { subjectResults: results(['Mathematics', 'B']) });
    expect(passing.passed).toBe(true);

    const failing = evaluateCondition(condition, { subjectResults: results(['Chemistry', 'B']) });
    expect(failing.passed).toBe(false);
  });

  it('a subject leaf is presence-only, not grade-thresholded', () => {
    const condition: RequirementCondition = { kind: 'subject', subject: 'Biology' };
    const lowGrade = evaluateCondition(condition, { subjectResults: results(['Biology', 'G']) });
    expect(lowGrade.passed).toBe(true);
  });

  it('an aggregate cgpa leaf compares the directly-entered aggregate result', () => {
    const condition: RequirementCondition = { kind: 'aggregate', scoringKind: 'cgpa', threshold: '3.00', label: 'CGPA >= 3.00' };
    const passing = evaluateCondition(condition, { subjectResults: [], aggregateResult: { kind: 'cgpa', value: 3.5 } });
    expect(passing.passed).toBe(true);

    const failing = evaluateCondition(condition, { subjectResults: [], aggregateResult: { kind: 'cgpa', value: 2.0 } });
    expect(failing.passed).toBe(false);

    const missing = evaluateCondition(condition, { subjectResults: [] });
    expect(missing.passed).toBe(false);
    expect(missing.checks[0].missing).toBe(true);
  });

  it('an aggregate points leaf matches the real Medicine/IBDP bar (33 points)', () => {
    const condition: RequirementCondition = { kind: 'aggregate', scoringKind: 'points', threshold: '33', label: '>= 33 points' };
    const passing = evaluateCondition(condition, { subjectResults: [], aggregateResult: { kind: 'points', value: 34 } });
    expect(passing.passed).toBe(true);

    const failing = evaluateCondition(condition, { subjectResults: [], aggregateResult: { kind: 'points', value: 28 } });
    expect(failing.passed).toBe(false);
  });

  it('an aggregate band leaf derives the band from the best 3 subjects', () => {
    const condition: RequirementCondition = { kind: 'aggregate', scoringKind: 'band', threshold: 'BBB', label: 'grades >= BBB' };
    const passing = evaluateCondition(condition, {
      subjectResults: results(['Mathematics', 'A'], ['Physics', 'A'], ['Chemistry', 'B']),
    });
    expect(passing.passed).toBe(true);

    const failing = evaluateCondition(condition, {
      subjectResults: results(['Mathematics', 'D'], ['Physics', 'D'], ['Chemistry', 'D']),
    });
    expect(failing.passed).toBe(false);
  });

  it('recognises A-Level\'s real A*/U tokens in a band leaf, not just the old SPM-shaped letters', () => {
    // Regression: GRADE_POINTS previously had no 'A*'/'U' entries, so an A-Level student's real
    // top grade (A*) silently scored as 0 points (the unmatched-token fallback) -> bucketed as
    // 'E' -> a passing BBB profile would wrongly read as failing.
    const condition: RequirementCondition = { kind: 'aggregate', scoringKind: 'band', threshold: 'BBB', label: 'grades >= BBB' };
    const passing = evaluateCondition(condition, {
      subjectResults: results(['Biology', 'A*'], ['Chemistry', 'A*'], ['Mathematics', 'A']),
    });
    expect(passing.passed).toBe(true);

    const failingOnFail = evaluateCondition(condition, {
      subjectResults: results(['Biology', 'U'], ['Chemistry', 'U'], ['Mathematics', 'U']),
    });
    expect(failingOnFail.passed).toBe(false);
  });

  it('an aggregate count leaf uses UEC\'s own grade scale, not letter grades', () => {
    const condition: RequirementCondition = { kind: 'aggregate', scoringKind: 'count', threshold: '5B4', label: '5 subjects at B4+' };
    const passing = evaluateCondition(condition, {
      subjectResults: results(['Biology', 'A1'], ['Chemistry', 'A2'], ['Physics', 'B3'], ['Mathematics', 'B4'], ['English', 'B4']),
    });
    expect(passing.passed).toBe(true);

    const failing = evaluateCondition(condition, {
      subjectResults: results(['Biology', 'C7'], ['Chemistry', 'C8']),
    });
    expect(failing.passed).toBe(false);
  });

  it('nests AND/OR trees correctly: Biology AND Chemistry AND (Physics OR Mathematics)', () => {
    const condition: RequirementCondition = {
      kind: 'and',
      children: [
        { kind: 'subject', subject: 'Biology' },
        { kind: 'subject', subject: 'Chemistry' },
        { kind: 'or', children: [{ kind: 'subject', subject: 'Physics' }, { kind: 'subject', subject: 'Mathematics' }] },
      ],
    };
    const passingViaMaths = evaluateCondition(condition, {
      subjectResults: results(['Biology', 'A'], ['Chemistry', 'A'], ['Mathematics', 'A']),
    });
    expect(passingViaMaths.passed).toBe(true);

    const missingBoth = evaluateCondition(condition, {
      subjectResults: results(['Biology', 'A'], ['Chemistry', 'A']),
    });
    expect(missingBoth.passed).toBe(false);
  });
});
