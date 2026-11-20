import { describe, expect, it } from 'vitest';
import type { EligibilityContext } from '../types/eligibility';
import { generateUkEligibilityRules } from './ukEligibility';

const rules = generateUkEligibilityRules();

function findRule(nodeId: string) {
  const rule = rules.find((r) => r.id === `rule-${nodeId}`);
  if (!rule) throw new Error(`no rule for ${nodeId}`);
  return rule;
}

function ctx(overrides: Partial<EligibilityContext>): EligibilityContext {
  return {
    resultsByLevel: {},
    parentLevelResults: [],
    parentNodeId: null,
    ...overrides,
  };
}

function describeFor(nodeId: string, context: EligibilityContext): string {
  const rule = findRule(nodeId);
  return typeof rule.description === 'function' ? rule.description(context) : rule.description;
}

describe('ukEligibility Degree gate: research-covered fields reuse the shared Pre-U checklist (medicine)', () => {
  const meetsBar = [
    { subject: 'Biology', grade: 'B' },
    { subject: 'Chemistry', grade: 'B' },
    { subject: 'Physics', grade: 'B' },
  ];
  const failsBand = [
    { subject: 'Biology', grade: 'A' },
    { subject: 'Chemistry', grade: 'A' },
    { subject: 'Physics', grade: 'D' },
  ];

  it('A-Level: the real BBB/ABC/AAC band bar is enforced against the entered subject grades, not just an open pass once any result exists', () => {
    const rule = findRule('uk-degree-medicine');
    const state = rule.evaluate(ctx({ parentNodeId: 'a_level', parentLevelResults: failsBand }));
    expect(state).not.toBe('ELIGIBLE');
    expect(state).not.toBe('CONDITIONALLY_ELIGIBLE');
  });

  it('A-Level: fully meeting the sourced bar is CONDITIONALLY_ELIGIBLE (Medicine still has real non-academic gates: entrance test, interview, age)', () => {
    const rule = findRule('uk-degree-medicine');
    expect(rule.evaluate(ctx({ parentNodeId: 'a_level', parentLevelResults: meetsBar }))).toBe('CONDITIONALLY_ELIGIBLE');
  });

  it('no result entered yet -> UNKNOWN, never a silent pass', () => {
    const rule = findRule('uk-degree-medicine');
    expect(rule.evaluate(ctx({ parentNodeId: 'a_level' }))).toBe('UNKNOWN');
  });

  it('STPM: checked against the same sourced bar, on the CGPA scale this app actually captures for STPM', () => {
    const rule = findRule('uk-degree-medicine');
    expect(
      rule.evaluate(ctx({ parentNodeId: 'stpm', parentLevelResults: meetsBar, parentAggregateResult: { kind: 'cgpa', value: 3.2 } })),
    ).toBe('CONDITIONALLY_ELIGIBLE');
    expect(
      rule.evaluate(ctx({ parentNodeId: 'stpm', parentLevelResults: meetsBar, parentAggregateResult: { kind: 'cgpa', value: 2.5 } })),
    ).not.toBe('ELIGIBLE');
  });

  it('IBDP: checked against the real 33-point threshold, not the old generic points bar', () => {
    const rule = findRule('uk-degree-medicine');
    const ibdpResults = [
      { subject: 'Biology', grade: '7' },
      { subject: 'Chemistry', grade: '7' },
      { subject: 'Mathematics', grade: '7' },
    ];
    expect(
      rule.evaluate(ctx({ parentNodeId: 'ibdp', parentLevelResults: ibdpResults, parentAggregateResult: { kind: 'points', value: 28 } })),
    ).not.toBe('ELIGIBLE');
    expect(
      rule.evaluate(ctx({ parentNodeId: 'ibdp', parentLevelResults: ibdpResults, parentAggregateResult: { kind: 'points', value: 34 } })),
    ).toBe('CONDITIONALLY_ELIGIBLE');
  });

  it('the checklist is exposed via explain(), sectioned under the preceding programme name — no SPM/IGCSE/IB MYP section for a UK Degree node', () => {
    const rule = findRule('uk-degree-medicine');
    const checks = rule.explain?.(ctx({ parentNodeId: 'a_level', parentLevelResults: meetsBar })) ?? [];
    expect(checks.length).toBeGreaterThan(0);
    expect(checks.every((c) => c.section === 'A-Level')).toBe(true);
  });

  it("the source citation is reworded for the UK — never claims Malaysia-specific sourcing (e.g. 'Malaysian Medical Council') on a UK card", () => {
    const description = describeFor('uk-degree-medicine', ctx({ parentNodeId: 'a_level' }));
    expect(description).not.toContain('Malaysian Medical Council');
    expect(description).toContain("same benchmark used for Malaysia's Degree track");
  });
});

