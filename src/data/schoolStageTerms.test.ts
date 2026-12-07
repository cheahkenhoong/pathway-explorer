import { describe, expect, it } from 'vitest';
import { schoolStageTerms } from './schoolStageTerms';

describe('schoolStageTerms', () => {
  it("uses Malaysia's words until a country is chosen", () => {
    expect(schoolStageTerms(null)).toEqual({ secondary: 'Secondary School', preuExamples: 'STPM, UEC, A-Level' });
    expect(schoolStageTerms('MY')).toEqual(schoolStageTerms(null));
  });
  it('changes the school word and the Pre-University examples with the country', () => {
    expect(schoolStageTerms('ID').secondary).toBe('High School');
    expect(schoolStageTerms('CN').secondary).toBe('Middle School');
    for (const c of ['SG', 'ID', 'CN', 'IN', 'OTHER'] as const) expect(schoolStageTerms(c).preuExamples).not.toContain('STPM');
  });
});
