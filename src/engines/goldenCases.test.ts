/**
 * Golden test cases — SPEC.md §8. Run against the real pathway-data JSON, not fixtures,
 * so a data refresh that breaks an assumption is caught here.
 */
import { describe, expect, it } from 'vitest';
import feesJson from '../pathway-data/fees.json';
import universitiesJson from '../pathway-data/universities.json';
import entryRulesJson from '../pathway-data/entry_rules.json';
import scholarshipsJson from '../pathway-data/scholarships.json';
import type { EntryRules, FeesMatrix, Scholarships, SubjectResult, University } from './types';
import { evaluateEligibility, gatekeeperNote } from './eligibility';
import { cgpaProgressionWaiver, diplomaToDegreeWaiver, meritTier, waiverFor } from './scholarships';

const fees = feesJson as unknown as FeesMatrix;
const universities = universitiesJson as unknown as University[];
const entryRules = entryRulesJson as unknown as EntryRules;
const scholarships = scholarshipsJson as unknown as Scholarships;

const findUni = (id: string) => universities.find((u) => u.id === id)!;

describe('Golden case 1: SPM 8A → Foundation → Medicine', () => {
  const spm8A: SubjectResult[] = [
    { subject: 'Biology', grade: 'A' },
    { subject: 'Chemistry', grade: 'A' },
    { subject: 'Physics', grade: 'A' },
    { subject: 'Additional Mathematics', grade: 'A' },
    { subject: 'English', grade: 'A' },
    { subject: 'Bahasa Melayu', grade: 'A' },
    { subject: 'Sejarah', grade: 'A' },
    { subject: 'Science', grade: 'A' },
  ];

  it('is eligible for Foundation (SPM floor met)', () => {
    const verdict = evaluateEligibility({ spmResults: spm8A }, entryRules.medicine, 'secondary');
    expect(verdict.eligible).toBe(true);
  });

  it('surfaces the MMC gatekeeper on the Medicine degree', () => {
    expect(gatekeeperNote(entryRules.medicine)).toContain('MMC');
  });

  it('excludes Medicine from merit scholarships', () => {
    const result = waiverFor(findUni('sunway'), 'T1', 'medicine', scholarships);
    expect(result.excluded).toBe(true);
  });

  it('Sunway MD fee is approximately RM496,500', () => {
    expect(fees.medicine.sunway.degree.fee.value_rm).toBe(496500);
  });
});

describe('Golden case 2: A-Level ABB → Engineering degree', () => {
  const subjectResults: SubjectResult[] = [
    { subject: 'Mathematics', grade: 'A' },
    { subject: 'Physics', grade: 'B' },
    { subject: 'Biology', grade: 'B' },
  ];

  it('is eligible (Maths + Physics present, ABB clears the BBC-CCC floor)', () => {
    const verdict = evaluateEligibility(
      { preu: { qualification: 'a_level', bandResult: 'ABB', subjectResults } },
      entryRules.engineering,
      'preu',
    );
    expect(verdict.eligible).toBe(true);
  });

  it('maps to Tier 2', () => {
    expect(meritTier('A-Level', 'ABB', scholarships, 'degree')).toBe('T2');
  });

  it('PREMIUM ~50%, VALUE ~60%', () => {
    expect(waiverFor(findUni('sunway'), 'T2', 'engineering', scholarships).waiver).toBe('50%');
    expect(waiverFor(findUni('segi'), 'T2', 'engineering', scholarships).waiver).toBe('60%');
  });
});

describe('Golden case 3: Diploma CGPA 3.2 → Degree Yr2 (Business)', () => {
  it('grants the ~15-20% one-year credit-transfer waiver', () => {
    expect(diplomaToDegreeWaiver(3.2, scholarships)).toBe(scholarships.diploma_to_degree_note);
  });

  it('grants nothing below CGPA 3.0', () => {
    expect(diplomaToDegreeWaiver(2.8, scholarships)).toBeNull();
  });
});