describe('ukEligibility Degree gate: subject-only bar (compsci — Additional Maths OR Maths, AND Science/Technology/Engineering)', () => {
  it('rejects a profile with neither half of the requirement', () => {
    const rule = findRule('uk-degree-compsci');
    const unrelated = [{ subject: 'English', grade: 'B' }];
    expect(rule.evaluate(ctx({ parentNodeId: 'a_level', parentLevelResults: unrelated }))).toBe('INELIGIBLE');
  });

  it('accepts Additional Mathematics plus a Science/Technology/Engineering subject', () => {
    const rule = findRule('uk-degree-compsci');
    const meetsBoth = [
      { subject: 'Additional Mathematics', grade: 'B' },
      { subject: 'Science', grade: 'B' },
    ];
    expect(rule.evaluate(ctx({ parentNodeId: 'a_level', parentLevelResults: meetsBoth }))).toBe('ELIGIBLE');
  });
});

describe('ukEligibility Degree gate: non-research fields and unresolvable parents keep the old generic band/points/ATAR check', () => {
  it("'education' (not in the research workbook) still uses the plain A-Level band bar from entry_rules.json", () => {
    const rule = findRule('uk-degree-education');
    const strongBand = [
      { subject: 'Biology', grade: 'A' },
      { subject: 'Chemistry', grade: 'A' },
      { subject: 'Physics', grade: 'A' },
    ];
    const weakBand = [
      { subject: 'Biology', grade: 'D' },
      { subject: 'Chemistry', grade: 'D' },
      { subject: 'Physics', grade: 'D' },
    ];
    expect(rule.evaluate(ctx({ parentNodeId: 'a_level', parentLevelResults: strongBand }))).toBe('ELIGIBLE');
    expect(rule.evaluate(ctx({ parentNodeId: 'a_level', parentLevelResults: weakBand }))).toBe('INELIGIBLE');
    expect(rule.evaluate(ctx({ parentNodeId: 'a_level' }))).toBe('UNKNOWN');
  });

  it('an unresolvable parent id (no matching programme) falls back to open entry even for a research-covered field', () => {
    const rule = findRule('uk-degree-medicine');
    expect(rule.evaluate(ctx({ parentNodeId: 'uk-unknown-route' }))).toBe('UNKNOWN');
    expect(rule.evaluate(ctx({ parentNodeId: 'uk-unknown-route', parentLevelResults: [{ subject: 'x', grade: 'A' }] }))).toBe('ELIGIBLE');
  });

  it("a Foundation parent (field-specific or the generic Arts/Science tracks) DOES resolve to the 'Foundation' programme, reusing the real Foundation-caveat bar", () => {
    const rule = findRule('uk-degree-medicine');
    const state = rule.evaluate(ctx({ parentNodeId: 'uk-foundation-medicine', parentLevelResults: [{ subject: 'x', grade: 'A' }] }));
    expect(state).not.toBe('UNKNOWN');
    const scienceState = rule.evaluate(ctx({ parentNodeId: 'uk-foundation-science-track', parentLevelResults: [{ subject: 'x', grade: 'A' }] }));
    expect(scienceState).not.toBe('UNKNOWN');
  });
});

