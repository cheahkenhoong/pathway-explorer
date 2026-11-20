/**
 * Generic (not field-specific) SPM-level floors shared by rules.dataDriven.ts and
 * rules.research.ts — both files generate rules for the same nodeId set (Foundation/Diploma per
 * field, plus the field-agnostic Pre-U routes), and rules.research.ts's output wins whenever both
 * exist (see useEligibility.ts's allEligibilityRules ordering), so these constants and the
 * SPM-certificate checklist helper live in one place rather than drifting between two copies.
 */
import type { AcademicResult } from '../types/eligibility';
import type { EligibilityCheck, SpmFloor } from '../engines/types';
import { meetsMinGrade } from './engine';
import { checkMypFloor, checkSpmFloor, matchesSubject } from '../engines/eligibility';
import { letterGradeRank } from '../engines/grades';
import { SECONDARY_SCALE, isSecondaryId } from './secondaryScales';
import type { SecondaryId } from './secondaryScales';

/** STPM and Matrikulasi are the MOE-run routes that carry the stricter "credit, not just pass"
 * Bahasa Melayu requirement; the private/international routes (A-Level, IBDP, AUSMAT, SACE,
 * CIMP, MUFY) only need the general SPM-certificate pass, same as Foundation/Diploma. */
export const ROUTES_REQUIRING_BM_CREDIT = new Set(['stpm', 'matrikulasi']);

/** Real Malaysian STPM/A-Level-style Pre-U entry typically also needs a flat SPM credit count —
 * distinct from (and on top of) the Bahasa Melayu/Sejarah certificate gate, and not tied to any
 * one field the way Foundation/Diploma's floors are (a Pre-U route isn't field-scoped). Confirmed
 * with the user as a deliberate addition, not a sourced-per-route figure. */
export const PREU_GENERIC_CREDIT_FLOOR = '5C';

/** Diploma programmes generally sit at a lower, less field-specific entry bar than Foundation —
 * but neither entry_rules.json nor the research workbook encode a Diploma-specific figure (the
 * workbook has only one row per (field, secondary-programme) pair, describing entry into
 * Foundation). This is a generic, indicative MQA-style baseline rather than a sourced per-field
 * Diploma figure — confirmed with the user as an acceptable placeholder until real per-field
 * Diploma requirements are available. */
export const DIPLOMA_GENERIC_FLOOR: SpmFloor = { credits: '3C' };

/** The SPM-certificate compulsory gate (Bahasa Melayu + Sejarah), expressed as individual
 * checklist items rather than checkSpmCompulsorySubjects' single blocked/unknown flag — same
 * underlying thresholds, just visible per-subject so a student can see exactly which of the two
 * is still outstanding. */
export function spmCertificateChecks(results: AcademicResult[], requireBmCredit: boolean): EligibilityCheck[] {
  const bmMinGrade = requireBmCredit ? 'C' : 'E';
  const bmOk = meetsMinGrade(results, 'Bahasa Melayu', bmMinGrade);
  const sejarahOk = meetsMinGrade(results, 'Sejarah', 'E');
  const bmEntered = results.find((r) => r.subject.toLowerCase() === 'bahasa melayu');
  const bmMargin =
    requireBmCredit && bmEntered && letterGradeRank(bmEntered.grade) >= 0
      ? { margin: { value: letterGradeRank(bmEntered.grade) - letterGradeRank(bmMinGrade), unit: 'gradeSteps' as const } }
      : {};
  return [
    { rule: requireBmCredit ? 'Bahasa Melayu credit' : 'Bahasa Melayu pass', passed: bmOk === true, missing: bmOk === null, ...bmMargin },
    { rule: 'Sejarah pass', passed: sejarahOk === true, missing: sejarahOk === null },
  ];
}

/** Foundation in Arts/Science are broad, not-field-scoped Foundation options for students who
 * aren't committed to one field yet (confirmed with the user, offered alongside the field-
 * specific Foundation tracks in MY/UK/AU). Arts has no extra subject bar beyond the generic
 * credit floor; Science additionally needs Mathematics plus a spread across the sciences —
 * confirmed with the user as the deliberate real-world bar for a Science-track Foundation. */
export const FOUNDATION_ARTS_FLOOR: SpmFloor = { credits: '5C' };

/** Every Foundation track needs at least 5 SPM credits, whatever the field (confirmed with the user). A field whose own sourced bar is a
 * higher grade keeps it (Medicine, Dentistry and Veterinary Medicine ask for 5B); everything else gets the 5C floor. */
