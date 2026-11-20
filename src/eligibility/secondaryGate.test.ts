import { describe, expect, it } from 'vitest';
import { evaluateNodeEligibility, explainNodeEligibility } from './engine';
import { generateResearchEligibilityRules } from './rules.research';
import { secondaryCertificateChecks, secondaryCertificateGate, secondaryFloorChecks } from './secondaryGate';
import type { EligibilityContext } from '../types/eligibility';

const rules = generateResearchEligibilityRules(['compsci', 'medicine']);
const ctx = (overrides: Partial<EligibilityContext>): EligibilityContext => ({ resultsByLevel: {}, parentLevelResults: [], parentNodeId: null, ...overrides });

const igcse = (rows: [string, string][]) => rows.map(([subject, grade]) => ({ subject, grade }));

describe('secondaryCertificateChecks', () => {
  it('reads IGCSE Malay and History as the Bahasa Melayu + Sejarah pass', () => {
    const [bm, sejarah] = secondaryCertificateChecks('igcse', igcse([['Malay – First Language', 'D'], ['History', 'G']]), false);
    expect(bm).toMatchObject({ rule: 'Bahasa Melayu (Malay) pass', passed: true });
    expect(sejarah).toMatchObject({ rule: 'Sejarah (History) pass', passed: true });
  });

  it('shows each subject as not yet entered, not failed, before anything is entered', () => {
    const checks = secondaryCertificateChecks('igcse', [], false);
    expect(checks.every((c) => c.missing && !c.passed)).toBe(true);
  });

  it('fails an ungraded History and asks for a credit in Malay when the route needs one', () => {
    const checks = secondaryCertificateChecks('igcse', igcse([['Malay – Foreign Language', 'D'], ['History', 'U']]), true);
    expect(checks[0]).toMatchObject({ rule: 'Bahasa Melayu (Malay) credit', passed: false });
    expect(checks[1].passed).toBe(false);
  });

  it('maps IB MYP Language Acquisition and Individuals and Societies the same way, on the 1-7 scale', () => {
    const checks = secondaryCertificateChecks('ibmyp', igcse([['Language Acquisition', '3'], ['Individuals and Societies', '2']]), false);
    expect(checks[0].passed).toBe(true);
    expect(checks[1].passed).toBe(false);
  });

  it('keeps the original SPM behaviour', () => {
    const checks = secondaryCertificateChecks('spm', igcse([['Bahasa Melayu', 'E'], ['Sejarah', 'E']]), false);
    expect(checks.map((c) => c.rule)).toEqual(['Bahasa Melayu pass', 'Sejarah pass']);
    expect(checks.every((c) => c.passed)).toBe(true);
  });
});

describe('secondaryCertificateGate', () => {
  it('is unknown until both subjects are in, then blocked or clear', () => {
    expect(secondaryCertificateGate('igcse', igcse([['History', 'C']]))).toEqual({ unknown: true, blocked: false });
    expect(secondaryCertificateGate('igcse', igcse([['History', 'U'], ['Malay – First Language', 'C']]))).toEqual({ unknown: false, blocked: true });
    expect(secondaryCertificateGate('igcse', igcse([['History', 'C'], ['Malay – First Language', 'C']]))).toEqual({ unknown: false, blocked: false });
  });
});

describe('secondaryFloorChecks', () => {
  const five = (grade: string) => igcse(['English', 'Mathematics', 'Biology', 'Chemistry', 'Physics'].map((s) => [s, grade] as [string, string]));

  it('counts IGCSE credits at grade C or above and labels the floor IGCSE', () => {
    const pass = secondaryFloorChecks('igcse', five('C'), { credits: '5C' });
    expect(pass[0]).toMatchObject({ rule: 'IGCSE floor: 5C', passed: true });
    expect(secondaryFloorChecks('igcse', five('D'), { credits: '5C' })[0].passed).toBe(false);
  });

  it('counts IB MYP subjects at grade 4 or above', () => {
    expect(secondaryFloorChecks('ibmyp', five('4'), { credits: '5C' })[0].passed).toBe(true);
    expect(secondaryFloorChecks('ibmyp', five('3'), { credits: '5C' })[0].passed).toBe(false);
  });
});

describe('Foundation entry from IGCSE shows the same checklist shape as SPM', () => {
  const results = igcse([['Malay – First Language', 'C'], ['History', 'C'], ['English', 'B'], ['Mathematics', 'B'], ['Biology', 'C'], ['Chemistry', 'C'], ['Physics', 'C']]);

  it('lists the Bahasa Melayu + Sejarah items and the credit floor for a not-field-scoped Foundation track', () => {
    const checks = explainNodeEligibility('foundation-arts-track', ctx({ parentNodeId: 'igcse', parentLevelResults: results }), rules);
    expect(checks.map((c) => c.rule)).toEqual(['Bahasa Melayu (Malay) pass', 'Sejarah (History) pass', 'IGCSE floor: 5C']);
    expect(checks.every((c) => c.passed)).toBe(true);
    expect(evaluateNodeEligibility('foundation-arts-track', ctx({ parentNodeId: 'igcse', parentLevelResults: results }), rules)).toBe('ELIGIBLE');
  });

  it('shows the pending items from the first render and blocks entry when History is ungraded', () => {
    const empty = explainNodeEligibility('foundation-arts-track', ctx({ parentNodeId: 'igcse' }), rules);
    expect(empty.map((c) => c.rule)).toEqual(['Bahasa Melayu (Malay) pass', 'Sejarah (History) pass', 'IGCSE floor: 5C']);
    expect(empty.every((c) => c.missing && !c.passed)).toBe(true);
    const blocked = ctx({ parentNodeId: 'igcse', parentLevelResults: igcse([['Malay – First Language', 'C'], ['History', 'U']]) });
    expect(evaluateNodeEligibility('foundation-arts-track', blocked, rules)).toBe('INELIGIBLE');
  });

  it('adds the field subject checks for a field Foundation, after one combined certificate item', () => {
    const checks = explainNodeEligibility('foundation-medicine', ctx({ parentNodeId: 'igcse', parentLevelResults: results }), rules);
    expect(checks[0].rule).toMatch(/^Bahasa Melayu \+ Sejarah pass \(Malay \+ History, IGCSE\)/);
    expect(checks.length).toBeGreaterThan(1);
  });

  it('Diploma uses the 3-credit generic floor on the IGCSE scale', () => {
    const checks = explainNodeEligibility('diploma-compsci', ctx({ parentNodeId: 'igcse', parentLevelResults: results }), rules);
    expect(checks.some((c) => c.rule === 'IGCSE floor: 3C')).toBe(true);
  });
});
