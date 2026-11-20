/**
 * The three buttons on a programme card run in order: 1. Enter [qualification] Results, 2. Choose Uni & Course,
 * 3. See Fees & Scholarships. Results come first so that, when a university is picked, the list can already show each
 * university's NET fee (every university has its own merit scheme). A step only opens once the one before it is
 * complete. This module decides what "complete" means for the results and university steps.
 */
import type { EligibilityState } from '../types/eligibility';
import type { EligibilityCheck } from '../engines/types';
import type { GraphNode } from '../types/graph';
import type { PathwayTreeNode } from '../types/pathway';
import type { StepOption } from './traversal';
import { isCourseLevelGraphNodeId } from './courses';

/** Counts by QUALIFICATION, not by individual subject/subrule: each distinct `section` is one item, and a section's
 * overall-score check (CGPA, points, ...) is its own item. See EligibilityGapList for the sections themselves. */
export function groupedRequirementCounts(checks: EligibilityCheck[]): { filled: number; total: number } {
  const groups = new Map<string, EligibilityCheck[]>();
  for (const check of checks) {
    const key = `${check.section ?? '_ungrouped'}::${check.aggregate ? 'aggregate' : 'subject'}`;
    const group = groups.get(key);
    if (group) group.push(check);
    else groups.set(key, [check]);
  }
  const groupList = [...groups.values()];
  return {
    filled: groupList.filter((group) => group.every((c) => !c.missing)).length,
    total: groupList.length,
  };
}

/**
 * The results step's N/M badge: itemised checks when there are any, else a single item. That single item is filled once the card
 * has a verdict, or, for a card with no entry rule at all (a Master's or PhD, which only needs the earlier degree's
 * CGPA), once the student has entered and confirmed their results with Done.
 */
export function resultsStepCounts(
  explanation: { checks: EligibilityCheck[] } | null,
  eligibility: EligibilityState | null,
  resultsEntered = false,
): { filled: number; total: number } {
  return explanation
    ? groupedRequirementCounts(explanation.checks)
    : { filled: (eligibility && eligibility !== 'UNKNOWN') || resultsEntered ? 1 : 0, total: 1 };
}

/**
 * The results step (1) is complete once the student has entered results for the qualification before this card (any subject, or
 * an overall score). Not "every listed check filled": a requirement list can offer either/or subjects, and a student
 * who did not take one of them must still be able to move on. The N/M badge still shows how much is filled.
 */
export function isResultsStepComplete(
  resultsByLevel: Record<string, readonly unknown[] | undefined>,
  aggregateResultsByLevel: Record<string, unknown>,
  previousLevelId: string,
): boolean {
  return (resultsByLevel[previousLevelId]?.length ?? 0) > 0 || Boolean(aggregateResultsByLevel[previousLevelId]);
}

/**
 * The university step (2) is complete once a university is chosen and, where the card has a course catalogue (a Degree or Master's
 * with a real university), a course as well. A card with no universities to choose from has no step 1, and a typed-in
 * university has no catalogue to choose a course from.
 */
export function isUniCourseStepComplete(treeNode: PathwayTreeNode, graphNode: GraphNode, institutions: StepOption[]): boolean {
  if (institutions.length === 0) return true;
  const hasRealUniversity = treeNode.selectedInstitutionId !== null;
  if (!hasRealUniversity && treeNode.customInstitutionName === null) return false;
  const courseApplies = hasRealUniversity && Boolean(graphNode.field) && isCourseLevelGraphNodeId(graphNode.id);
  return !courseApplies || treeNode.selectedCourseId !== null;
}

/** Whether the card already has a university (a real one, a typed-in one, or a transfer's target). */
export function hasChosenUniversity(treeNode: PathwayTreeNode): boolean {
  return treeNode.selectedInstitutionId !== null || treeNode.customInstitutionName !== null || Boolean(treeNode.transfer);
}

/**
 * Which of the card's steps are open. Results (1) are always open. The university step (2) opens once results are in, or at
 * once when a university is already chosen (recommended pathways, copies, assistant proposals), so a step that is already
 * filled is never shown locked. Fees (3) need both.
 */
export function cardStepLocks(input: { resultsComplete: boolean; uniComplete: boolean; uniChosen: boolean }): { uniLocked: boolean; feesLocked: boolean } {
  return {
    uniLocked: !input.resultsComplete && !input.uniChosen,
    feesLocked: !(input.resultsComplete && input.uniComplete),
  };
}
