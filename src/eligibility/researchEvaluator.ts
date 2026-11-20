/**
 * Walks a RequirementCondition tree (researchParser.ts's output) against a student's actual
 * results, producing the same EligibilityCheck[] shape the rest of the app's gap-analysis UI
 * already renders (EligibilityGapList). Reuses the app's existing scale-aware comparison
 * helpers throughout — this file only adds the AND/OR tree-walking, not new grade logic.
 */
import type { EligibilityCheck } from '../engines/types';
import type { RequirementCondition } from '../engines/researchTypes';
import type { AggregateResult } from '../types/eligibility';
import { meetsBandThreshold, uecGradeRank, parseCountGradeThreshold, firstNumber } from '../engines/grades';
import { bandMargin, matchesSubject } from '../engines/eligibility';
import { deriveBandFromSubjects } from './rules.dataDriven';
import { assumedMinGradeFor, gradeRankFor } from './assumedGrades';

export interface SubjectResultLike {
  subject: string;
  grade: string;
}

export interface ConditionEvalContext {
  /** Per-subject results, on whichever scale this qualification actually uses — used both for
   * presence-only subject-leaf checks and to derive a band (A-Level) or count+grade (UEC) when
   * an aggregate leaf needs one. */
  subjectResults: SubjectResultLike[];
  /** The student's directly-entered aggregate score, for 'cgpa'/'points'/'percent' leaves. */
  aggregateResult?: AggregateResult;
  /** The graph node id `subjectResults` are graded on (e.g. 'spm'). When set, subject leaves are
   * additionally compared to an assumed minimum grade (assumedGrades.ts): they emit a 'gradeSteps'
   * margin and fail when below it, and a satisfied 'or' keeps only its best passing alternative.
   * When omitted, every leaf stays presence-only exactly as before. */
  qualificationId?: string;
}

function minMargin(checks: EligibilityCheck[]): number {
  return Math.min(...checks.map((c) => c.margin?.value ?? Infinity));
}

/** Evaluates one RequirementCondition against a student's results. Every leaf produces exactly
 * one EligibilityCheck; 'and'/'or' nodes combine their children's checks and pass/fail without
 * adding a check of their own (their children already say what was tested). */
export function evaluateCondition(condition: RequirementCondition, ctx: ConditionEvalContext): { passed: boolean; checks: EligibilityCheck[] } {
  if (condition.kind === 'and') {
    const results = condition.children.map((c) => evaluateCondition(c, ctx));
    return { passed: results.every((r) => r.passed), checks: results.flatMap((r) => r.checks) };
  }
  if (condition.kind === 'or') {
    const results = condition.children.map((c) => evaluateCondition(c, ctx));
    // An either-or list of subjects is ONE line in the checklist ("Biology / Physics / Chemistry"), not one per subject.
    if (condition.children.every((c) => c.kind === 'subject')) return { passed: results.some((r) => r.passed), checks: [combinedSubjectCheck(condition.children as { subject: string }[], results, ctx)] };
    const passed = results.some((r) => r.passed);
    if (passed && ctx.qualificationId) {
      const best = results.filter((r) => r.passed).reduce((a, b) => (minMargin(b.checks) > minMargin(a.checks) ? b : a));
      return { passed, checks: best.checks };
    }
    return { passed, checks: results.flatMap((r) => r.checks) };
  }
  if (condition.kind === 'subject') {
    const entered = ctx.subjectResults.find((r) => matchesSubject(r.subject, condition.subject));
    const passed = entered !== undefined;
    const graded = ctx.qualificationId ? gradedSubjectCheck(condition.subject, ctx) : null;
    if (graded) return { passed: graded.passed, checks: [graded] };
    return {
      passed,
      checks: [{ rule: `${condition.subject} taken`, passed, missing: !passed }],
    };
  }
  // 'aggregate'
  const check = evaluateAggregate(condition, ctx);
  return { passed: check.passed, checks: [check] };
}

/** One checklist line for an either-or group of subjects: passes when any alternative does (taking the strongest one when
 * grades are checked), is "not yet entered" only when none was entered, and names at most three of the alternatives. */
