import type {
  AcademicResult,
  EligibilityContext,
  EligibilityRule,
  EligibilityState,
} from '../types/eligibility';
import type { EligibilityCheck } from '../engines/types';

const GRADE_ORDER = ['G', 'F', 'E', 'D', 'C-', 'C', 'C+', 'B-', 'B', 'B+', 'A-', 'A', 'A+'];

function gradeValue(grade: string): number {
  return GRADE_ORDER.indexOf(grade.toUpperCase());
}

/** Returns null when the subject wasn't entered at all (distinct from "graded below minimum"). */
export function meetsMinGrade(
  results: AcademicResult[],
  subject: string,
  minGrade: string,
): boolean | null {
  const result = results.find((r) => r.subject.toLowerCase() === subject.toLowerCase());
  if (!result) return null;
  return gradeValue(result.grade) >= gradeValue(minGrade);
}

export function countCreditsAtOrAbove(results: AcademicResult[], minGrade: string): number {
  const threshold = gradeValue(minGrade);
  return results.filter((r) => gradeValue(r.grade) >= threshold).length;
}

export function findRule(nodeId: string, rules: EligibilityRule[]): EligibilityRule | undefined {
  return rules.find((r) => r.nodeId === nodeId);
}

/**
 * Evaluates eligibility for one node against the student's entered results.
 * Returns null when no rule gates this node — the UI should show no eligibility badge at all
 * in that case, rather than a false "unknown". Prototype/indicative logic only — spec §8.
 */
export function evaluateNodeEligibility(
  nodeId: string,
  ctx: EligibilityContext,
  rules: EligibilityRule[],
): EligibilityState | null {
  const rule = findRule(nodeId, rules);
  if (!rule) return null;
  return rule.evaluate(ctx);
}

/**
 * The raw per-condition checks behind a node's eligibility verdict — e.g. "Credit in Biology:
 * missing" vs "Credit in Chemistry: failed (D, needs B)" — for the gap-analysis UI. Returns []
 * when the node isn't gated, or when its rule doesn't expose an `explain` function.
 */
export function explainNodeEligibility(
  nodeId: string,
  ctx: EligibilityContext,
  rules: EligibilityRule[],
): EligibilityCheck[] {
  const rule = findRule(nodeId, rules);
  return rule?.explain?.(ctx) ?? [];
}
