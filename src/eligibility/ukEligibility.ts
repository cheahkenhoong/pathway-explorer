/**
 * UK eligibility — the Master's/PhD gates stay the simple field-agnostic generic grade bars UK's
 * entry_rules.json provides (no per-field structure exists for those). The Foundation Year and
 * Degree gates are field-scoped: for every field the research workbook covers
 * (RESEARCH_FIELD_NAME_BY_ID), both reuse the same field+programme subject/grade checklist
 * mechanism Malaysia's own Foundation/Degree tracks use (preUChecklist.ts / masterRuleFor) — this
 * app has no separate UK-specific dataset naming exact per-field subject/grade bars, so the same
 * sourced benchmark is reused here too, with the Degree rule's source citation reworded
 * (describeRow's `genericSource` option) so it doesn't misattribute e.g. "Malaysian Medical
 * Council" as a UK-specific source. Fields the workbook doesn't cover, and parent qualifications
 * it can't resolve to a programme name, fall back to the older generic band-only
 * directDegreeVerdict below. Foundation additionally offers two not-field-scoped tracks (Arts/
 * Science) for students undecided on a field — see generateUkFieldGraph.ts's identical addition.
 */
import type { EligibilityContext, EligibilityRule, EligibilityState } from '../types/eligibility';
import type { EligibilityCheck, SpmFloor } from '../engines/types';
import { isSecondaryId, secondaryFloorChecks } from './secondaryGate';
import { capSubjectChecks } from '../engines/subjectLimit';
import { firstNumber, meetsBandThreshold } from '../engines/grades';
import { deriveBandFromSubjects } from './rules.dataDriven';
import { parseSubjectRequirement } from './researchParser';
import { evaluateCondition } from './researchEvaluator';
import { ukEntryRules, ukFees, ukFields } from '../graph/ukPathwayData';
import { RESEARCH_FIELD_NAME_BY_ID, masterRuleFor } from '../graph/researchData';
import { ADMISSION_BLOCKING_CONDITIONS } from './admissionConditions';
import { FOUNDATION_ARTS_FLOOR, foundationScienceSpreadCheck, isSubjectFreeField } from './genericFloors';
import { programmeNameForParent, describeRow, evalCtxFor, marginQualificationFor, computePreUChecklist, verdictToState } from './preUChecklist';

/** Strips parenthetical asides ("(=A-Level)", "(best 5)") before band-comparing — same
 * clean-then-parse approach as graph/generateFieldGraph.ts's parseDurationMonths. */
function stripParenthetical(raw: string): string {
  return raw.replace(/\(.*?\)/g, '').trim();
}

/** The real UK Foundation Year bar for an SPM/IGCSE parent ("5 credits (C+) incl. English &
 * Maths" / "5 subjects A*-C incl. English & Maths") — same shape every uk-foundation-{field} node
 * and the Arts track use as their base; the Science track adds foundationScienceSpreadCheck on
 * top (Maths is already covered here). IB MYP is read on its own 1-7 scale (5 subjects at grade 4+, the dataset's documented MYP floor) via secondaryFloorChecks. */
const UK_FOUNDATION_BASE_FLOOR: SpmFloor = { credits: '5C', subjects: ['Mathematics'], english: true };

/** The Navitas Pathway Programme's lower bar — 3 credits instead of the standard Foundation's 5,
 * no Mathematics requirement (not mentioned for Navitas, and AU's own Foundation floor doesn't
 * require it either), English still required. Mirrors genericFloors.ts's existing
 * DIPLOMA_GENERIC_FLOOR precedent (also a '3C' floor) — checkSpmFloor is fully generic on this
 * string, no new engine code needed. IB MYP gets the same unconditional-ELIGIBLE bypass the
 * standard Foundation route uses (see foundationVerdictFor) — no numeric MYP floor exists
 * anywhere in this dataset. */
const NAVITAS_FOUNDATION_BASE_FLOOR: SpmFloor = { credits: '3C', english: true };

/** Not-field-scoped Foundation track ids (see generateUkFieldGraph.ts's identical literal, incl.
 * its doc comment on the '-track' suffix avoiding a collision with the 'arts' field id) —
 * independent copy per house convention of not coupling graph-generation id lists with
 * eligibility-specific ones. */
const UK_FOUNDATION_TRACK_IDS = ['uk-foundation-arts-track', 'uk-foundation-science-track'];

/** Fields the Navitas Pathway Programme never leads into — independent copy of
 * generateUkFieldGraph.ts's identical set, per house convention of not coupling graph-generation
 * id lists with eligibility-specific ones. */
const NAVITAS_EXCLUDED_FIELD_IDS = new Set(['medicine', 'vetmed', 'dentistry', 'pharmacy']);

function hasAnyParentResult(ctx: EligibilityContext): boolean {
  return ctx.parentLevelResults.length > 0 || ctx.parentAggregateResult !== undefined;
}

