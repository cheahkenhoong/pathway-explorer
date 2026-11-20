import type { EligibilityCheck } from './types';
import type { EntryEvaluation, MarginCheck, MarginUnit } from './recommendTypes';

export interface MarginConfig {
  /** A passing gate with a margin of at most this many steps is "Just Meets". */
  justMeetsSteps: number;
  /** Raw margin per one "step" in each unit. */
  stepSize: Record<MarginUnit, number>;
}

export const MARGIN_CONFIG: MarginConfig = {
  justMeetsSteps: 1,
  stepSize: { gradeSteps: 1, cgpa: 0.3, points: 2, percent: 5, credits: 1, atar: 5 },
};

const NO_NUMERIC_CAVEAT = 'No numeric bar on file; treated as Just Meets';
const GENERIC_FLOOR_CAVEAT = 'Placeholder entry bar; margin unconfirmed';
const ASSUMED_GRADE_CAVEAT = 'Subject grade bars assumed';

/** Non-academic admission gates (interview/MMI/UCAT/portfolio/…) can never be evaluated here, so
 * a check that is really one of them is reported as a caveat instead of counting as a failure. */
const ADMISSION_GATE_PATTERN = /\b(mmi|ucat|bmat|msat|isat|interview|portfolio|entrance test|health screening)\b/i;

function toMarginCheck(check: EligibilityCheck, index: number, cfg: MarginConfig): MarginCheck {
  const margin = check.margin;
  return {
    id: `${index}:${check.rule}`,
    label: check.rule,
    passed: check.passed,
    margin: margin ? margin.value : null,
    unit: margin ? margin.unit : null,
    steps: margin ? margin.value / cfg.stepSize[margin.unit] : null,
  };
}

export function toEntryEvaluation(
  checks: EligibilityCheck[],
  cfg: MarginConfig = MARGIN_CONFIG,
  extraCaveats: string[] = [],
): EntryEvaluation {
  const caveats = [...extraCaveats];
  const scored: EligibilityCheck[] = [];
  for (const check of checks) {
    if (ADMISSION_GATE_PATTERN.test(check.rule)) caveats.push(check.rule);
    else scored.push(check);
  }

  const marginChecks = scored.map((c, i) => toMarginCheck(c, i, cfg));
  const numeric = marginChecks.filter((c) => c.steps !== null);
  const minSteps = numeric.length > 0 ? Math.min(...numeric.map((c) => c.steps as number)) : null;
  const failed = scored.some((c) => !c.passed);

  if (scored.some((c) => c.margin?.assumed)) caveats.push(ASSUMED_GRADE_CAVEAT);

  let label: EntryEvaluation['label'];
  if (failed) label = 'fail';
  else if (minSteps === null) label = 'just';
  else label = minSteps <= cfg.justMeetsSteps ? 'just' : 'comfortable';

  let basis: EntryEvaluation['basis'] = 'none';
  if (numeric.length > 0) {
    const numericSource = scored.filter((c) => c.margin);
    basis = numericSource.every((c) => c.genericFloor) ? 'generic-floor' : 'sourced';
  }
  if (!failed && minSteps === null) caveats.unshift(NO_NUMERIC_CAVEAT);
  // A margin measured against a placeholder floor says nothing about real comfort, so never
  // promote it past Just Meets.
  if (label === 'comfortable' && basis === 'generic-floor') {
    label = 'just';
    caveats.push(GENERIC_FLOOR_CAVEAT);
  }

  return { label, minMarginSteps: minSteps, checks: marginChecks, caveats, basis };
}
