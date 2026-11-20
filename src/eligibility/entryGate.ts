import type { EligibilityContext, EligibilityRule } from '../types/eligibility';
import type { EntryEvaluation } from '../engines/recommendTypes';
import { toEntryEvaluation } from '../engines/entryMargin';
import { explainNodeEligibility } from './engine';
import { ADMISSION_BLOCKING_CONDITIONS } from './admissionConditions';

const DEGREE_NODE_PREFIX = /^(?:uk-|au-)?degree-(?:navitas-)?(.+)$/;

/** Non-academic gates (interview, entrance test, portfolio, …) this app can't evaluate — only
 * ever attached to a degree-entry gate, and only ever as caveats, never as a failure. */
function admissionCaveats(nodeId: string): string[] {
  const fieldId = DEGREE_NODE_PREFIX.exec(nodeId)?.[1];
  const conditions = fieldId ? ADMISSION_BLOCKING_CONDITIONS[fieldId] : undefined;
  return (conditions ?? []).map((c) => `Admission requirement not checked: ${c}`);
}

/**
 * Comfortable / Just Meets / Fail for one student × entry gate. Passing `opts.qualificationId`
 * (the student's qualification node id, e.g. 'spm') turns on grade margins: required subjects are
 * also graded against an assumed minimum grade (see assumedGrades.ts).
 */
export function evaluateEntryGate(
  nodeId: string,
  ctx: EligibilityContext,
  rules: EligibilityRule[],
  opts?: { qualificationId?: string },
): EntryEvaluation {
  // Grade-margin mode is always on here: without it a required-subject 'or' group reports its
  // unmet alternatives as failed checks, which would wrongly fail a student who met one of them.
  const qualificationId = opts?.qualificationId ?? ctx.qualificationId ?? ctx.parentNodeId ?? undefined;
  const gateCtx = qualificationId ? { ...ctx, qualificationId } : ctx;
  const checks = explainNodeEligibility(nodeId, gateCtx, rules);
  if (checks.length === 0) {
    return { label: 'just', minMarginSteps: null, checks: [], caveats: ['No entry rule on file for this gate'], basis: 'none' };
  }
  return toEntryEvaluation(checks, undefined, admissionCaveats(nodeId));
}
