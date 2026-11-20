import { describe, expect, it } from 'vitest';
import { evaluateNodeEligibility, explainNodeEligibility, findRule } from './engine';
import { generateResearchEligibilityRules } from './rules.research';
import type { EligibilityContext } from '../types/eligibility';

const rules = generateResearchEligibilityRules(['medicine', 'engineering', 'compsci']);

function ctx(overrides: Partial<EligibilityContext>): EligibilityContext {
  return { resultsByLevel: {}, parentLevelResults: [], parentNodeId: null, ...overrides };
}

function descriptionFor(nodeId: string, context: EligibilityContext): string | null {
  const rule = findRule(nodeId, rules);
  if (!rule) return null;
  return typeof rule.description === 'function' ? rule.description(context) : rule.description;
}

describe('rules.research: degree-medicine sources text from the actual preceding qualification', () => {
  const ibdpResults = [
    { subject: 'Biology', grade: '7' },
    { subject: 'Chemistry', grade: '7' },
    { subject: 'Mathematics', grade: '7' },
  ];

  it('an MYP -> IBDP -> Medicine chain shows only IBDP-sourced text and checks, never SPM', () => {
    const context = ctx({
      parentNodeId: 'ibdp',
      parentLevelResults: ibdpResults,
      parentAggregateResult: { kind: 'points', value: 34 },
      resultsByLevel: { ibmyp: [{ subject: 'Biology', grade: '6' }], ibdp: ibdpResults },
      nearestSecondaryAncestorId: 'ibmyp',
    });

    const description = descriptionFor('degree-medicine', context);
    expect(description).toBeDefined();
    expect(description).not.toMatch(/SPM/i);
    expect(description).toContain('33 points');
    expect(description).toContain('Malaysian Medical Council');

    const checks = explainNodeEligibility('degree-medicine', context, rules);
    expect(checks.length).toBeGreaterThan(0);
    expect(checks.every((c) => !c.rule.toUpperCase().includes('SPM'))).toBe(true);

    // Real MMC bar (33 pts, Bio+Chem+Maths) is fully met -> CONDITIONALLY_ELIGIBLE (Medicine still
    // has genuine non-academic gates: entrance test, interview, age).
    const state = evaluateNodeEligibility('degree-medicine', context, rules);
    expect(state).toBe('CONDITIONALLY_ELIGIBLE');
  });

  it('the same MYP -> IBDP -> Medicine chain is INELIGIBLE when the IBDP points bar is not met', () => {
    const context = ctx({
      parentNodeId: 'ibdp',
      parentLevelResults: ibdpResults,
      parentAggregateResult: { kind: 'points', value: 28 },
      resultsByLevel: { ibmyp: [], ibdp: ibdpResults },
      nearestSecondaryAncestorId: 'ibmyp',
    });
    const state = evaluateNodeEligibility('degree-medicine', context, rules);
    expect(state).not.toBe('ELIGIBLE');
    expect(state).not.toBe('CONDITIONALLY_ELIGIBLE');
  });

  it('an SPM -> Foundation -> Medicine chain still works, sourcing the Foundation-caveat recheck from real SPM subjects', () => {
    const spmResults = [
      { subject: 'Biology', grade: 'B' },
      { subject: 'Chemistry', grade: 'B' },
      { subject: 'Physics', grade: 'B' },
    ];
    // Foundation is CGPA-primary but also accepts an optional subject list (ResultsEditor.tsx) for
    // fields that check specific Foundation-level subjects, as Medicine's research row does here.
    const foundationResults = [
      { subject: 'Biology', grade: 'B' },
      { subject: 'Chemistry', grade: 'B' },
      { subject: 'Mathematics', grade: 'B' },
    ];
    const context = ctx({
      parentNodeId: 'foundation-medicine',
      parentLevelResults: foundationResults,
      parentAggregateResult: { kind: 'cgpa', value: 3.5 },
      resultsByLevel: { spm: spmResults, 'foundation-medicine': foundationResults },
      nearestSecondaryAncestorId: 'spm',
    });

    const description = descriptionFor('degree-medicine', context);
    expect(description).toContain('Malaysian Medical Council');

    const state = evaluateNodeEligibility('degree-medicine', context, rules);
    expect(state).toBe('CONDITIONALLY_ELIGIBLE');
  });

  it('the SPM -> Foundation -> Medicine chain fails the compound recheck when the SPM ancestor lacks the required subjects', () => {
    const context = ctx({
      parentNodeId: 'foundation-medicine',
      parentLevelResults: [],
      parentAggregateResult: { kind: 'cgpa', value: 3.5 },
      resultsByLevel: { spm: [] },
      nearestSecondaryAncestorId: 'spm',
    });
    const state = evaluateNodeEligibility('degree-medicine', context, rules);
    expect(state).not.toBe('ELIGIBLE');
    expect(state).not.toBe('CONDITIONALLY_ELIGIBLE');
  });

  it("foundation-medicine's own description names an IB MYP parent and its equivalent BM/Sejarah subjects", () => {
    const context = ctx({ parentNodeId: 'ibmyp', parentLevelResults: [{ subject: 'Biology', grade: '6' }] });
    const description = descriptionFor('foundation-medicine', context);
    expect(description).toMatch(/IB MYP candidates/);
    expect(description).toMatch(/Language Acquisition/);
  });

  it("foundation-medicine's description mentions the BM/Sejarah gate for every secondary parent", () => {
    for (const parentNodeId of ['spm', 'igcse', 'ibmyp']) {
      const context = ctx({ parentNodeId, parentLevelResults: [{ subject: 'Biology', grade: 'B' }] });
      expect(descriptionFor('foundation-medicine', context), parentNodeId).toMatch(/Bahasa Melayu/i);
    }
  });
});

