/**
 * The compulsory Bahasa Melayu + Sejarah gate and the credit floor, for every secondary qualification (SPM, IGCSE,
 * IB MYP) the same way. SPM keeps its original implementation (spmGate.ts / genericFloors.ts); IGCSE and IB MYP get the
 * same checks on their own grade scale and subject names (see secondaryScales.ts).
 */
import type { AcademicResult } from '../types/eligibility';
import type { EligibilityCheck, SpmFloor } from '../engines/types';
import { checkMypFloor, checkSpmFloor, matchesSubject } from '../engines/eligibility';
import { checkSpmCompulsorySubjects } from './spmGate';
import type { SpmGateResult } from './spmGate';
import { spmCertificateChecks } from './genericFloors';
import { BM_SEJARAH_SUBJECTS, SECONDARY_LABEL, SECONDARY_SCALE, isSecondaryId } from './secondaryScales';
import type { SecondaryId } from './secondaryScales';

/** BM and Sejarah as two checklist items (a pass in each; a credit in BM where `requireBmCredit`). */
export function secondaryCertificateChecks(id: SecondaryId, results: AcademicResult[], requireBmCredit: boolean): EligibilityCheck[] {
  if (id === 'spm') return spmCertificateChecks(results, requireBmCredit);
  const scale = SECONDARY_SCALE[id];
  const subjects = BM_SEJARAH_SUBJECTS[id];
  const one = (subject: { token: string; label: string }, minGrade: string, kind: 'pass' | 'credit'): EligibilityCheck => {
    const entered = results.find((r) => matchesSubject(r.subject, subject.token));
    const passed = entered !== undefined && scale.rank(entered.grade) >= scale.rank(minGrade);
    return {
      rule: `${subject.label} ${kind}`,
      passed,
      missing: entered === undefined,
      detail: entered && !passed ? `needs ${minGrade}, you have ${entered.grade}` : undefined,
      ...(entered && scale.rank(entered.grade) >= 0
        ? { margin: { value: scale.rank(entered.grade) - scale.rank(minGrade), unit: 'gradeSteps' as const } }
        : {}),
    };
  };
  return [
    requireBmCredit ? one(subjects.bm, scale.creditGrade, 'credit') : one(subjects.bm, scale.passGrade, 'pass'),
    one(subjects.sejarah, scale.passGrade, 'pass'),
  ];
}

/** Whether the compulsory gate is still unknown (a subject not entered) or blocks entry (a subject failed). */
export function secondaryCertificateGate(id: SecondaryId, results: AcademicResult[], { requireBmCredit = false }: { requireBmCredit?: boolean } = {}): SpmGateResult {
  if (id === 'spm') return checkSpmCompulsorySubjects(results, { requireBmCredit });
  const checks = secondaryCertificateChecks(id, results, requireBmCredit);
  if (checks.some((c) => c.missing)) return { unknown: true, blocked: false };
  return { unknown: false, blocked: checks.some((c) => !c.passed) };
}

/** The gate as ONE checklist item, for the field Foundation/Diploma lists that show it as a single line. */
export function secondaryCombinedCertificateCheck(id: SecondaryId, results: AcademicResult[]): EligibilityCheck {
  const gate = secondaryCertificateGate(id, results);
  const subjects = BM_SEJARAH_SUBJECTS[id];
  const rule =
    id === 'spm'
      ? 'Bahasa Melayu + Sejarah pass (SPM certificate)'
      : `Bahasa Melayu + Sejarah pass (${subjects.bm.token} + ${subjects.sejarah.token}, ${SECONDARY_LABEL[id]})`;
  return { rule, passed: !gate.unknown && !gate.blocked, missing: gate.unknown };
}

/**
 * The credit floor on the parent qualification's own scale: SPM and IGCSE count credits at grade C or above, IB MYP
 * counts subjects at grade 4 or above. Any other parent falls back to SPM's reading, as before.
 */
export function secondaryFloorChecks(parentId: string | null | undefined, results: AcademicResult[], floor: SpmFloor): EligibilityCheck[] {
  if (parentId === 'ibmyp') return checkMypFloor(results, floor);
  if (parentId === 'igcse') return checkSpmFloor(results, floor, SECONDARY_LABEL.igcse);
  return checkSpmFloor(results, floor);
}

export { isSecondaryId, SECONDARY_LABEL };
export type { SecondaryId };
