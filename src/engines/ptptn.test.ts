import { describe, expect, it } from 'vitest';
import type { GraphNode } from '../types/graph';
import { universities } from '../graph/pathwayData';
import {
  ptptnAnnualAmount,
  ptptnFundingTier,
  ptptnInstitutionType,
  ptptnLoanRowFor,
  ptptnLoanUnavailableReason,
  ptptnLoanUnavailableNotes,
  ptptnProgrammeYears,
  ptptnStudyLevelForNode,
} from './ptptn';

const um = universities.find((u) => u.id === 'um')!; // IPTA (PUBLIC)
const utar = universities.find((u) => u.id === 'utar')!; // IPTS, PTPTN-whitelisted for Foundation
const sunway = universities.find((u) => u.id === 'sunway')!; // IPTS, NOT whitelisted for Foundation

function node(id: string, overrides: Partial<GraphNode> = {}): GraphNode {
  return {
    id,
    type: 'programme',
    name: id,
    countryOrigin: 'MY',
    countryDestination: 'MY',
    ...overrides,
  };
}

describe('ptptnInstitutionType', () => {
  it('PUBLIC scholarship_profile is IPTA, everything else is IPTS', () => {
    expect(ptptnInstitutionType(um)).toBe('IPTA');
    expect(ptptnInstitutionType(utar)).toBe('IPTS');
    expect(ptptnInstitutionType(sunway)).toBe('IPTS');
  });
});

describe('ptptnStudyLevelForNode', () => {
  it('classifies Foundation/Diploma/Degree/Master/PhD MY nodes correctly', () => {
    expect(ptptnStudyLevelForNode(node('foundation-business', { field: 'business' }))).toBe('foundation');
    expect(ptptnStudyLevelForNode(node('diploma-dentistry', { field: 'dentistry' }))).toBe('diploma_health');
    expect(ptptnStudyLevelForNode(node('diploma-business', { field: 'business' }))).toBe('diploma');
    expect(ptptnStudyLevelForNode(node('degree-medicine', { field: 'medicine' }))).toBe('bachelor_medicine');
    expect(ptptnStudyLevelForNode(node('degree-dentistry', { field: 'dentistry' }))).toBe('bachelor_health');
    expect(ptptnStudyLevelForNode(node('degree-compsci', { field: 'compsci' }))).toBe('bachelor_science');
    expect(ptptnStudyLevelForNode(node('degree-business', { field: 'business' }))).toBe('bachelor_arts');
    expect(ptptnStudyLevelForNode(node('master-business', { field: 'business' }))).toBe('masters');
    expect(ptptnStudyLevelForNode(node('phd-business', { field: 'business' }))).toBe('phd');
  });

  it('returns null for Pre-U routes, secondary quals, and UK/AU-destination nodes — PTPTN never funds these', () => {
    expect(ptptnStudyLevelForNode(node('spm'))).toBeNull();
    expect(ptptnStudyLevelForNode(node('stpm'))).toBeNull();
    expect(ptptnStudyLevelForNode(node('a_level'))).toBeNull();
    expect(ptptnStudyLevelForNode(node('uk-degree-business', { field: 'business', countryDestination: 'UK' }))).toBeNull();
    expect(ptptnStudyLevelForNode(node('au-degree-business', { field: 'business', countryDestination: 'AU' }))).toBeNull();
  });
});

