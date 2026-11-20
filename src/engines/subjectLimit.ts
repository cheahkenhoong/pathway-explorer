/**
 * For the purposes of this prototype no entry-requirement checklist asks for more than three subjects: some
 * requirements name up to six, which is too much to read and enter. The cap applies where the checks are built, so the
 * checklist and the eligibility verdict always agree. An either-or group ("Biology / Physics / Chemistry") counts as one
 * line, so only the number of separate requirements is capped.
 */
import type { RequirementCondition } from './researchTypes';

export const MAX_SUBJECT_REQUIREMENTS = 3;

/** Keeps the first `max` separate requirements of a subject condition; an either-or group stays whole and counts as one. */
export function capSubjectSlots(condition: RequirementCondition | null, max = MAX_SUBJECT_REQUIREMENTS): RequirementCondition | null {
  if (!condition || condition.kind !== 'and') return condition;
  const children = condition.children.slice(0, max);
  return children.length === 1 ? children[0] : { ...condition, children };
}

/** Whether a checklist line is a per-subject requirement (as opposed to a credit floor, a pass gate or an overall score). */
export function isSubjectCheckRule(rule: string): boolean {
  return / taken$/.test(rule) || /\(any one\)$/.test(rule) || /^Credit in /.test(rule) || /^English credit$/.test(rule) || /^Grade \d\+ in /.test(rule);
}

/** Trims a combined checklist to at most `max` subject lines (the first ones), leaving every other line untouched. */
export function capSubjectChecks<T extends { rule: string }>(checks: T[], max = MAX_SUBJECT_REQUIREMENTS): T[] {
  let seen = 0;
  return checks.filter((c) => {
    if (!isSubjectCheckRule(c.rule)) return true;
    seen += 1;
    return seen <= max;
  });
}