describe('Golden case 4: STPM CGPA 3.5 → Computer Science', () => {
  it('is eligible (CGPA 3.5 clears the 2.0 floor)', () => {
    const verdict = evaluateEligibility(
      { preu: { qualification: 'stpm', cgpaResult: 3.5 } },
      entryRules.compsci,
      'preu',
    );
    expect(verdict.eligible).toBe(true);
  });

  it('maps to Tier 3', () => {
    expect(meritTier('STPM', '3.5', scholarships, 'degree')).toBe('T3');
  });

  it('PREMIUM ~25%, VALUE ~40%', () => {
    expect(waiverFor(findUni('sunway'), 'T3', 'compsci', scholarships).waiver).toBe('25%');
    expect(waiverFor(findUni('segi'), 'T3', 'compsci', scholarships).waiver).toBe('40%');
  });
});

describe('Golden case 5: IB 40 → any degree', () => {
  it('maps to Tier 1', () => {
    expect(meritTier('IBDP', '40', scholarships, 'degree')).toBe('T1');
  });

  it('PREMIUM Tier 1 → 75-100%', () => {
    expect(waiverFor(findUni('sunway'), 'T1', 'engineering', scholarships).waiver).toBe('75–100%');
  });

  it('is suppressed for Medicine', () => {
    expect(waiverFor(findUni('sunway'), 'T1', 'medicine', scholarships).excluded).toBe(true);
  });
});

describe('Golden case 6: UEC 5×A1 → Degree', () => {
  it('maps to Tier 1', () => {
    expect(meritTier('UEC (Senior)', '5A1', scholarships, 'degree')).toBe('T1');
  });

  it('the equivalence table confirms UEC 5A1 ≈ A-Level AAA at Tier 1', () => {
    const tier1Row = scholarships.equivalence.find((row) => row['Merit tier'] === 'Tier 1 (top)');
    expect(tier1Row?.['A-Level']).toBe('AAA');
    expect(tier1Row?.UEC).toBe('5A1');
  });
});

describe('Golden case 7: Sunway Nursing', () => {
  it('has both Diploma and Degree present, not N/A', () => {
    const diploma = fees.nursing.sunway.diploma;
    const degree = fees.nursing.sunway.degree;
    expect(diploma.fee.status).not.toBe('na');
    expect(diploma.fee.value_rm).toBe(56000);
    expect(degree.fee.status).not.toBe('na');
    expect(degree.fee.value_rm).toBe(90000);
  });
});

describe('Golden case 8: Public university (UM) Medicine', () => {
  it('fee status is subsidised, ~RM130,000', () => {
    const degree = fees.medicine.um.degree;
    expect(degree.fee.status).toBe('subsidised');
    expect(degree.fee.value_rm).toBe(130000);
  });

  it('PUBLIC profile surfaces schemes instead of a %-waiver', () => {
    const um = findUni('um');
    expect(um.scholarship_profile).toBe('PUBLIC');
    const result = waiverFor(um, 'T1', 'compsci', scholarships);
    expect(result.excluded).toBe(true);
    expect(result.reason).toContain('JPA');
  });
});

describe('Golden case 9: Veterinary Medicine (32-field expansion) — genuinely limited, not fabricated', () => {
  it('is offered (ok/subsidised) at exactly UPM and IMU, no other institution', () => {
    const offeringIds = Object.keys(fees.vetmed).filter((uniId) => {
      const status = fees.vetmed[uniId].degree.fee.status;
      return status === 'ok' || status === 'subsidised';
    });
    expect(offeringIds.sort()).toEqual(['imu', 'upm'].sort());
  });

  it('surfaces the MVC gatekeeper on the degree', () => {
    expect(gatekeeperNote(entryRules.vetmed)).toContain('MVC');
  });
});

describe('cgpaProgressionWaiver (used alongside diploma_to_degree_note for later steps)', () => {
  it('matches the documented PREMIUM bands', () => {
    expect(cgpaProgressionWaiver('PREMIUM', 4.0, scholarships)).toBe('30–50%');
    expect(cgpaProgressionWaiver('PREMIUM', 3.5, scholarships)).toBe('20%');
    expect(cgpaProgressionWaiver('PREMIUM', 2.5, scholarships)).toBe('—');
  });
});
