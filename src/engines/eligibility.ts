/**
 * Eligibility engine — SPEC.md §4. Pure functions: data in, verdict out.
 */
import type { EligibilityCheck, EligibilityVerdict, EntryRule, PreuRequirement, SpmFloor, SubjectResult } from './types';
import { letterGradeRank, meetsBandThreshold, mypGradeRank, parseCountGradeThreshold } from './grades';
import { MAX_SUBJECT_REQUIREMENTS } from './subjectLimit';

/** entry_rules subject tokens use abbreviations and '/' alternatives ("Add Maths/Maths",
 * "Biology/Science"); this maps them onto the fuller subject names students actually enter.
 * Includes the real Cambridge IGCSE syllabus name "Mathematics – Additional" (data/subjects.ts's
 * IGCSE_SUBJECTS) — its word order doesn't share a substring with "Additional Mathematics", so
 * without this alias a real IGCSE "Mathematics – Additional" entry would silently fail to satisfy
 * an "Additional Mathematics" requirement even though it's the same subject. */
const SUBJECT_ALIASES: Record<string, string[]> = {
  maths: ['mathematics', 'additional mathematics', 'mathematics – additional'],
  'add maths': ['additional mathematics', 'mathematics', 'mathematics – additional'],
  mathematics: ['mathematics', 'additional mathematics'],
  'additional mathematics': ['additional mathematics', 'mathematics – additional'],
  bm: ['bahasa melayu'],
  science: ['science', 'biology', 'chemistry', 'physics'],
};

function subjectAliases(token: string): string[] {
  const key = token.trim().toLowerCase();
  return SUBJECT_ALIASES[key] ?? [key];
}

/** Exported for researchEvaluator.ts, which needs the same subject-name aliasing to evaluate
 * RequirementCondition subject leaves. */
export function matchesSubject(studentSubject: string, requiredToken: string): boolean {
  const student = studentSubject.trim().toLowerCase();
  const alternatives = requiredToken.split('/').flatMap(subjectAliases);
  return alternatives.some((alt) => student === alt || student.includes(alt) || alt.includes(student));
}

type CheckMargin = NonNullable<EligibilityCheck['margin']>;

/** Both ranks must be real positions on their scale (-1 = unknown token) for a margin to mean anything. */
function gradeStepsMargin(studentRank: number, requiredRank: number): { margin: CheckMargin } | undefined {
  if (studentRank < 0 || requiredRank < 0) return undefined;
  return { margin: { value: studentRank - requiredRank, unit: 'gradeSteps' } };
}

const BAND_LETTER_ORDER = ['E', 'D', 'C', 'B', 'A'];

/** Student's margin over an "AAB / ABB"-style band threshold, in letter steps: for each listed
 * alternative the weakest position's (student letter - required letter) gap, taking the best
 * alternative — so it is >= 0 exactly when meetsBandThreshold passes. Null when unparsable. */
export function bandMargin(resultBand: string, thresholdRaw: string): number | null {
  const rank = (c: string) => BAND_LETTER_ORDER.indexOf(c);
  const letters = (raw: string) =>
    [...raw.toUpperCase()].filter((c) => rank(c) >= 0).sort((a, b) => rank(b) - rank(a));
  const result = letters(resultBand);
  if (result.length === 0) return null;
  let best: number | null = null;
  for (const alt of thresholdRaw.split(/[/\-–]/).map((t) => t.trim()).filter(Boolean)) {
    const required = letters(alt);
    if (required.length === 0 || result.length < required.length) continue;
    const gap = Math.min(...required.map((req, i) => rank(result[i]) - rank(req)));
    if (best === null || gap > best) best = gap;
  }
  return best;
}

function countCreditsAtOrAbove(
  results: SubjectResult[],
  minGrade: string,
  rankGrade: (token: string) => number = letterGradeRank,
): number {
  const threshold = rankGrade(minGrade);
  return results.filter((r) => rankGrade(r.grade) >= threshold).length;
}

/** SPEC §4.1 — Secondary → Pre-U/Diploma floor check, for SPM/IGCSE's shared letter-grade
 * scale. See checkMypFloor for IB MYP, which is on a different scale entirely. */