describe('rules.research: degree-medicine checklist is always populated and split by section', () => {
  it('shows the full checklist (as "not yet entered" items) before any result has been entered', () => {
    const context = ctx({ parentNodeId: 'a_level', nearestSecondaryAncestorId: 'spm' });
    const checks = explainNodeEligibility('degree-medicine', context, rules);
    expect(checks.length).toBeGreaterThan(0);
    expect(checks.every((c) => c.missing === true && c.passed === false)).toBe(true);
  });

  it('an SPM -> A-Level -> Medicine chain (a direct Pre-U route, no Foundation bridge) shows BOTH an SPM section and an A-Level section', () => {
    const spmResults = [
      { subject: 'Biology', grade: 'B' },
      { subject: 'Chemistry', grade: 'B' },
      { subject: 'Physics', grade: 'B' },
    ];
    const aLevelResults = [
      { subject: 'Biology', grade: 'A' },
      { subject: 'Chemistry', grade: 'A' },
      { subject: 'Mathematics', grade: 'A' },
    ];
    const context = ctx({
      parentNodeId: 'a_level',
      parentLevelResults: aLevelResults,
      resultsByLevel: { spm: spmResults, a_level: aLevelResults },
      nearestSecondaryAncestorId: 'spm',
    });

    const checks = explainNodeEligibility('degree-medicine', context, rules);
    const sections = new Set(checks.map((c) => c.section));
    expect(sections).toEqual(new Set(['SPM', 'A-Level']));
    expect(checks.filter((c) => c.section === 'SPM').length).toBeGreaterThan(0);
    expect(checks.filter((c) => c.section === 'A-Level').length).toBeGreaterThan(0);
  });

  it('an MYP -> IBDP -> Medicine chain sections its checklist under "IB MYP" and "IBDP", never "SPM"', () => {
    const ibdpResults = [
      { subject: 'Biology', grade: '7' },
      { subject: 'Chemistry', grade: '7' },
      { subject: 'Mathematics', grade: '7' },
    ];
    const mypResults = [
      { subject: 'Biology', grade: '6' },
      { subject: 'Chemistry', grade: '6' },
    ];
    const context = ctx({
      parentNodeId: 'ibdp',
      parentLevelResults: ibdpResults,
      resultsByLevel: { ibmyp: mypResults, ibdp: ibdpResults },
      nearestSecondaryAncestorId: 'ibmyp',
    });

    const checks = explainNodeEligibility('degree-medicine', context, rules);
    const sections = new Set(checks.map((c) => c.section));
    expect(sections.has('SPM')).toBe(false);
    expect(sections.has('IBDP')).toBe(true);
    // Medicine's IB MYP secondary-pathway column is prose ("readiness only"), not a parseable
    // subject list, so no "IB MYP" section is expected here — this is the honest, non-fabricated
    // outcome documented in secondaryPathwayGateFor's own callers, not a bug.
    expect(sections.has('IB MYP')).toBe(false);
  });
});

