import { describe, expect, it } from 'vitest';
import { evaluateNodeEligibility, explainNodeEligibility } from './engine';
import { generateDataDrivenEligibilityRules } from './rules.dataDriven';
import type { EligibilityContext } from '../types/eligibility';

const rules = generateDataDrivenEligibilityRules(['medicine', 'engineering', 'compsci']);

function ctx(overrides: Partial<EligibilityContext>): EligibilityContext {
  return { resultsByLevel: {}, parentLevelResults: [], parentNodeId: null, ...overrides };
}

describe('rules.dataDriven', () => {
  it('blocks foundation-medicine via SPM when Bahasa Melayu/Sejarah fail, regardless of other grades', () => {
    const spmResults = [
      { subject: 'Bahasa Melayu', grade: 'G' },
      { subject: 'Sejarah', grade: 'D' },
      { subject: 'Biology', grade: 'A' },
      { subject: 'Chemistry', grade: 'A' },
    ];
    const state = evaluateNodeEligibility(
      'foundation-medicine',
      ctx({ parentNodeId: 'spm', parentLevelResults: spmResults, resultsByLevel: { spm: spmResults } }),
      rules,
    );
    expect(state).toBe('INELIGIBLE');
  });

  it('allows foundation-medicine via SPM once BM/Sejarah pass and the science floor is met', () => {
    const spmResults = [
      { subject: 'Bahasa Melayu', grade: 'C' },
      { subject: 'Sejarah', grade: 'C' },
      { subject: 'English', grade: 'B' },
      { subject: 'Biology', grade: 'B' },
      { subject: 'Chemistry', grade: 'B' },
      { subject: 'Physics', grade: 'B' },
      { subject: 'Additional Mathematics', grade: 'B' },
    ];
    const state = evaluateNodeEligibility(
      'foundation-medicine',
      ctx({ parentNodeId: 'spm', parentLevelResults: spmResults, resultsByLevel: { spm: spmResults } }),
      rules,
    );
    expect(state).toBe('ELIGIBLE');
  });

  describe('IGCSE gets the same compulsory Bahasa Melayu + Sejarah gate as SPM, on Malay + History', () => {
    const igcseResults = [
      { subject: 'English', grade: 'A' },
      { subject: 'Biology', grade: 'A' },
      { subject: 'Chemistry', grade: 'A' },
      { subject: 'Physics', grade: 'A' },
      { subject: 'Additional Mathematics', grade: 'A' },
    ];
    const verdict = (results: { subject: string; grade: string }[]) =>
      evaluateNodeEligibility('foundation-medicine', ctx({ parentNodeId: 'igcse', parentLevelResults: results, resultsByLevel: { igcse: results } }), rules);

    it('stays UNKNOWN until Malay and History are entered', () => {
      expect(verdict(igcseResults)).toBe('UNKNOWN');
    });

    it('is ELIGIBLE once Malay and History are passed and the subject checks are met', () => {
      expect(verdict([...igcseResults, { subject: 'Malay – First Language', grade: 'C' }, { subject: 'History', grade: 'D' }])).toBe('ELIGIBLE');
    });

    it('is INELIGIBLE when History is ungraded', () => {
      expect(verdict([...igcseResults, { subject: 'Malay – First Language', grade: 'C' }, { subject: 'History', grade: 'U' }])).toBe('INELIGIBLE');
    });
  });

  it('gates degree-engineering via A-Level using a derived best-3 band plus required subjects', () => {
    const aLevelResults = [
      { subject: 'Mathematics', grade: 'A' },
      { subject: 'Physics', grade: 'B' },
      { subject: 'Biology', grade: 'B' },
    ];
    const state = evaluateNodeEligibility(
      'degree-engineering',
      ctx({ parentNodeId: 'a_level', parentLevelResults: aLevelResults, resultsByLevel: { a_level: aLevelResults } }),
      rules,
    );
    expect(state).toBe('ELIGIBLE');
  });

  it('gates degree-compsci via STPM using a derived CGPA', () => {
    const stpmResults = [
      { subject: 'Mathematics', grade: 'A' },
      { subject: 'Physics', grade: 'A-' },
      { subject: 'Chemistry', grade: 'A' },
    ];
    const state = evaluateNodeEligibility(
      'degree-compsci',
      ctx({ parentNodeId: 'stpm', parentLevelResults: stpmResults, resultsByLevel: { stpm: stpmResults } }),
      rules,
    );
    expect(state).toBe('ELIGIBLE');
  });

  it('treats a Diploma parent as open entry to the degree (credit-transfer path)', () => {
    const diplomaResults = [{ subject: 'Business Studies', grade: 'B' }];
    const state = evaluateNodeEligibility(
      'degree-compsci',
      ctx({ parentNodeId: 'diploma-compsci', parentLevelResults: diplomaResults, resultsByLevel: { 'diploma-compsci': diplomaResults } }),
      rules,
    );
    expect(state).toBe('ELIGIBLE');
  });

  it('returns UNKNOWN when no results have been entered yet', () => {
    const state = evaluateNodeEligibility('foundation-medicine', ctx({ parentNodeId: 'spm' }), rules);
    expect(state).toBe('UNKNOWN');
  });

  describe('degree-medicine compound SPM-floor re-check (Foundation caveat)', () => {
    const fullFloorResults = [
      { subject: 'Biology', grade: 'B' },
      { subject: 'Chemistry', grade: 'B' },
      { subject: 'Physics', grade: 'B' },
      { subject: 'Additional Mathematics', grade: 'B' },
      { subject: 'English', grade: 'B' },
    ];

    it('resolves the check from the tree\'s actual secondary ancestor, not a hardcoded SPM lookup', () => {
      // Medicine has genuine admission-blocking conditions (interview, age, entrance test), so
      // an otherwise-fully-passing profile lands on CONDITIONALLY_ELIGIBLE, not plain ELIGIBLE.
      const state = evaluateNodeEligibility(
        'degree-medicine',
        ctx({
          parentNodeId: 'foundation-medicine',
          parentAggregateResult: { kind: 'cgpa', value: 3.5 },
          nearestSecondaryAncestorId: 'igcse',
          resultsByLevel: { igcse: fullFloorResults },
        }),
        rules,
      );
      expect(state).toBe('CONDITIONALLY_ELIGIBLE');
    });

    it('falls back to scanning all secondary keys when the pathway has no in-tree ancestor (root-started)', () => {
      const state = evaluateNodeEligibility(
        'degree-medicine',
        ctx({
          parentNodeId: 'foundation-medicine',
          parentAggregateResult: { kind: 'cgpa', value: 3.5 },
          nearestSecondaryAncestorId: null,
          resultsByLevel: { igcse: fullFloorResults },
        }),
        rules,
      );
      expect(state).toBe('CONDITIONALLY_ELIGIBLE');
    });

    it('does not pass on Foundation CGPA alone when the secondary floor is unmet', () => {
      const state = evaluateNodeEligibility(
        'degree-medicine',
        ctx({
          parentNodeId: 'foundation-medicine',
          parentAggregateResult: { kind: 'cgpa', value: 3.5 },
          nearestSecondaryAncestorId: 'igcse',
          resultsByLevel: { igcse: [] },
        }),
        rules,
      );
      expect(state).not.toBe('ELIGIBLE');
    });

    it('distinguishes a missing subject from one entered below the required grade via explain', () => {
      const partialResults = [
        { subject: 'Biology', grade: 'D' }, // entered, below the required B
        { subject: 'Chemistry', grade: 'B' },
        { subject: 'Physics', grade: 'B' },
        { subject: 'Additional Mathematics', grade: 'B' },
        { subject: 'English', grade: 'B' },
      ];
      const checks = explainNodeEligibility(
        'degree-medicine',
        ctx({
          parentNodeId: 'foundation-medicine',
          parentAggregateResult: { kind: 'cgpa', value: 3.5 },
          nearestSecondaryAncestorId: 'igcse',
          resultsByLevel: { igcse: partialResults },
        }),
        rules,
      );
      const biologyCheck = checks.find((c) => c.rule === 'Credit in Biology');
      expect(biologyCheck?.passed).toBe(false);
      expect(biologyCheck?.missing).toBe(false);
      expect(biologyCheck?.detail).toContain('you have D');

      const noBiologyChecks = explainNodeEligibility(
        'degree-medicine',
        ctx({
          parentNodeId: 'foundation-medicine',
          parentAggregateResult: { kind: 'cgpa', value: 3.5 },
          nearestSecondaryAncestorId: 'igcse',
          resultsByLevel: { igcse: partialResults.filter((r) => r.subject !== 'Biology') },
        }),
        rules,
      );
      const missingBiologyCheck = noBiologyChecks.find((c) => c.rule === 'Credit in Biology');
      expect(missingBiologyCheck?.passed).toBe(false);
      expect(missingBiologyCheck?.missing).toBe(true);
    });
  });

  describe('IB MYP is checked on its own per-subject 1-7 scale (checkMypFloor)', () => {
    const fullMypFloorResults = [
      { subject: 'Language Acquisition', grade: '5' },
      { subject: 'Individuals and Societies', grade: '5' },
      { subject: 'Biology', grade: '5' },
      { subject: 'Chemistry', grade: '5' },
      { subject: 'Physics', grade: '5' },
      { subject: 'Mathematics', grade: '5' },
      { subject: 'English', grade: '5' },
    ];

    it('needs the Bahasa Melayu + Sejarah equivalents for a generic pre-U route, not just a total', () => {
      const state = evaluateNodeEligibility(
        'stpm',
        ctx({ parentNodeId: 'ibmyp', parentAggregateResult: { kind: 'myp_points', value: 48 } }),
        rules,
      );
      expect(state).toBe('UNKNOWN');
    });

    it('resolves a generic pre-U route to ELIGIBLE once the MYP subjects meet the pass and credit bars', () => {
      const state = evaluateNodeEligibility(
        'a_level',
        ctx({ parentNodeId: 'ibmyp', parentLevelResults: fullMypFloorResults, resultsByLevel: { ibmyp: fullMypFloorResults } }),
        rules,
      );
      expect(state).toBe('ELIGIBLE');
    });

    it('resolves foundation-medicine to ELIGIBLE once the MYP subjects meet the dataset-documented grade 4+ floor', () => {
      const state = evaluateNodeEligibility(
        'foundation-medicine',
        ctx({ parentNodeId: 'ibmyp', parentLevelResults: fullMypFloorResults, resultsByLevel: { ibmyp: fullMypFloorResults } }),
        rules,
      );
      expect(state).toBe('ELIGIBLE');
    });

    it('blocks foundation-medicine when the MYP subjects fall short of the floor', () => {
      const partial = [{ subject: 'Biology', grade: '5' }];
      const state = evaluateNodeEligibility(
        'foundation-medicine',
        ctx({ parentNodeId: 'ibmyp', parentLevelResults: partial, resultsByLevel: { ibmyp: partial } }),
        rules,
      );
      expect(state).not.toBe('ELIGIBLE');
    });

    it('stays UNKNOWN until any MYP subject is entered', () => {
      const state = evaluateNodeEligibility('foundation-medicine', ctx({ parentNodeId: 'ibmyp' }), rules);
      expect(state).toBe('UNKNOWN');
    });

    it("the Medicine Foundation-caveat compound recheck uses checkMypFloor for an MYP ancestor, not checkSpmFloor", () => {
      const state = evaluateNodeEligibility(
        'degree-medicine',
        ctx({
          parentNodeId: 'foundation-medicine',
          parentAggregateResult: { kind: 'cgpa', value: 3.5 },
          nearestSecondaryAncestorId: 'ibmyp',
          resultsByLevel: { ibmyp: fullMypFloorResults },
        }),
        rules,
      );
      // No admission-blocking conditions modelled beyond Medicine's own genuine ones, so a fully
      // met floor lands on CONDITIONALLY_ELIGIBLE (interview/age/entrance test still apply).
      expect(state).toBe('CONDITIONALLY_ELIGIBLE');
    });

    it('does not pass the compound recheck when the MYP ancestor falls short of the floor', () => {
      const partial = [{ subject: 'Biology', grade: '5' }];
      const state = evaluateNodeEligibility(
        'degree-medicine',
        ctx({
          parentNodeId: 'foundation-medicine',
          parentAggregateResult: { kind: 'cgpa', value: 3.5 },
          nearestSecondaryAncestorId: 'ibmyp',
          resultsByLevel: { ibmyp: partial },
        }),
        rules,
      );
      expect(state).not.toBe('ELIGIBLE');
      expect(state).not.toBe('CONDITIONALLY_ELIGIBLE');
    });
  });

  describe('CONDITIONALLY_ELIGIBLE only applies to fields with genuine admission-blocking conditions', () => {
    it('leaves degree-engineering as plain ELIGIBLE (its only extra is a post-grad accreditation note)', () => {
      const aLevelResults = [
        { subject: 'Mathematics', grade: 'A' },
        { subject: 'Physics', grade: 'B' },
        { subject: 'Biology', grade: 'B' },
      ];
      const state = evaluateNodeEligibility(
        'degree-engineering',
        ctx({ parentNodeId: 'a_level', parentLevelResults: aLevelResults, resultsByLevel: { a_level: aLevelResults } }),
        rules,
      );
      expect(state).toBe('ELIGIBLE');
    });

    it('leaves degree-compsci as plain ELIGIBLE (no extra conditions at all)', () => {
      const stpmResults = [
        { subject: 'Mathematics', grade: 'A' },
        { subject: 'Physics', grade: 'A-' },
        { subject: 'Chemistry', grade: 'A' },
      ];
      const state = evaluateNodeEligibility(
        'degree-compsci',
        ctx({ parentNodeId: 'stpm', parentLevelResults: stpmResults, resultsByLevel: { stpm: stpmResults } }),
        rules,
      );
      expect(state).toBe('ELIGIBLE');
    });
  });

  describe('Foundation (Arts/Science track) — checklist visible from the very first render, not hidden until some SPM result exists', () => {
    it('foundation-arts-track: BM/Sejarah show as missing (not just absent) before any SPM result is entered', () => {
      const checks = explainNodeEligibility('foundation-arts-track', ctx({ parentNodeId: 'spm', parentLevelResults: [] }), rules);
      const bm = checks.find((c) => c.rule === 'Bahasa Melayu pass');
      const sejarah = checks.find((c) => c.rule === 'Sejarah pass');
      expect(bm).toBeDefined();
      expect(bm?.passed).toBe(false);
      expect(bm?.missing).toBe(true);
      expect(sejarah).toBeDefined();
      expect(sejarah?.missing).toBe(true);
    });

    it('foundation-science-track: same BM/Sejarah checks visible from the start too', () => {
      const checks = explainNodeEligibility('foundation-science-track', ctx({ parentNodeId: 'spm', parentLevelResults: [] }), rules);
      expect(checks.find((c) => c.rule === 'Bahasa Melayu pass')?.missing).toBe(true);
      expect(checks.find((c) => c.rule === 'Sejarah pass')?.missing).toBe(true);
    });

    it('foundation-arts-track: BM/Sejarah flip to passed once entered, and the floor checks join once the gate clears', () => {
      const spmResults = [
        { subject: 'Bahasa Melayu', grade: 'C' },
        { subject: 'Sejarah', grade: 'C' },
        { subject: 'English', grade: 'B' },
        { subject: 'Mathematics', grade: 'B' },
        { subject: 'Science', grade: 'B' },
      ];
      const checks = explainNodeEligibility(
        'foundation-arts-track',
        ctx({ parentNodeId: 'spm', parentLevelResults: spmResults, resultsByLevel: { spm: spmResults } }),
        rules,
      );
      expect(checks.find((c) => c.rule === 'Bahasa Melayu pass')?.passed).toBe(true);
      expect(checks.find((c) => c.rule === 'Sejarah pass')?.passed).toBe(true);
      expect(checks.some((c) => c.rule.startsWith('SPM floor'))).toBe(true);
    });

    it('foundation-arts-track: BM/Sejarah show failed (not merely missing) once entered below the bar', () => {
      const spmResults = [
        { subject: 'Bahasa Melayu', grade: 'G' },
        { subject: 'Sejarah', grade: 'D' },
      ];
      const checks = explainNodeEligibility(
        'foundation-arts-track',
        ctx({ parentNodeId: 'spm', parentLevelResults: spmResults, resultsByLevel: { spm: spmResults } }),
        rules,
      );
      const bm = checks.find((c) => c.rule === 'Bahasa Melayu pass');
      expect(bm?.passed).toBe(false);
      expect(bm?.missing).toBe(false);
      // The floor checks don't pile on while the compulsory gate itself is still blocked.
      expect(checks.some((c) => c.rule.startsWith('SPM floor'))).toBe(false);
    });
  });

  describe('Generic Pre-U routes (A-Level, AUSMAT, SACE, CIMP, MUFY, etc.) — checklist visible from the very first render too', () => {
    it.each(['a_level', 'ausmat', 'sace', 'cimp', 'mufy'])('%s: BM/Sejarah show as missing before any SPM result is entered', (nodeId) => {
      const checks = explainNodeEligibility(nodeId, ctx({ parentNodeId: 'spm', parentLevelResults: [] }), rules);
      const bm = checks.find((c) => c.rule === 'Bahasa Melayu pass');
      const sejarah = checks.find((c) => c.rule === 'Sejarah pass');
      expect(bm?.missing).toBe(true);
      expect(bm?.passed).toBe(false);
      expect(sejarah?.missing).toBe(true);
    });

    it('stpm/matrikulasi require a BM credit (not just a pass) — that check is visible from the start too', () => {
      const checks = explainNodeEligibility('stpm', ctx({ parentNodeId: 'spm', parentLevelResults: [] }), rules);
      const bm = checks.find((c) => c.rule === 'Bahasa Melayu credit');
      expect(bm).toBeDefined();
      expect(bm?.missing).toBe(true);
    });

    it('a_level: BM/Sejarah flip to passed once entered, and the floor check joins once the gate clears', () => {
      const spmResults = [
        { subject: 'Bahasa Melayu', grade: 'C' },
        { subject: 'Sejarah', grade: 'C' },
        { subject: 'Mathematics', grade: 'B' },
        { subject: 'Science', grade: 'B' },
        { subject: 'English', grade: 'B' },
      ];
      const checks = explainNodeEligibility(
        'a_level',
        ctx({ parentNodeId: 'spm', parentLevelResults: spmResults, resultsByLevel: { spm: spmResults } }),
        rules,
      );
      expect(checks.find((c) => c.rule === 'Bahasa Melayu pass')?.passed).toBe(true);
      expect(checks.find((c) => c.rule === 'Sejarah pass')?.passed).toBe(true);
      expect(checks.some((c) => c.rule.startsWith('SPM floor'))).toBe(true);
    });
  });
});