export function checkSpmFloor(results: SubjectResult[], floor: SpmFloor, qualificationLabel = 'SPM'): EligibilityCheck[] {
  const checks: EligibilityCheck[] = [];
  const parsedFloor = parseCountGradeThreshold(floor.credits);
  const gradeToken = parsedFloor?.gradeToken ?? 'C';
  const requiredCount = parsedFloor?.count ?? 0;

  const creditCount = countCreditsAtOrAbove(results, gradeToken);
  checks.push({
    rule: `${qualificationLabel} floor: ${floor.credits}`,
    passed: results.length > 0 && creditCount >= requiredCount,
    // Nothing entered yet reads as "not yet entered", not as a failed floor.
    ...(results.length === 0 ? { missing: true } : {}),
    ...(results.length > 0 && creditCount < requiredCount ? { detail: `you have ${creditCount}` } : {}),
    ...(parsedFloor && results.length > 0 ? { margin: { value: creditCount - requiredCount, unit: 'credits' as const } } : {}),
  });

  for (const subject of (floor.subjects ?? []).slice(0, floor.english ? MAX_SUBJECT_REQUIREMENTS - 1 : MAX_SUBJECT_REQUIREMENTS)) {
    const entered = results.find((r) => matchesSubject(r.subject, subject));
    const passed = entered !== undefined && letterGradeRank(entered.grade) >= letterGradeRank(gradeToken);
    checks.push({
      rule: `Credit in ${subject}`,
      passed,
      missing: entered === undefined,
      detail: entered && !passed ? `needs ${gradeToken}, you have ${entered.grade}` : undefined,
      ...(entered ? gradeStepsMargin(letterGradeRank(entered.grade), letterGradeRank(gradeToken)) : {}),
    });
  }

  if (floor.english) {
    const entered = results.find((r) => matchesSubject(r.subject, 'English'));
    const passed = entered !== undefined && letterGradeRank(entered.grade) >= letterGradeRank(gradeToken);
    checks.push({
      rule: 'English credit',
      passed,
      missing: entered === undefined,
      detail: entered && !passed ? `needs ${gradeToken}, you have ${entered.grade}` : undefined,
      ...(entered ? gradeStepsMargin(letterGradeRank(entered.grade), letterGradeRank(gradeToken)) : {}),
    });
  }

  return checks;
}

/** IB MYP's dataset-wide per-subject floor (scholarships.json's high_school_quals["IB MYP"]
 * .scale: "MYP total /56; per-subject >=4") is the only MYP-specific numeric bar this dataset
 * provides — entry_rules.json's field-specific spm_floor.credits tokens (e.g. "5B") are
 * expressed in SPM/IGCSE letter grades with no MYP-scale equivalent, so rather than inventing a
 * conversion table, every field reuses this ONE documented floor: the same subject list and
 * credit COUNT as the field's own spm_floor, checked at MYP grade 4+ instead of its stated
 * letter grade. */
const MYP_PER_SUBJECT_FLOOR = '4';

export function checkMypFloor(results: SubjectResult[], floor: SpmFloor): EligibilityCheck[] {
  const checks: EligibilityCheck[] = [];
  const parsedFloor = parseCountGradeThreshold(floor.credits);
  const requiredCount = parsedFloor?.count ?? 0;

  const creditCount = countCreditsAtOrAbove(results, MYP_PER_SUBJECT_FLOOR, mypGradeRank);
  checks.push({
    rule: `MYP floor: ${requiredCount} subjects at grade ${MYP_PER_SUBJECT_FLOOR}+`,
    passed: results.length > 0 && creditCount >= requiredCount,
    ...(results.length === 0 ? { missing: true } : {}),
    ...(results.length > 0 && creditCount < requiredCount ? { detail: `you have ${creditCount}` } : {}),
    ...(parsedFloor && results.length > 0 ? { margin: { value: creditCount - requiredCount, unit: 'credits' as const } } : {}),
  });

  for (const subject of (floor.subjects ?? []).slice(0, floor.english ? MAX_SUBJECT_REQUIREMENTS - 1 : MAX_SUBJECT_REQUIREMENTS)) {
    const entered = results.find((r) => matchesSubject(r.subject, subject));
    const passed = entered !== undefined && mypGradeRank(entered.grade) >= mypGradeRank(MYP_PER_SUBJECT_FLOOR);
    checks.push({
      rule: `Grade ${MYP_PER_SUBJECT_FLOOR}+ in ${subject}`,
      passed,
      missing: entered === undefined,
      detail: entered && !passed ? `needs ${MYP_PER_SUBJECT_FLOOR}+, you have ${entered.grade}` : undefined,
      ...(entered ? gradeStepsMargin(mypGradeRank(entered.grade), mypGradeRank(MYP_PER_SUBJECT_FLOOR)) : {}),
    });
  }

  if (floor.english) {
    const entered = results.find((r) => matchesSubject(r.subject, 'English'));
    const passed = entered !== undefined && mypGradeRank(entered.grade) >= mypGradeRank(MYP_PER_SUBJECT_FLOOR);
    checks.push({
      rule: `Grade ${MYP_PER_SUBJECT_FLOOR}+ in English`,
      passed,
      missing: entered === undefined,
      detail: entered && !passed ? `needs ${MYP_PER_SUBJECT_FLOOR}+, you have ${entered.grade}` : undefined,
      ...(entered ? gradeStepsMargin(mypGradeRank(entered.grade), mypGradeRank(MYP_PER_SUBJECT_FLOOR)) : {}),
    });
  }

  return checks;
}