/** Open-entry fallback for MY routes UK's flat model doesn't gate with a bar this app can check:
 * STPM/UEC's UK thresholds are expressed as A-Level-equivalent bands, not the CGPA/own-scale
 * results this app actually captures for them, and Foundation-progression/Diploma-transfer/
 * postgraduate-transfer are genuinely open once held. Mirrors rules.dataDriven.ts's identical
 * fallback for MY's own unmodelled routes. */
function openEntryVerdict(ctx: EligibilityContext): EligibilityState {
  return hasAnyParentResult(ctx) ? 'ELIGIBLE' : 'UNKNOWN';
}

/** The field's own real subject-preservation bar (same sourced text Diploma/Foundation reuse on
 * the MY side) layered on top of the base UK Foundation floor — undefined fieldId means a
 * not-field-scoped track (Arts/Science), which skips this entirely. */
function foundationFieldSubjectChecks(
  fieldId: string | undefined,
  results: EligibilityContext['parentLevelResults'],
  qualificationId?: string,
): EligibilityCheck[] {
  if (!fieldId || isSubjectFreeField(fieldId)) return [];
  const row = masterRuleFor(fieldId, 'SPM');
  const condition = row ? parseSubjectRequirement(row.prerequisiteSubjects) : null;
  if (!condition) return [];
  return evaluateCondition(condition, evalCtxFor(results, undefined, qualificationId)).checks;
}

/** Shared by every uk-foundation-* rule's evaluate/explain — trackChecks supplies whatever's on
 * top of the base floor (a field's real subjects, or the Science track's spread check, or
 * nothing for Arts). */
function foundationChecklistFor(
  ctx: EligibilityContext,
  trackChecks: (results: EligibilityContext['parentLevelResults'], parentId: string | null) => EligibilityCheck[],
  baseFloor: SpmFloor = UK_FOUNDATION_BASE_FLOOR,
): EligibilityCheck[] {
  if (!isSecondaryId(ctx.parentNodeId)) return [];
  // Prototype limit: at most three subject lines per checklist, base Mathematics/English included.
  return capSubjectChecks([...secondaryFloorChecks(ctx.parentNodeId, ctx.parentLevelResults, baseFloor), ...trackChecks(ctx.parentLevelResults, ctx.parentNodeId)]);
}

function foundationVerdictFor(
  ctx: EligibilityContext,
  trackChecks: (results: EligibilityContext['parentLevelResults'], parentId: string | null) => EligibilityCheck[],
  baseFloor: SpmFloor = UK_FOUNDATION_BASE_FLOOR,
): EligibilityState {
  if (!hasAnyParentResult(ctx)) return 'UNKNOWN';
  if (!isSecondaryId(ctx.parentNodeId)) return openEntryVerdict(ctx);
  const checks = foundationChecklistFor(ctx, trackChecks, baseFloor);
  return verdictToState(checks.every((c) => c.passed), checks);
}

/** Navitas Pathway Programme's own verdict/checklist — same shape as foundationVerdictFor/
 * foundationChecklistFor but against NAVITAS_FOUNDATION_BASE_FLOOR and with no trackChecks
 * (the node is field-agnostic, like the Arts/Science tracks, so there's no per-field subject
 * add-on to layer on top). Kept as independent small functions rather than parameterizing the
 * existing ones, per this file's own convention of separate copies over coupling. */
function navitasChecklistFor(ctx: EligibilityContext): EligibilityCheck[] {
  if (!isSecondaryId(ctx.parentNodeId)) return [];
  return secondaryFloorChecks(ctx.parentNodeId, ctx.parentLevelResults, NAVITAS_FOUNDATION_BASE_FLOOR);
}

function navitasVerdictFor(ctx: EligibilityContext): EligibilityState {
  if (!hasAnyParentResult(ctx)) return 'UNKNOWN';
  if (!isSecondaryId(ctx.parentNodeId)) return openEntryVerdict(ctx);
  const checks = navitasChecklistFor(ctx);
  return verdictToState(checks.every((c) => c.passed), checks);
}