export function foundationCreditFloorFor(sourcedCredits?: string): SpmFloor {
  return { credits: sourcedCredits === '5B' ? '5B' : '5C' };
}

/** Arts and communication driven fields (Arts, Design & Media) need no particular school subjects to enter Foundation or Diploma —
 * only the general credit floor (confirmed with the user). Their sourced "arts/design subjects useful" note stays as advice but is
 * never checked, here or in the UK/AU Foundation rules. */
const SUBJECT_FREE_FIELD_IDS = new Set(['arts']);
export const isSubjectFreeField = (fieldId: string | undefined): boolean => fieldId !== undefined && SUBJECT_FREE_FIELD_IDS.has(fieldId);

const FOUNDATION_SCIENCE_SUBJECTS = ['Biology', 'Physics', 'Chemistry'];
const FOUNDATION_SCIENCE_MIN_COUNT = 2;

/** A single subject's own credit check, with no accompanying "SPM floor: X" line — for layering
 * one extra required subject (e.g. AU's Foundation Science track adding Mathematics) on top of a
 * base floor that's already been checked elsewhere, without checkSpmFloor's built-in floor-count
 * line being computed (and thus shown) twice. */
export function subjectCreditCheck(results: AcademicResult[], subject: string, minGrade = 'C'): EligibilityCheck {
  const entered = results.find((r) => matchesSubject(r.subject, subject));
  const passed = entered !== undefined && letterGradeRank(entered.grade) >= letterGradeRank(minGrade);
  return {
    rule: `Credit in ${subject}`,
    passed,
    missing: entered === undefined,
    detail: entered && !passed ? `needs ${minGrade}, you have ${entered.grade}` : undefined,
    ...(entered && letterGradeRank(entered.grade) >= 0
      ? { margin: { value: letterGradeRank(entered.grade) - letterGradeRank(minGrade), unit: 'gradeSteps' as const } }
      : {}),
  };
}

/** The "at least 2 of Biology/Physics/Chemistry" check shared by every country's Foundation
 * Science track — composed on top of that country's own base floor, since MY's is a plain
 * 5-credit floor while UK/AU's field-specific and Arts-track floors also require English
 * (ukEligibility.ts/auEligibility.ts build their own Science-track checks from this plus their
 * own base checkSpmFloor call, rather than reusing checkFoundationScienceTrack below). */
export function foundationScienceSpreadCheck(results: AcademicResult[], qualificationId: SecondaryId = 'spm'): EligibilityCheck {
  const scale = SECONDARY_SCALE[qualificationId];
  const scienceEntries = FOUNDATION_SCIENCE_SUBJECTS.map((subject) => results.find((r) => matchesSubject(r.subject, subject)));
  const scienceCreditCount = scienceEntries.filter((r) => r && scale.rank(r.grade) >= scale.rank(scale.creditGrade)).length;
  return {
    rule: `At least ${FOUNDATION_SCIENCE_MIN_COUNT} credits among ${FOUNDATION_SCIENCE_SUBJECTS.join(', ')}`,
    passed: scienceCreditCount >= FOUNDATION_SCIENCE_MIN_COUNT,
    missing: scienceEntries.every((r) => r === undefined),
    ...(scienceEntries.some((r) => r !== undefined)
      ? { margin: { value: scienceCreditCount - FOUNDATION_SCIENCE_MIN_COUNT, unit: 'credits' as const } }
      : {}),
  };
}

/** MY's own Foundation Science track: the generic 5-credit floor + Mathematics + the shared
 * science-spread check above. */
export function checkFoundationScienceTrack(results: AcademicResult[], parentId: string | null = 'spm'): EligibilityCheck[] {
  const floor: SpmFloor = { credits: '5C', subjects: ['Mathematics'] };
  // The floor and the science spread are read on the parent qualification's own scale (SPM/IGCSE letters, IB MYP 1-7).
  const floorAndMaths = parentId === 'ibmyp' ? checkMypFloor(results, floor) : parentId === 'igcse' ? checkSpmFloor(results, floor, 'IGCSE') : checkSpmFloor(results, floor);
  return [...floorAndMaths, foundationScienceSpreadCheck(results, isSecondaryId(parentId) ? parentId : 'spm')];
}

/** Flags checks whose bar is one of this file's placeholder generic floors, so the entry-margin
 * layer can report basis 'generic-floor' instead of 'sourced'. */
export function markGenericFloor(checks: EligibilityCheck[]): EligibilityCheck[] {
  return checks.map((c) => ({ ...c, genericFloor: true }));
}
