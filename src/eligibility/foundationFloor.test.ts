import { describe, expect, it } from 'vitest';
import { allAuEligibilityRules, allEligibilityRules, allUkEligibilityRules } from './allRules';
import { evaluateNodeEligibility, explainNodeEligibility } from './engine';
import type { AcademicResult, EligibilityContext } from '../types/eligibility';

const BASE = ['Bahasa Melayu', 'Sejarah'];

/** SPM results: BM and Sejarah passed (E), then `credits` further subjects at C and the rest failed. */
function spmWith(subjects: string[], credits: number): AcademicResult[] {
  const results: AcademicResult[] = BASE.map((subject) => ({ subject, grade: 'E' }));
  subjects.forEach((subject, i) => results.push({ subject, grade: i < credits ? 'C' : 'D' }));
  return results;
}

const ctx = (results: AcademicResult[]): EligibilityContext => ({
  resultsByLevel: { spm: results },
  parentLevelResults: results,
  parentNodeId: 'spm',
  nearestSecondaryAncestorId: 'spm',
});

const SUBJECTS = ['Mathematics', 'English', 'Physics', 'Chemistry', 'Biology', 'Additional Mathematics', 'Science'];

describe('every Foundation needs the 5-credit SPM floor', () => {
  it.each(['foundation-business', 'foundation-compsci', 'foundation-hospitality', 'foundation-law', 'foundation-engineering', 'foundation-arts'])(
    '%s lists the floor and fails below 5 credits',
    (nodeId) => {
      const four = ctx(spmWith(SUBJECTS, 4));
      const five = ctx(spmWith(SUBJECTS, 5));
      expect(explainNodeEligibility(nodeId, four, allEligibilityRules).some((c) => /5C/.test(c.rule))).toBe(true);
      expect(evaluateNodeEligibility(nodeId, four, allEligibilityRules)).not.toBe('ELIGIBLE');
      expect(evaluateNodeEligibility(nodeId, five, allEligibilityRules)).toBe('ELIGIBLE');
    },
  );

  it('keeps the sourced 5B bar for Medicine rather than lowering it to 5C', () => {
    const checks = explainNodeEligibility('foundation-medicine', ctx(spmWith(SUBJECTS, 7)), allEligibilityRules);
    expect(checks.some((c) => /5B/.test(c.rule))).toBe(true);
  });

  it('Diploma keeps its own lower 3-credit floor', () => {
    const three = ctx(spmWith(SUBJECTS, 3));
    expect(explainNodeEligibility('diploma-business', three, allEligibilityRules).some((c) => /3C/.test(c.rule))).toBe(true);
    expect(evaluateNodeEligibility('diploma-business', three, allEligibilityRules)).toBe('ELIGIBLE');
  });
});

describe('arts-driven fields need no particular subjects', () => {
  // Five credits in subjects that have nothing to do with arts, design, Mathematics or English.
  const unrelated = ctx(spmWith(['Physics', 'Chemistry', 'Biology', 'Science', 'Additional Mathematics'], 5));

  it('Foundation and Diploma in Arts, Design & Media check no subject, only the credit floor', () => {
    for (const nodeId of ['foundation-arts', 'diploma-arts']) {
      const checks = explainNodeEligibility(nodeId, unrelated, allEligibilityRules);
      expect(checks.some((c) => /arts|design/i.test(c.rule)), nodeId).toBe(false);
      expect(evaluateNodeEligibility(nodeId, unrelated, allEligibilityRules), nodeId).toBe('ELIGIBLE');
    }
  });

  it('UK and AU Foundation in Arts, Design & Media ask only for the credit floor, not Mathematics or English', () => {
    for (const [nodeId, rules] of [
      ['uk-foundation-arts', allUkEligibilityRules],
      ['au-foundation-arts', allAuEligibilityRules],
      ['uk-foundation-arts-track', allUkEligibilityRules],
      ['au-foundation-arts-track', allAuEligibilityRules],
    ] as const) {
      const checks = explainNodeEligibility(nodeId, unrelated, rules);
      expect(checks.length, nodeId).toBeGreaterThan(0);
      expect(checks.some((c) => /Mathematics|English/i.test(c.rule)), nodeId).toBe(false);
      expect(evaluateNodeEligibility(nodeId, unrelated, rules), nodeId).toBe('ELIGIBLE');
    }
  });

  it('a field that does need subjects still checks them', () => {
    const checks = explainNodeEligibility('foundation-compsci', unrelated, allEligibilityRules);
    expect(checks.some((c) => /Mathematics/i.test(c.rule))).toBe(true);
  });
});