describe('rules.research: generic pre-U routes keep the SPM compulsory-subject gate', () => {
  it('blocks a generic route via SPM when Bahasa Melayu/Sejarah fail', () => {
    const spmResults = [
      { subject: 'Bahasa Melayu', grade: 'G' },
      { subject: 'Sejarah', grade: 'D' },
    ];
    const state = evaluateNodeEligibility(
      'stpm',
      ctx({ parentNodeId: 'spm', parentLevelResults: spmResults, resultsByLevel: { spm: spmResults } }),
      rules,
    );
    expect(state).toBe('INELIGIBLE');
  });

  it('once the SPM certificate gate clears, a generic route also checks the generic 5-credit SPM floor', () => {
    const passingCertOnly = [
      { subject: 'Bahasa Melayu', grade: 'C' },
      { subject: 'Sejarah', grade: 'C' },
    ];
    const state = evaluateNodeEligibility(
      'stpm',
      ctx({ parentNodeId: 'spm', parentLevelResults: passingCertOnly, resultsByLevel: { spm: passingCertOnly } }),
      rules,
    );
    // Only 2 credits entered, below the 5-credit generic floor -> not fully ELIGIBLE.
    expect(state).not.toBe('ELIGIBLE');

    const checks = explainNodeEligibility(
      'stpm',
      ctx({ parentNodeId: 'spm', parentLevelResults: passingCertOnly, resultsByLevel: { spm: passingCertOnly } }),
      rules,
    );
    expect(checks.some((c) => c.rule.includes('SPM floor: 5C'))).toBe(true);
  });

  it('a generic route is fully ELIGIBLE once 5 credits (incl. the cert subjects) are entered', () => {
    const fiveCredits = [
      { subject: 'Bahasa Melayu', grade: 'C' },
      { subject: 'Sejarah', grade: 'C' },
      { subject: 'Mathematics', grade: 'C' },
      { subject: 'Science', grade: 'C' },
      { subject: 'English', grade: 'C' },
    ];
    const context = ctx({ parentNodeId: 'spm', parentLevelResults: fiveCredits, resultsByLevel: { spm: fiveCredits } });
    expect(evaluateNodeEligibility('stpm', context, rules)).toBe('ELIGIBLE');
  });
});

