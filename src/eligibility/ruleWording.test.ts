import { describe, expect, it } from 'vitest';
import { plainRuleLabel } from './ruleWording';

describe('plainRuleLabel', () => {
  it('turns a credit floor into plain words', () => {
    expect(plainRuleLabel('SPM floor: 5C')).toBe('5 credits required');
    expect(plainRuleLabel('IGCSE floor: 3C')).toBe('3 credits required');
    expect(plainRuleLabel('SPM floor: 5B')).toBe('5 subjects at grade B or above required');
  });

  it('turns the IB MYP floor into plain words', () => {
    expect(plainRuleLabel('MYP floor: 5 subjects at grade 4+')).toBe('5 subjects at grade 4 or above required');
  });

  it('leaves every other item as written', () => {
    expect(plainRuleLabel('Bahasa Melayu pass')).toBe('Bahasa Melayu pass');
    expect(plainRuleLabel('Credit in Mathematics')).toBe('Credit in Mathematics');
  });
});