describe('ukEligibility Foundation gate: field-specific tracks reuse the real sourced subject bar, generic Arts/Science tracks add their own', () => {
  it('SPM needs 5 credits at C or better, including Mathematics and English (the real UK Foundation Year bar)', () => {
    const rule = findRule('uk-foundation-arts-track');
    const fiveCreditsWithMathsEnglish = [
      { subject: 'Mathematics', grade: 'C' },
      { subject: 'English', grade: 'C' },
      { subject: 'S1', grade: 'C' },
      { subject: 'S2', grade: 'C' },
      { subject: 'S3', grade: 'C' },
    ];
    expect(rule.evaluate(ctx({ parentNodeId: 'spm', parentLevelResults: fiveCreditsWithMathsEnglish }))).toBe('ELIGIBLE');
    expect(rule.evaluate(ctx({ parentNodeId: 'spm', parentLevelResults: fiveCreditsWithMathsEnglish.slice(0, 4) }))).not.toBe('ELIGIBLE');
    expect(rule.evaluate(ctx({ parentNodeId: 'spm', parentLevelResults: [] }))).toBe('UNKNOWN');
  });

  it('IB MYP is read on its own 1-7 scale: five subjects at grade 4+ (and English) to pass the base floor', () => {
    const rule = findRule('uk-foundation-arts-track');
    const five = ['English', 'Mathematics', 'Biology', 'Chemistry', 'Physics'].map((subject) => ({ subject, grade: '5' }));
    expect(rule.evaluate(ctx({ parentNodeId: 'ibmyp', parentLevelResults: five }))).toBe('ELIGIBLE');
    expect(rule.evaluate(ctx({ parentNodeId: 'ibmyp', parentLevelResults: [{ subject: 'Any', grade: '5' }] }))).not.toBe('ELIGIBLE');
  });

  it('uk-foundation-medicine (field-specific) also expects the real sourced Biology/Chemistry subjects on top of the base floor', () => {
    const rule = findRule('uk-foundation-medicine');
    const base = [
      { subject: 'Mathematics', grade: 'C' },
      { subject: 'English', grade: 'C' },
      { subject: 'S1', grade: 'C' },
      { subject: 'S2', grade: 'C' },
      { subject: 'S3', grade: 'C' },
    ];
    const checksWithoutSubjects = rule.explain?.(ctx({ parentNodeId: 'spm', parentLevelResults: base })) ?? [];
    expect(checksWithoutSubjects.some((c) => c.rule.includes('Biology'))).toBe(true);
    expect(rule.evaluate(ctx({ parentNodeId: 'spm', parentLevelResults: base }))).not.toBe('ELIGIBLE');
  });

  it('uk-foundation-science-track additionally requires at least 2 of Biology/Physics/Chemistry on top of the base floor', () => {
    const rule = findRule('uk-foundation-science-track');
    const baseOnly = [
      { subject: 'Mathematics', grade: 'C' },
      { subject: 'English', grade: 'C' },
      { subject: 'S1', grade: 'C' },
      { subject: 'S2', grade: 'C' },
      { subject: 'S3', grade: 'C' },
    ];
    expect(rule.evaluate(ctx({ parentNodeId: 'spm', parentLevelResults: baseOnly }))).not.toBe('ELIGIBLE');

    const withSciences = [...baseOnly, { subject: 'Biology', grade: 'C' }, { subject: 'Chemistry', grade: 'C' }];
    expect(rule.evaluate(ctx({ parentNodeId: 'spm', parentLevelResults: withSciences }))).toBe('ELIGIBLE');
  });

  it('uk-foundation-arts-track has no extra subject requirement beyond the base floor', () => {
    const rule = findRule('uk-foundation-arts-track');
    const baseOnly = [
      { subject: 'Mathematics', grade: 'C' },
      { subject: 'English', grade: 'C' },
      { subject: 'S1', grade: 'C' },
      { subject: 'S2', grade: 'C' },
      { subject: 'S3', grade: 'C' },
    ];
    expect(rule.evaluate(ctx({ parentNodeId: 'spm', parentLevelResults: baseOnly }))).toBe('ELIGIBLE');
  });
});

