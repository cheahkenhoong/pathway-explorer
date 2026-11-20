/**
 * Shared Pre-U/Foundation/Diploma admission checklist — the field-specific subject+aggregate gate
 * sourced from master_rules.json, keyed by (field, preceding programme). Originally built for
 * Malaysia's Degree track (rules.research.ts), and reused as-is by ukEligibility.ts/auEligibility
 * .ts: the workbook has no separate UK/AU dataset naming exact per-field subject/grade bars, so
 * the same sourced benchmark is reused there too — but the source citation is reworded for those
 * two countries (see describeRow's `genericSource` option), since citing e.g. "Malaysian Medical
 * Council" on a UK/AU Degree card would misattribute the bar as UK/AU-specific when it isn't.
 *
 * Deliberately excludes the secondary-stage (SPM/IGCSE/IB MYP) checklist — that's MY-only logic
 * and stays local to rules.research.ts's own computeSecondaryChecklist.
 */
import type { EligibilityContext, EligibilityState } from '../types/eligibility';
import type { EligibilityCheck } from '../engines/types';
import type { MasterRuleRow, RequirementCondition } from '../engines/researchTypes';
import type { AggregateScoringKind } from './researchParser';
import { parseSubjectRequirement, parseMinimumOverall } from './researchParser';
import { evaluateCondition } from './researchEvaluator';
import type { ConditionEvalContext } from './researchEvaluator';
import { RESEARCH_FIELD_NAME_BY_ID, masterRuleFor } from '../graph/researchData';
import { isSubjectFreeField } from './genericFloors';

/** Graph node id -> the workbook's own programme name. Foundation/Diploma are field-scoped
 * (foundation-{field}/diploma-{field}) so they're matched by prefix in programmeNameForParent
 * instead of listed here. */
export const PROGRAMME_NAME_BY_NODE_ID: Record<string, string> = {
  spm: 'SPM',
  igcse: 'IGCSE',
  ibmyp: 'IB MYP',
  a_level: 'A-Level',
  ausmat: 'AUSMAT',
  sace: 'SACE',
  cimp: 'CIMP',
  mufy: 'MUFY',
  ibdp: 'IBDP',
  uec: 'UEC',
  stpm: 'STPM',
  matrikulasi: 'Matrikulasi',
};

/** Which aggregate scale each workbook programme's "Minimum Overall/Score" text should be read
 * on, mirroring resultInputKind.ts's per-qualification scale choices. AUSMAT/SACE are 'atar':
 * this app captures them natively as ATAR, and parseMinimumOverall's 'atar' branch only ever
 * extracts a threshold when the text states an explicit ATAR figure, most rows are "80%"-style
 * prose with no ATAR keyword attached (the workbook's own "institution conversion required"
 * case), which correctly stays descriptive-only rather than cross-converting a mismatched scale. */
export const AGGREGATE_SCALE_BY_PROGRAMME: Record<string, AggregateScoringKind | null> = {
  'A-Level': 'band',
  AUSMAT: 'atar',
  SACE: 'atar',
  CIMP: 'percent',
  MUFY: 'percent',
  IBDP: 'points',
  UEC: 'count',
  STPM: 'cgpa',
  Foundation: 'cgpa',
  Matrikulasi: 'cgpa',
  Diploma: 'cgpa',
};

export function programmeNameForParent(parentNodeId: string | null): string | null {
  if (!parentNodeId) return null;
  // 'foundation-{field}' (MY) and 'uk-/au-foundation-{field}' (per-country field tracks) all
  // count as entering a Degree from Foundation — same real bar regardless of which country's
  // Foundation Year the student actually took.
  if (parentNodeId.startsWith('foundation-') || parentNodeId.startsWith('uk-foundation-') || parentNodeId.startsWith('au-foundation-')) {
    return 'Foundation';
  }
  if (parentNodeId.startsWith('diploma-')) return 'Diploma';
  return PROGRAMME_NAME_BY_NODE_ID[parentNodeId] ?? null;
}

export function verdictToState(passed: boolean, checks: EligibilityCheck[]): EligibilityState {
  if (checks.length === 0) return 'UNKNOWN';
  if (passed) return 'ELIGIBLE';
  return checks.some((c) => c.passed) ? 'POTENTIAL' : 'INELIGIBLE';
}

