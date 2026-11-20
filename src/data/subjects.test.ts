import { describe, expect, it } from 'vitest';
import {
  ALEVEL_SUBJECTS,
  AUSMAT_SUBJECTS,
  CIMP_SUBJECTS,
  IBDP_SUBJECTS,
  IGCSE_SUBJECTS,
  MUFY_SUBJECTS,
  MYP_SUBJECTS,
  SACE_SUBJECTS,
  STPM_SUBJECTS,
  SUBJECTS,
  UEC_SUBJECTS,
} from './subjects';

/** Row counts as extracted from Qualification_Subjects_and_Scoring_Master_2026_v2.xlsx, after
 * dropping each sheet's trailing "meta" row (e.g. "SPM grading system") and, for SPM, merging
 * Pendidikan Islam/Pendidikan Moral into the app's existing combined entry. A future re-extraction
 * that silently drops rows (a bad meta-filter, a translation collision) should fail this. */
const EXPECTED_COUNTS: Record<string, number> = {
  SPM: 35,
  IGCSE: 66,
  'A-Level': 53,
  AUSMAT: 23,
  SACE: 83,
  CIMP: 23,
  MUFY: 20,
  IBDP: 42,
  UEC: 25,
  STPM: 32,
};

describe('extracted subject lists', () => {
  it.each([
    ['SPM', SUBJECTS],
    ['IGCSE', IGCSE_SUBJECTS],
    ['A-Level', ALEVEL_SUBJECTS],
    ['AUSMAT', AUSMAT_SUBJECTS],
    ['SACE', SACE_SUBJECTS],
    ['CIMP', CIMP_SUBJECTS],
    ['MUFY', MUFY_SUBJECTS],
    ['IBDP', IBDP_SUBJECTS],
    ['UEC', UEC_SUBJECTS],
    ['STPM', STPM_SUBJECTS],
  ])('%s matches the extracted row count and has no duplicates', (name, list) => {
    expect(list.length).toBe(EXPECTED_COUNTS[name]);
    expect(new Set(list).size).toBe(list.length);
  });

  it('SPM subjects are translated to English where the app already has an established name, keeping electives with no existing convention as sourced', () => {
    expect(SUBJECTS).toContain('Mathematics');
    expect(SUBJECTS).toContain('Additional Mathematics');
    expect(SUBJECTS).toContain('Physics');
    expect(SUBJECTS).toContain('Chemistry');
    expect(SUBJECTS).toContain('Biology');
    expect(SUBJECTS).toContain('Pendidikan Islam / Moral');
    expect(SUBJECTS).not.toContain('Matematik');
    expect(SUBJECTS).not.toContain('Pendidikan Islam');
    expect(SUBJECTS).not.toContain('Pendidikan Moral');
  });

  it('STPM subjects are translated to English for the core science/commerce subjects eligibility checks key on', () => {
    expect(STPM_SUBJECTS).toContain('Biology');
    expect(STPM_SUBJECTS).toContain('Chemistry');
    expect(STPM_SUBJECTS).toContain('Physics');
    expect(STPM_SUBJECTS).toContain('Economics');
    expect(STPM_SUBJECTS).not.toContain('Biologi');
    expect(STPM_SUBJECTS).not.toContain('Kimia');
    expect(STPM_SUBJECTS).not.toContain('Fizik');
  });

  it('IB MYP keeps its existing per-science split rather than the workbook\'s group-level "Sciences" entry', () => {
    expect(MYP_SUBJECTS).toContain('Biology');
    expect(MYP_SUBJECTS).toContain('Chemistry');
    expect(MYP_SUBJECTS).toContain('Physics');
    expect(MYP_SUBJECTS).not.toContain('Sciences');
  });

  it('no two qualification subject lists are identical (each is a real, distinct curriculum)', () => {
    const lists: [string, string[]][] = [
      ['SPM', SUBJECTS],
      ['IGCSE', IGCSE_SUBJECTS],
      ['IB MYP', MYP_SUBJECTS],
      ['A-Level', ALEVEL_SUBJECTS],
      ['AUSMAT', AUSMAT_SUBJECTS],
      ['SACE', SACE_SUBJECTS],
      ['CIMP', CIMP_SUBJECTS],
      ['MUFY', MUFY_SUBJECTS],
      ['IBDP', IBDP_SUBJECTS],
      ['UEC', UEC_SUBJECTS],
      ['STPM', STPM_SUBJECTS],
    ];
    for (let i = 0; i < lists.length; i++) {
      for (let j = i + 1; j < lists.length; j++) {
        expect(lists[i][1], `${lists[i][0]} vs ${lists[j][0]}`).not.toEqual(lists[j][1]);
      }
    }
  });
});