function combinedSubjectCheck(
  leaves: { subject: string }[],
  results: { passed: boolean; checks: EligibilityCheck[] }[],
  ctx: ConditionEvalContext,
): EligibilityCheck {
  const names = leaves.map((l) => l.subject);
  const label = `${names.slice(0, 3).join(' / ')}${names.length > 3 ? ' etc.' : ''}`;
  const rule = `${label} (any one)`;
  const checks = results.flatMap((r) => r.checks);
  const passing = results.filter((r) => r.passed).flatMap((r) => r.checks);
  if (passing.length > 0) {
    const best = ctx.qualificationId ? passing.reduce((a, b) => ((b.margin?.value ?? -Infinity) > (a.margin?.value ?? -Infinity) ? b : a)) : passing[0];
    return { ...best, rule, passed: true, missing: false };
  }
  const attempted = checks.find((c) => !c.missing);
  if (attempted) return { ...attempted, rule, passed: false, missing: false };
  return { rule, passed: false, missing: true };
}

/** Margin-mode subject leaf: the student's best grade among matching subjects vs the assumed
 * minimum for this qualification. Null (fall back to presence-only) when the subject wasn't
 * entered or either grade isn't on the qualification's scale. */
function gradedSubjectCheck(subject: string, ctx: ConditionEvalContext): EligibilityCheck | null {
  const qualificationId = ctx.qualificationId as string;
  const assumed = assumedMinGradeFor(qualificationId);
  if (!assumed) return null;
  const minRank = gradeRankFor(qualificationId, assumed);
  const matches = ctx.subjectResults
    .filter((r) => matchesSubject(r.subject, subject))
    .map((r) => ({ grade: r.grade, rank: gradeRankFor(qualificationId, r.grade) }))
    .filter((r) => r.rank >= 0);
  if (minRank < 0 || matches.length === 0) return null;
  const best = matches.reduce((a, b) => (b.rank > a.rank ? b : a));
  const value = best.rank - minRank;
  const passed = value >= 0;
  return {
    rule: `${subject} taken`,
    passed,
    missing: false,
    detail: passed ? undefined : `needs ${assumed}, you have ${best.grade}`,
    margin: { value, unit: 'gradeSteps', assumed: true },
  };
}

function evaluateAggregate(
  condition: Extract<RequirementCondition, { kind: 'aggregate' }>,
  ctx: ConditionEvalContext,
): EligibilityCheck {
  const { scoringKind, threshold, label } = condition;

  if (scoringKind === 'cgpa' || scoringKind === 'points' || scoringKind === 'percent' || scoringKind === 'atar') {
    const value = ctx.aggregateResult?.kind === scoringKind ? ctx.aggregateResult.value : undefined;
    const thresholdValue = firstNumber(threshold);
    const passed = value !== undefined && thresholdValue !== null && value >= thresholdValue;
    return {
      rule: label,
      passed,
      missing: value === undefined,
      detail: value !== undefined && !passed ? `needs ${threshold}, you have ${value}` : undefined,
      aggregate: true,
      ...(value !== undefined && thresholdValue !== null ? { margin: { value: value - thresholdValue, unit: scoringKind } } : {}),
    };
  }

  if (scoringKind === 'band') {
    const derivedBand = deriveBandFromSubjects(ctx.subjectResults as { subject: string; grade: string }[]);
    const passed = derivedBand !== null && meetsBandThreshold(derivedBand, threshold);
    return {
      rule: label,
      passed,
      missing: derivedBand === null,
      detail: derivedBand !== null && !passed ? `needs ${threshold}, you have ${derivedBand}` : undefined,
      aggregate: true,
      ...(derivedBand !== null && bandMargin(derivedBand, threshold) !== null
        ? { margin: { value: bandMargin(derivedBand, threshold) as number, unit: 'gradeSteps' as const } }
        : {}),
    };
  }

  // 'count' — UEC's own count+grade scale (e.g. "5B4" -> 5 subjects at B4+).
  const uecThreshold = parseCountGradeThreshold(threshold);
  const creditCount = uecThreshold
    ? ctx.subjectResults.filter((r) => uecGradeRank(r.grade) >= uecGradeRank(uecThreshold.gradeToken)).length
    : 0;
  const passed = ctx.subjectResults.length > 0 && uecThreshold !== null && creditCount >= uecThreshold.count;
  return {
    rule: label,
    passed,
    missing: ctx.subjectResults.length === 0,
    detail: ctx.subjectResults.length > 0 && !passed ? `needs ${threshold}, you have ${creditCount} at that level` : undefined,
    aggregate: true,
    ...(uecThreshold && ctx.subjectResults.length > 0 ? { margin: { value: creditCount - uecThreshold.count, unit: 'credits' as const } } : {}),
  };
}