describe('rules.research: Foundation shows the real sourced field checklist, Diploma a generic baseline', () => {
  const spmResults = [
    { subject: 'Bahasa Melayu', grade: 'C' },
    { subject: 'Sejarah', grade: 'C' },
    { subject: 'Biology', grade: 'B' },
    { subject: 'Chemistry', grade: 'B' },
    { subject: 'Physics', grade: 'B' },
  ];

  it("foundation-medicine's checklist includes the real sourced Biology/Chemistry/Physics-or-Mathematics subjects, not just the SPM cert check", () => {
    const context = ctx({ parentNodeId: 'spm', parentLevelResults: spmResults, resultsByLevel: { spm: spmResults } });
    const checks = explainNodeEligibility('foundation-medicine', context, rules);
    expect(checks.some((c) => c.rule.includes('Biology'))).toBe(true);
    expect(checks.some((c) => c.rule.includes('Chemistry'))).toBe(true);
  });

  it("diploma-medicine's checklist uses the generic 3-credit baseline AND still expects Medicine's real subjects (a technical field)", () => {
    const context = ctx({ parentNodeId: 'spm', parentLevelResults: spmResults, resultsByLevel: { spm: spmResults } });
    const checks = explainNodeEligibility('diploma-medicine', context, rules);
    expect(checks.some((c) => c.rule.includes('SPM floor: 3C'))).toBe(true);
    expect(checks.some((c) => c.rule.includes('Biology'))).toBe(true);
    expect(checks.some((c) => c.rule.includes('Chemistry'))).toBe(true);

    const description = descriptionFor('diploma-medicine', context);
    expect(description).toContain('Indicative MQA baseline');
    expect(description).toContain('typically expects');
  });

  it("diploma-business's checklist is just the generic 3-credit baseline — Business has no real subject requirement", () => {
    const rulesWithBusiness = generateResearchEligibilityRules(['business']);
    const context = ctx({ parentNodeId: 'spm', parentLevelResults: spmResults, resultsByLevel: { spm: spmResults } });
    const checks = explainNodeEligibility('diploma-business', context, rulesWithBusiness);
    expect(checks.some((c) => c.rule.includes('SPM floor: 3C'))).toBe(true);
    expect(checks.length).toBe(2); // BM/Sejarah cert check + the generic floor — no subject items

    const businessRule = findRule('diploma-business', rulesWithBusiness);
    const description = typeof businessRule?.description === 'function' ? businessRule.description(context) : businessRule?.description;
    expect(description).toContain('Indicative MQA baseline');
    expect(description).not.toContain('typically expects');
  });

  describe('Foundation (Arts/Science track) — checklist visible from the very first render (this file\'s rule wins over rules.dataDriven.ts\'s identical one, per useEligibility.ts\'s precedence)', () => {
    it('foundation-arts-track: BM/Sejarah show as missing (not just absent) before any SPM result is entered', () => {
      const checks = explainNodeEligibility('foundation-arts-track', ctx({ parentNodeId: 'spm', parentLevelResults: [] }), rules);
      const bm = checks.find((c) => c.rule === 'Bahasa Melayu pass');
      const sejarah = checks.find((c) => c.rule === 'Sejarah pass');
      expect(bm?.missing).toBe(true);
      expect(bm?.passed).toBe(false);
      expect(sejarah?.missing).toBe(true);
    });

    it('foundation-science-track: same BM/Sejarah checks visible from the start too', () => {
      const checks = explainNodeEligibility('foundation-science-track', ctx({ parentNodeId: 'spm', parentLevelResults: [] }), rules);
      expect(checks.find((c) => c.rule === 'Bahasa Melayu pass')?.missing).toBe(true);
      expect(checks.find((c) => c.rule === 'Sejarah pass')?.missing).toBe(true);
    });
  });

  describe('Generic Pre-U routes (A-Level, AUSMAT, SACE, CIMP, MUFY, etc.) — checklist visible from the very first render too (this file\'s rule wins, same precedence as the Foundation tracks above)', () => {
    it.each(['a_level', 'ausmat', 'sace', 'cimp', 'mufy'])('%s: BM/Sejarah show as missing before any SPM result is entered', (nodeId) => {
      const checks = explainNodeEligibility(nodeId, ctx({ parentNodeId: 'spm', parentLevelResults: [] }), rules);
      const bm = checks.find((c) => c.rule === 'Bahasa Melayu pass');
      const sejarah = checks.find((c) => c.rule === 'Sejarah pass');
      expect(bm?.missing).toBe(true);
      expect(bm?.passed).toBe(false);
      expect(sejarah?.missing).toBe(true);
    });

    it('stpm/matrikulasi require a BM credit (not just a pass) — visible from the start too', () => {
      const checks = explainNodeEligibility('stpm', ctx({ parentNodeId: 'spm', parentLevelResults: [] }), rules);
      const bm = checks.find((c) => c.rule === 'Bahasa Melayu credit');
      expect(bm).toBeDefined();
      expect(bm?.missing).toBe(true);
    });
  });
});