/** Builds the checkable condition tree for one master_rules.json row — subjects and aggregate
 * combined with AND when both are present. Null when neither column parsed (descriptive-only
 * row: real sourced text still displays via describeRow, just with nothing to auto-check). */
/** The workbook's name for each subject-free field (see genericFloors.ts's isSubjectFreeField). */
const isSubjectFreeFieldName = (workbookFieldName: string): boolean =>
  Object.entries(RESEARCH_FIELD_NAME_BY_ID).some(([id, name]) => name === workbookFieldName && isSubjectFreeField(id));

export function conditionForRow(row: MasterRuleRow | undefined): RequirementCondition | null {
  if (!row) return null;
  const subjectTree = isSubjectFreeFieldName(row.field) ? null : parseSubjectRequirement(row.prerequisiteSubjects);
  const scale = AGGREGATE_SCALE_BY_PROGRAMME[row.programme] ?? null;
  const aggregateTree = scale ? parseMinimumOverall(scale, row.minimumOverall) : null;
  const parts = [subjectTree, aggregateTree].filter((c): c is RequirementCondition => c !== null);
  if (parts.length === 0) return null;
  return parts.length === 1 ? parts[0] : { kind: 'and', children: parts };
}

/** `genericSource: true` reworks the trailing citation so it doesn't misattribute a Malaysia-
 * sourced bar (e.g. "Malaysian Medical Council") as UK/AU-specific when reused there. */
export function describeRow(
  row: MasterRuleRow | undefined,
  programmeName: string,
  fieldLabel: string,
  options?: { genericSource?: boolean },
): string {
  if (!row) return `No research data yet for ${programmeName} → ${fieldLabel}.`;
  const bar = row.minimumOverall.trim();
  const subjects = row.prerequisiteSubjects.trim();
  const requirementText = [bar, subjects && subjects !== bar ? `Prerequisite subjects: ${subjects}.` : null]
    .filter(Boolean)
    .join(' ');
  const citation = options?.genericSource
    ? "Indicative general admission bar (same benchmark used for Malaysia's Degree track) — confirm exact requirements with the university."
    : `(Source: ${row.sourceLayer}.)`;
  return `${requirementText} ${citation}`;
}

export const evalCtxFor = (
  results: EligibilityContext['parentLevelResults'],
  aggregate: EligibilityContext['parentAggregateResult'],
  qualificationId?: string,
): ConditionEvalContext => ({
  subjectResults: results,
  aggregateResult: aggregate,
  ...(qualificationId ? { qualificationId } : {}),
});

/** Grade-margin mode for one result set: only when the context opted in (EligibilityContext
 * .qualificationId), graded on the scale of whichever qualification actually owns `results` (the
 * immediate parent's for the Pre-U/Foundation checklist, the secondary ancestor's for the SPM/
 * IGCSE checklist) — a mismatched owner without a per-subject scale falls back to presence-only. */
export function marginQualificationFor(ctx: EligibilityContext, resultsOwnerId: string | null): string | undefined {
  return ctx.qualificationId && resultsOwnerId ? resultsOwnerId : undefined;
}

/** The Pre-U/Foundation/Diploma checklist: the field's real admission gate for whichever
 * qualifying programme actually precedes this Degree node in *this* student's tree. Always
 * computed (not gated on whether results exist yet) so the full checklist is visible from the
 * moment the card appears, with items showing "not yet entered" until the student fills them in. */
export function computePreUChecklist(
  fieldId: string,
  ctx: EligibilityContext,
): { label: string; passed: boolean; checks: EligibilityCheck[] } | null {
  const programmeName = programmeNameForParent(ctx.parentNodeId);
  if (!programmeName) return null;
  const row = masterRuleFor(fieldId, programmeName);
  const condition = conditionForRow(row);
  if (!condition) return null;
  const evalCtx = evalCtxFor(ctx.parentLevelResults, ctx.parentAggregateResult, marginQualificationFor(ctx, ctx.parentNodeId));
  const { passed, checks } = evaluateCondition(condition, evalCtx);
  return { label: programmeName, passed, checks };
}