function directDegreeVerdict(ctx: EligibilityContext): EligibilityState {
  const parentId = ctx.parentNodeId;

  if (parentId === 'a_level') {
    if (ctx.parentLevelResults.length === 0) return 'UNKNOWN';
    const band = deriveBandFromSubjects(ctx.parentLevelResults);
    if (!band) return 'UNKNOWN';
    const threshold = stripParenthetical(ukEntryRules.direct_degree['A-Level'].typical);
    return meetsBandThreshold(band, threshold) ? 'ELIGIBLE' : 'INELIGIBLE';
  }
  if (parentId === 'ibdp') {
    if (ctx.parentAggregateResult?.kind !== 'points') return 'UNKNOWN';
    const threshold = firstNumber(ukEntryRules.direct_degree['IBDP'].typical);
    return threshold !== null && ctx.parentAggregateResult.value >= threshold ? 'ELIGIBLE' : 'INELIGIBLE';
  }
  if (parentId === 'ausmat' || parentId === 'sace') {
    if (ctx.parentAggregateResult?.kind !== 'atar') return 'UNKNOWN';
    const threshold = firstNumber(ukEntryRules.direct_degree['SACE/AUSMAT'].typical);
    return threshold !== null && ctx.parentAggregateResult.value >= threshold ? 'ELIGIBLE' : 'INELIGIBLE';
  }
  // stpm/uec (scale mismatch — see openEntryVerdict), uk-foundation-*, diploma-{field}.
  return openEntryVerdict(ctx);
}

/** UK Master's/PhD gate on a degree classification (2:1/2:2/First) this app has no input for —
 * treated as open entry once a prior result exists, same rationale as openEntryVerdict. */
function postgraduateVerdict(ctx: EligibilityContext): EligibilityState {
  return openEntryVerdict(ctx);
}