export interface PreuCheckInput {
  /** entry_rules.json qualification key, e.g. 'a_level' | 'stpm' | 'foundation'. */
  qualification: string;
  /** A-Level-style 3-letter grade profile, e.g. "ABB" — used against `min`. */
  bandResult?: string;
  /** STPM/Foundation/Matrikulasi CGPA — used against `min_cgpa`. */
  cgpaResult?: number;
  /** Named subject grades, checked against `required_subjects`. */
  subjectResults?: SubjectResult[];
}

/** SPEC §4.2 — Pre-U → Degree check. Returns [] when this qualification has no specific gate
 * beyond the SPM floor (most Pre-U routes aren't modelled in entry_rules.json at all). */
export function checkPreu(input: PreuCheckInput, preu: Record<string, PreuRequirement>): EligibilityCheck[] {
  const rule = preu[input.qualification];
  if (!rule) return [];
  const checks: EligibilityCheck[] = [];

  if (rule.min !== undefined) {
    const passed = input.bandResult !== undefined && meetsBandThreshold(input.bandResult, rule.min);
    checks.push({
      rule: `${input.qualification.toUpperCase()} grades ≥ ${rule.min}`,
      passed,
      missing: input.bandResult === undefined,
      detail: input.bandResult && !passed ? `needs ${rule.min}, you have ${input.bandResult}` : undefined,
      ...(input.bandResult !== undefined && bandMargin(input.bandResult, rule.min) !== null
        ? { margin: { value: bandMargin(input.bandResult, rule.min) as number, unit: 'gradeSteps' as const } }
        : {}),
    });
  }
  if (rule.min_cgpa !== undefined) {
    const passed = input.cgpaResult !== undefined && input.cgpaResult >= rule.min_cgpa;
    checks.push({
      rule: `CGPA ≥ ${rule.min_cgpa.toFixed(2)}`,
      passed,
      missing: input.cgpaResult === undefined,
      detail: input.cgpaResult !== undefined && !passed ? `needs ${rule.min_cgpa.toFixed(2)}, you have ${input.cgpaResult.toFixed(2)}` : undefined,
      ...(input.cgpaResult !== undefined ? { margin: { value: input.cgpaResult - rule.min_cgpa, unit: 'cgpa' as const } } : {}),
    });
  }
  for (const subject of (rule.required_subjects ?? []).slice(0, MAX_SUBJECT_REQUIREMENTS)) {
    const taken = (input.subjectResults ?? []).some((r) => matchesSubject(r.subject, subject));
    checks.push({ rule: `${subject} taken`, passed: taken, missing: !taken });
  }

  return checks;
}

export interface EligibilityInput {
  spmResults?: SubjectResult[];
  preu?: PreuCheckInput;
  /** Which per-subject grading scale `spmResults` are on — `'letter'` (SPM/IGCSE, the
   * default) checked via checkSpmFloor, or `'myp'` (IB MYP's own 1-7 scale) checked via
   * checkMypFloor instead. */
  secondaryScale?: 'letter' | 'myp';
  /** Overrides `entryRule.spm_floor` for the `'secondary'` stage only — used to apply a
   * generic, non-field-specific floor (e.g. Diploma's indicative MQA baseline) instead of the
   * field's own sourced figure. Ignored for the `'preu'` stage. */
  spmFloorOverride?: SpmFloor;
}

/**
 * Composes the secondary-floor and pre-U checks into one verdict. The Foundation→Medicine
 * caveat (SPEC §4.2 "Foundation caveat") — Foundation still requires the SPM 5B floor — is
 * handled generically: whenever the matched preu rule carries a `note`, the secondary floor
 * checks are folded in too, since a `note` on a preu rule signals a compound requirement.
 */
export function evaluateEligibility(
  input: EligibilityInput,
  entryRule: EntryRule,
  stage: 'secondary' | 'preu',
): EligibilityVerdict {
  let checks: EligibilityCheck[] = [];
  const checkSecondaryFloor = input.secondaryScale === 'myp' ? checkMypFloor : checkSpmFloor;

  if (stage === 'secondary') {
    checks = checkSecondaryFloor(input.spmResults ?? [], input.spmFloorOverride ?? entryRule.spm_floor);
  } else if (input.preu) {
    checks = checkPreu(input.preu, entryRule.preu);
    const rule = entryRule.preu[input.preu.qualification];
    if (rule?.note) {
      checks = checks.concat(checkSecondaryFloor(input.spmResults ?? [], entryRule.spm_floor));
      checks.push({ rule: rule.note, passed: checks.every((c) => c.passed) });
    }
  }

  return { eligible: checks.length > 0 && checks.every((c) => c.passed), checks };
}

/** SPEC §4.4 — gatekeeper note for regulated fields, attached to the Degree step and any
 * post-degree professional step. */
export function gatekeeperNote(entryRule: EntryRule): string {
  const extra = entryRule.extra?.length ? ` — ${entryRule.extra.join('; ')}` : '';
  return `Regulated by ${entryRule.regulator}${extra}`;
}