describe('ukEligibility Navitas Pathway Programme', () => {
  const threeCredits = [
    { subject: 'English', grade: 'C' },
    { subject: 'S1', grade: 'C' },
    { subject: 'S2', grade: 'C' },
    { subject: 'S3', grade: 'D' },
    { subject: 'S4', grade: 'D' },
  ];
  const twoCredits = [
    { subject: 'English', grade: 'C' },
    { subject: 'S1', grade: 'C' },
    { subject: 'S2', grade: 'D' },
    { subject: 'S3', grade: 'D' },
  ];

  it('3 credits (incl. English) is ELIGIBLE for the Navitas 3-credit floor but NOT for the regular 5-credit Foundation floor', () => {
    const navitas = findRule('uk-foundation-navitas');
    const regular = findRule('uk-foundation-arts-track');
    expect(navitas.evaluate(ctx({ parentNodeId: 'spm', parentLevelResults: threeCredits }))).toBe('ELIGIBLE');
    expect(regular.evaluate(ctx({ parentNodeId: 'spm', parentLevelResults: threeCredits }))).not.toBe('ELIGIBLE');
  });

  it('2 credits does not pass Navitas either — the 3-credit floor is real, not open entry', () => {
    const navitas = findRule('uk-foundation-navitas');
    expect(navitas.evaluate(ctx({ parentNodeId: 'spm', parentLevelResults: twoCredits }))).not.toBe('ELIGIBLE');
  });

  it('no result entered yet -> UNKNOWN, never a silent pass', () => {
    const navitas = findRule('uk-foundation-navitas');
    expect(navitas.evaluate(ctx({ parentNodeId: 'spm' }))).toBe('UNKNOWN');
  });

  it('IB MYP is read on its own 1-7 scale: three subjects at grade 4+ with English', () => {
    const navitas = findRule('uk-foundation-navitas');
    const three = ['English', 'Mathematics', 'Biology'].map((subject) => ({ subject, grade: '4' }));
    expect(navitas.evaluate(ctx({ parentNodeId: 'ibmyp', parentLevelResults: three }))).toBe('ELIGIBLE');
    expect(navitas.evaluate(ctx({ parentNodeId: 'ibmyp', parentLevelResults: [{ subject: 'x', grade: '4' }] }))).not.toBe('ELIGIBLE');
  });

  it('uk-degree-navitas-{field} shares the identical academic bar as the regular uk-degree-{field} rule for the same inputs', () => {
    const navitasDegree = findRule('uk-degree-navitas-business');
    const regularDegree = findRule('uk-degree-business');
    const spmResults = [{ subject: 'x', grade: 'A' }];
    expect(navitasDegree.evaluate(ctx({ parentNodeId: 'spm', parentLevelResults: spmResults }))).toBe(
      regularDegree.evaluate(ctx({ parentNodeId: 'spm', parentLevelResults: spmResults })),
    );
  });

  it('no uk-degree-navitas rule exists for the excluded fields (medicine/vetmed/dentistry/pharmacy)', () => {
    expect(rules.find((r) => r.nodeId === 'uk-degree-navitas-medicine')).toBeUndefined();
    expect(rules.find((r) => r.nodeId === 'uk-degree-navitas-vetmed')).toBeUndefined();
    expect(rules.find((r) => r.nodeId === 'uk-degree-navitas-dentistry')).toBeUndefined();
    expect(rules.find((r) => r.nodeId === 'uk-degree-navitas-pharmacy')).toBeUndefined();
  });
});

describe('ukEligibility postgraduate verdict', () => {
  it("Master's and PhD are open entry once a prior degree result exists", () => {
    const master = findRule('uk-master-compsci');
    const phd = findRule('uk-phd-compsci');
    expect(master.evaluate(ctx({ parentNodeId: 'degree-compsci' }))).toBe('UNKNOWN');
    expect(master.evaluate(ctx({ parentNodeId: 'degree-compsci', parentLevelResults: [{ subject: 'x', grade: 'A' }] }))).toBe('ELIGIBLE');
    expect(phd.evaluate(ctx({ parentNodeId: 'uk-master-compsci', parentLevelResults: [{ subject: 'x', grade: 'A' }] }))).toBe('ELIGIBLE');
  });
});
