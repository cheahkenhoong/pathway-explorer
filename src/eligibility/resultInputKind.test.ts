import { describe, expect, it } from 'vitest';
import { resultInputKindFor, subjectGradeKindFor, subjectGradeOptionsFor, subjectListFor } from './resultInputKind';

describe('subjectGradeOptionsFor', () => {
  it("SPM uses the real 2023-revamped 10-band scale — no B-/C-/F, lowest grade is G", () => {
    const grades = subjectGradeOptionsFor('spm');
    expect(grades).toEqual(['A+', 'A', 'A-', 'B+', 'B', 'C+', 'C', 'D', 'E', 'G']);
    expect(grades).not.toContain('B-');
    expect(grades).not.toContain('C-');
    expect(grades).not.toContain('F');
  });

  it('IGCSE uses the real Cambridge A*-G(+U) scale — no +/- variants', () => {
    const grades = subjectGradeOptionsFor('igcse');
    expect(grades).toEqual(['A*', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'U']);
    expect(grades).not.toContain('A+');
    expect(grades).not.toContain('B-');
  });

  it('UEC keeps its own distinct A1-F9 scale, unaffected by the SPM/IGCSE fix', () => {
    expect(subjectGradeOptionsFor('uec')).toEqual(['A1', 'A2', 'B3', 'B4', 'B5', 'B6', 'C7', 'C8', 'F9']);
  });
});

describe('resultInputKindFor', () => {
  it('IB MYP is an aggregate /56 points input (plus an optional per-subject list — see subjectListFor)', () => {
    expect(resultInputKindFor('ibmyp')).toBe('myp_points');
  });

  it('SPM/IGCSE stay subject-by-subject', () => {
    expect(resultInputKindFor('spm')).toBe('subjects');
    expect(resultInputKindFor('igcse')).toBe('subjects');
  });

  it('a UK/AU Degree node has no results input at all — nothing downstream ever reads it', () => {
    expect(resultInputKindFor('uk-degree-medicine')).toBe('none');
    expect(resultInputKindFor('au-degree-medicine')).toBe('none');
  });

  it("a MY Degree node gets a CGPA input — feeds the Master's merit-tier engine", () => {
    expect(resultInputKindFor('degree-medicine')).toBe('cgpa');
  });

  it('a Diploma node keeps its CGPA input — unlike Degree, its subjects feed the next Degree card\'s checklist', () => {
    expect(resultInputKindFor('diploma-medicine')).toBe('cgpa');
  });
});

describe('subjectListFor', () => {
  it('SPM and IGCSE do not share a subject list', () => {
    const spmSubjects = subjectListFor('spm');
    const igcseSubjects = subjectListFor('igcse');
    expect(spmSubjects).not.toEqual(igcseSubjects);
    expect(spmSubjects).toContain('Bahasa Melayu');
    expect(igcseSubjects).not.toContain('Bahasa Melayu');
  });

  it('IGCSE includes the subjects gated fields actually check (Biology/Chemistry/Physics/Additional Mathematics/English)', () => {
    // Real Cambridge syllabus naming has no bare "English" entry (English – First Language,
    // English as a Second Language, ...) — matchesSubject's substring aliasing still matches
    // these against a plain "English" requirement (see engines/eligibility.test.ts), so this
    // checks for the real syllabus name rather than the old app-invented "English" entry.
    const subjects = subjectListFor('igcse');
    for (const s of ['English – First Language', 'Mathematics', 'Mathematics – Additional', 'Biology', 'Chemistry', 'Physics']) {
      expect(subjects).toContain(s);
    }
  });

  it('IB MYP has its own subject list, including the STEM subjects gated fields check', () => {
    const subjects = subjectListFor('ibmyp');
    expect(subjects).not.toEqual(subjectListFor('spm'));
    for (const s of ['English', 'Mathematics', 'Biology', 'Chemistry', 'Physics']) {
      expect(subjects).toContain(s);
    }
  });

  it('IB MYP uses the real 1-7 achievement scale for its subjects', () => {
    expect(subjectGradeOptionsFor('ibmyp')).toEqual(['7', '6', '5', '4', '3', '2', '1']);
  });

  it('A-Level, AUSMAT, SACE, STPM, UEC, IBDP, CIMP, and MUFY each get their own real subject list, no longer falling back to SPM\'s', () => {
    const spm = subjectListFor('spm');
    for (const id of ['a_level', 'ausmat', 'sace', 'stpm', 'uec', 'ibdp', 'cimp', 'mufy']) {
      const list = subjectListFor(id);
      expect(list.length).toBeGreaterThan(0);
      expect(list).not.toEqual(spm);
    }
    // A-Level/AUSMAT/SACE are the clearest case: these never genuinely offer Bahasa Melayu, so
    // its presence would mean they're still silently reusing SPM's list.
    for (const id of ['a_level', 'ausmat', 'sace']) {
      expect(subjectListFor(id)).not.toContain('Bahasa Melayu');
    }
  });

  it('STPM uses its own real grade scale (no A+/E, has D+)', () => {
    const grades = subjectGradeOptionsFor('stpm');
    expect(grades).toContain('D+');
    expect(grades).not.toContain('A+');
    expect(grades).not.toContain('E');
  });

  it('AUSMAT and SACE get their own best-effort grade scales', () => {
    expect(subjectGradeOptionsFor('ausmat')).toEqual(['A', 'B', 'C', 'D', 'E']);
    expect(subjectGradeOptionsFor('sace')).toContain('A+');
  });
});

describe('subjectGradeKindFor', () => {
  it('CIMP and MUFY are percent-scored, not letter-scored', () => {
    expect(subjectGradeKindFor('cimp')).toBe('percent');
    expect(subjectGradeKindFor('mufy')).toBe('percent');
  });

  it('every other qualification stays letter-scored', () => {
    for (const id of ['spm', 'igcse', 'a_level', 'stpm', 'ausmat', 'sace', 'uec', 'ibmyp', 'ibdp']) {
      expect(subjectGradeKindFor(id)).toBe('letter');
    }
  });
});