describe('ptptnLoanRowFor', () => {
  it('IPTA has no Foundation row at all — never eligible regardless of institution', () => {
    expect(ptptnLoanRowFor('foundation', um)).toBeNull();
  });

  it('IPTS Foundation is only eligible at the PTPTN-approved whitelist', () => {
    expect(ptptnLoanRowFor('foundation', utar)).not.toBeNull();
    expect(ptptnLoanRowFor('foundation', sunway)).toBeNull();
  });

  it('IPTA falls back to the generic Bachelor\'s-Science row for Medicine/Health (no dedicated IPTA row exists)', () => {
    const fallback = ptptnLoanRowFor('bachelor_science', um);
    expect(ptptnLoanRowFor('bachelor_medicine', um)).toEqual(fallback);
    expect(ptptnLoanRowFor('bachelor_health', um)).toEqual(fallback);
  });

  it('IPTS has its own real Medicine (RM50k) and Health-Sciences rows, distinct from Bachelor\'s-Science', () => {
    const medicine = ptptnLoanRowFor('bachelor_medicine', sunway);
    const health = ptptnLoanRowFor('bachelor_health', sunway);
    const science = ptptnLoanRowFor('bachelor_science', sunway);
    expect(medicine?.max).toBe(50000);
    expect(health).not.toEqual(science);
    expect(medicine).not.toEqual(science);
  });

  it('IPTA falls back to the generic Diploma row for Diploma-Health', () => {
    expect(ptptnLoanRowFor('diploma_health', um)).toEqual(ptptnLoanRowFor('diploma', um));
  });

  it("Master's/PhD are IPTA-only — IPTS never funds them under the ordinary schedule", () => {
    expect(ptptnLoanRowFor('masters', um)).not.toBeNull();
    expect(ptptnLoanRowFor('phd', um)).not.toBeNull();
    expect(ptptnLoanRowFor('masters', sunway)).toBeNull();
    expect(ptptnLoanRowFor('phd', sunway)).toBeNull();
  });
});

describe('ptptnLoanUnavailableReason', () => {
  it('explains why, for the cases that are genuinely unavailable', () => {
    expect(ptptnLoanUnavailableReason('foundation', um)).toContain('public universities');
    expect(ptptnLoanUnavailableReason('foundation', sunway)).toContain('PTPTN-approved private institutions');
    expect(ptptnLoanUnavailableReason('masters', sunway)).toContain("Master's");
  });

  it('returns null when the combination IS funded', () => {
    expect(ptptnLoanUnavailableReason('foundation', utar)).toBeNull();
    expect(ptptnLoanUnavailableReason('bachelor_arts', um)).toBeNull();
  });
});

describe('ptptnFundingTier', () => {
  it('maps STR/income category to the right funding tier, only for Malaysian origin', () => {
    expect(ptptnFundingTier({ originCountry: 'MY', incomeCategory: 'str' })).toBe('max');
    expect(ptptnFundingTier({ originCountry: 'MY', incomeCategory: 'below_8000' })).toBe('tier75');
    expect(ptptnFundingTier({ originCountry: 'MY', incomeCategory: 'at_or_above_8000' })).toBe('tier50');
    expect(ptptnFundingTier({ originCountry: 'MY', incomeCategory: 'above_ceiling' })).toBeNull();
    expect(ptptnFundingTier({ originCountry: 'MY', incomeCategory: null })).toBeNull();
  });

  it('is always null for a non-Malaysian origin, regardless of income category', () => {
    expect(ptptnFundingTier({ originCountry: 'SG', incomeCategory: 'str' })).toBeNull();
  });
});

describe('ptptnAnnualAmount', () => {
  it('picks the right column for each tier', () => {
    const row = { max: 100, tier75: 75, tier50: 50 };
    expect(ptptnAnnualAmount(row, 'max')).toBe(100);
    expect(ptptnAnnualAmount(row, 'tier75')).toBe(75);
    expect(ptptnAnnualAmount(row, 'tier50')).toBe(50);
  });
});

describe('ptptnProgrammeYears', () => {
  it('rounds months to the nearest whole year, minimum 1', () => {
    expect(ptptnProgrammeYears(12)).toBe(1);
    expect(ptptnProgrammeYears(18)).toBe(2);
    expect(ptptnProgrammeYears(36)).toBe(3);
    expect(ptptnProgrammeYears(6)).toBe(1);
    expect(ptptnProgrammeYears(0)).toBe(1);
  });
});

describe('ptptnLoanUnavailableNotes', () => {
  it('gives short bullet points for Foundation at an unapproved private institution', () => {
    const notes = ptptnLoanUnavailableNotes('foundation', sunway);
    expect(notes).toHaveLength(2);
    expect(notes![0]).toContain('PTPTN-approved private institutions');
    expect(notes![1]).toContain('XMUM');
    expect(notes!.join(' ').length).toBeLessThan(330);
  });

  it('is null when PTPTN does fund the combination', () => {
    expect(ptptnLoanUnavailableNotes('foundation', utar)).toBeNull();
  });
});