export function generateUkEligibilityRules(): EligibilityRule[] {
  const rules: EligibilityRule[] = [];
  const { foundation_route: foundationRoute, direct_degree: directDegree, postgraduate } = ukEntryRules;

  const foundationBaseDescription = `Indicative: UK Foundation Year typically needs ${foundationRoute.SPM} (SPM), ${foundationRoute.IGCSE} (IGCSE), or ${foundationRoute.IB_MYP} (IB MYP). Oxbridge do not run a Foundation Year.`;

  const genericDirectDegreeDescription = `Indicative: typical UK direct entry is A-Level ${directDegree['A-Level'].typical}, IBDP ${directDegree['IBDP'].typical}, or ATAR ${directDegree['SACE/AUSMAT'].typical}. STPM, UEC, Foundation-progression, and Diploma-transfer are treated as open entry once results are entered in this prototype.`;

  for (const field of ukFields) {
    const fieldFees = ukFees[field.id];
    if (!fieldFees || !Object.values(fieldFees).some((entry) => entry.offered)) continue;

    const researchFieldLabel = RESEARCH_FIELD_NAME_BY_ID[field.id];
    const blockingConditions = ADMISSION_BLOCKING_CONDITIONS[field.id];

    const foundationFieldSubjects = researchFieldLabel ? masterRuleFor(field.id, 'SPM')?.prerequisiteSubjects : undefined;
    const foundationFieldHasSubjectReq = !isSubjectFreeField(field.id) && Boolean(foundationFieldSubjects && parseSubjectRequirement(foundationFieldSubjects));
    // Arts-driven fields need only the credit floor, with no required subjects (not even Mathematics / English).
    const foundationFloor = isSubjectFreeField(field.id) ? FOUNDATION_ARTS_FLOOR : UK_FOUNDATION_BASE_FLOOR;

    rules.push({
      id: `rule-uk-foundation-${field.id}`,
      nodeId: `uk-foundation-${field.id}`,
      description: foundationFieldHasSubjectReq
        ? `${foundationBaseDescription} This field also typically expects: ${foundationFieldSubjects!.trim()}.`
        : foundationBaseDescription,
      evaluate: (ctx) => foundationVerdictFor(ctx, (results) => foundationFieldSubjectChecks(field.id, results), foundationFloor),
      explain: (ctx) =>
        foundationChecklistFor(
          ctx,
          (results) => foundationFieldSubjectChecks(field.id, results, marginQualificationFor(ctx, ctx.parentNodeId)),
          foundationFloor,
        ),
    });

    rules.push({
      id: `rule-uk-degree-${field.id}`,
      nodeId: `uk-degree-${field.id}`,
      description: (ctx) => {
        if (researchFieldLabel) {
          const programmeName = programmeNameForParent(ctx.parentNodeId);
          if (programmeName) {
            const row = masterRuleFor(field.id, programmeName);
            return describeRow(row, programmeName, researchFieldLabel, { genericSource: true });
          }
        }
        return genericDirectDegreeDescription;
      },
      evaluate: (ctx) => {
        if (!researchFieldLabel) return directDegreeVerdict(ctx);
        const programmeName = programmeNameForParent(ctx.parentNodeId);
        const hasAnyResult = hasAnyParentResult(ctx);
        if (!programmeName) return hasAnyResult ? 'ELIGIBLE' : 'UNKNOWN';
        if (!hasAnyResult) return 'UNKNOWN';
        const preU = computePreUChecklist(field.id, ctx);
        if (!preU) return 'ELIGIBLE';
        const state = verdictToState(preU.passed, preU.checks);
        return state === 'ELIGIBLE' && blockingConditions ? 'CONDITIONALLY_ELIGIBLE' : state;
      },
      explain: (ctx) => {
        if (!researchFieldLabel) return [];
        const preU = computePreUChecklist(field.id, ctx);
        return preU?.checks.map((c) => ({ ...c, section: preU.label })) ?? [];
      },
    });

    // Navitas Pathway Programme's Bachelor's stage (uk-degree-navitas-{field}) — the identical
    // academic bar as the regular uk-degree-{field} rule above (same evaluate/explain closures,
    // reused as-is), since only the SELECTABLE INSTITUTIONS differ between the two routes, not
    // the underlying entry requirement.
    if (!NAVITAS_EXCLUDED_FIELD_IDS.has(field.id)) {
      rules.push({
        id: `rule-uk-degree-navitas-${field.id}`,
        nodeId: `uk-degree-navitas-${field.id}`,
        description: (ctx) => {
          if (researchFieldLabel) {
            const programmeName = programmeNameForParent(ctx.parentNodeId);
            if (programmeName) {
              const row = masterRuleFor(field.id, programmeName);
              return describeRow(row, programmeName, researchFieldLabel, { genericSource: true });
            }
          }
          return genericDirectDegreeDescription;
        },
        evaluate: (ctx) => {
          if (!researchFieldLabel) return directDegreeVerdict(ctx);
          const programmeName = programmeNameForParent(ctx.parentNodeId);
          const hasAnyResult = hasAnyParentResult(ctx);
          if (!programmeName) return hasAnyResult ? 'ELIGIBLE' : 'UNKNOWN';
          if (!hasAnyResult) return 'UNKNOWN';
          const preU = computePreUChecklist(field.id, ctx);
          if (!preU) return 'ELIGIBLE';
          const state = verdictToState(preU.passed, preU.checks);
          return state === 'ELIGIBLE' && blockingConditions ? 'CONDITIONALLY_ELIGIBLE' : state;
        },
        explain: (ctx) => {
          if (!researchFieldLabel) return [];
          const preU = computePreUChecklist(field.id, ctx);
          return preU?.checks.map((c) => ({ ...c, section: preU.label })) ?? [];
        },
      });
    }

    rules.push({
      id: `rule-uk-master-${field.id}`,
      nodeId: `uk-master-${field.id}`,
      description: `Indicative: UK Master's typically needs a ${postgraduate.masters_standard.uk} degree (CGPA ${postgraduate.masters_standard.cgpa}); treated as open entry once a prior result is entered in this prototype.`,
      evaluate: postgraduateVerdict,
    });

    rules.push({
      id: `rule-uk-phd-${field.id}`,
      nodeId: `uk-phd-${field.id}`,
      description: `Indicative: UK PhD entry needs ${postgraduate.phd.needs}; treated as open entry once a prior result is entered in this prototype.`,
      evaluate: postgraduateVerdict,
    });
  }

  // Navitas Pathway Programme — a not-field-scoped, lower-bar (3-credit) alternative to the
  // standard 5-credit Foundation Year above, restricted downstream to Navitas partner
  // universities only (see generateUkFieldGraph.ts).
  rules.push({
    id: 'rule-uk-foundation-navitas',
    nodeId: 'uk-foundation-navitas',
    description:
      "Indicative: the Navitas Pathway Programme is a lower-bar alternative to the standard UK Foundation Year — 3 credits (C+) incl. English from SPM/IGCSE, or completion for IB MYP, versus the standard 5-credit bar. Progresses to a Bachelor's only at Navitas partner universities.",
    evaluate: navitasVerdictFor,
    explain: navitasChecklistFor,
  });

  // Foundation in Arts / Foundation in Science — not-field-scoped tracks for students undecided
  // on a field (confirmed with the user). Same base UK Foundation floor as every field-specific
  // uk-foundation-{field} rule above; Science additionally needs the science-spread check (Maths
  // is already in the base floor).
  for (const nodeId of UK_FOUNDATION_TRACK_IDS) {
    const isScience = nodeId.endsWith('-science-track');
    const trackChecks = (results: EligibilityContext['parentLevelResults'], parentId: string | null): EligibilityCheck[] =>
      isScience ? [foundationScienceSpreadCheck(results, isSecondaryId(parentId) ? parentId : 'spm')] : [];

    rules.push({
      id: `rule-${nodeId}`,
      nodeId,
      description: isScience
        ? `${foundationBaseDescription} This track also expects at least 2 of Biology/Physics/Chemistry.`
        : foundationBaseDescription,
      // The Arts track needs only the credit floor; the Science track keeps the standard bar.
      evaluate: (ctx) => foundationVerdictFor(ctx, trackChecks, isScience ? undefined : FOUNDATION_ARTS_FLOOR),
      explain: (ctx) => foundationChecklistFor(ctx, trackChecks, isScience ? undefined : FOUNDATION_ARTS_FLOOR),
    });
  }

  return rules;
}
