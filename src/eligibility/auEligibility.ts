/**
 * AU eligibility — mirrors eligibility/ukEligibility.ts's structure but is not a literal port:
 * the AU data supports (and lacks) different real checks than the UK data does for its generic,
 * field-agnostic Foundation Year and Master's/PhD gates:
 *
 * - STPM is a REAL, checkable bar here: AU's entry_rules.json states it as "CGPA 2.5-3.3", a
 *   figure directly comparable to what this app actually captures for STPM
 *   (resultInputKindFor('stpm') === 'cgpa'). This is unlike the UK dataset, where STPM's bar is
 *   phrased in A-Level-equivalent bands — a genuine scale mismatch there, so UK treats STPM as
 *   open entry. AU does not have that mismatch, so it gets a real check.
 * - IBDP is a real check (points), same as UK.
 * - A-Level's AU bar ("ATAR equiv ~70-85") IS a parseable number, but this app only captures
 *   A-Level as per-subject letter grades — there's no ATAR-equivalent aggregate to compare it
 *   against, so it's a genuine scale mismatch (same category UK's STPM is in) and falls back to
 *   open entry.
 * - SACE/AUSMAT's "typical" bar is literally "ATAR (native fit)" — no numeric floor at all (only
 *   "competitive" has a number, and that's the Go8-tier bar, not the baseline). Open entry.
 * - UEC's bar mixes a count+grade phrase against an ATAR-equivalent, not checkable against UEC's
 *   own 9-band scale. Open entry, matching UK's identical UEC treatment.
 * - Postgraduate (Master's/PhD) gates on a prior-degree CGPA/classification this app has no
 *   input for anywhere — same rationale UK's postgraduateVerdict uses. Open entry.
 *
 * The Degree gate itself is NOT this generic band check for fields the research workbook covers
 * (RESEARCH_FIELD_NAME_BY_ID) — see ukEligibility.ts's file-level doc comment, which this file
 * mirrors exactly: it reuses preUChecklist.ts's shared field+programme subject/grade checklist
 * mechanism instead, with a reworded source citation. Only non-research fields, and parent
 * qualifications with no resolvable programme name (e.g. the flat 'au-foundation-year' product),
 * fall back to directDegreeVerdict below.
 */
import type { EligibilityContext, EligibilityRule, EligibilityState } from '../types/eligibility';
import type { EligibilityCheck, SpmFloor } from '../engines/types';
import { isSecondaryId, secondaryFloorChecks } from './secondaryGate';
import { capSubjectChecks } from '../engines/subjectLimit';
import { firstNumber } from '../engines/grades';
import { parseSubjectRequirement } from './researchParser';
import { evaluateCondition } from './researchEvaluator';
import { auEntryRules, auFees, auFields } from '../graph/auPathwayData';
import { RESEARCH_FIELD_NAME_BY_ID, masterRuleFor } from '../graph/researchData';
import { ADMISSION_BLOCKING_CONDITIONS } from './admissionConditions';
import { FOUNDATION_ARTS_FLOOR, foundationScienceSpreadCheck, isSubjectFreeField, subjectCreditCheck } from './genericFloors';
import { programmeNameForParent, describeRow, evalCtxFor, marginQualificationFor, computePreUChecklist, verdictToState } from './preUChecklist';

/** Strips parenthetical asides ("(ATAR ~70-88)") before threshold-comparing — same clean-then-
 * parse approach as graph/generateFieldGraph.ts's parseDurationMonths. */
function stripParenthetical(raw: string): string {
  return raw.replace(/\(.*?\)/g, '').trim();
}

/** The real AU Foundation Year bar for an SPM/IGCSE parent ("5 credits (C+) incl. English" — no
 * Mathematics, unlike the UK's bar) — same shape every au-foundation-{field} node and the Arts
 * track use as their base; the Science track adds Mathematics + foundationScienceSpreadCheck on
 * top (confirmed with the user as the deliberate Science-track addition, applied even though
 * AU's own generic bar doesn't otherwise mention Mathematics). IB MYP has no numeric floor
 * ("Completion with good grades"), so it isn't a lookup key here — handled as a direct ELIGIBLE
 * branch below instead. */
const AU_FOUNDATION_BASE_FLOOR: SpmFloor = { credits: '5C', english: true };

/** The Navitas Pathway Programme's lower bar — 3 credits instead of the standard Foundation's 5,
 * English still required. Mirrors genericFloors.ts's existing DIPLOMA_GENERIC_FLOOR precedent
 * (also a '3C' floor) — checkSpmFloor is fully generic on this string, no new engine code
 * needed. IB MYP gets the same unconditional-ELIGIBLE bypass the standard Foundation route uses
 * (see foundationVerdictFor) — no numeric MYP floor exists anywhere in this dataset. */
const NAVITAS_FOUNDATION_BASE_FLOOR: SpmFloor = { credits: '3C', english: true };

/** Not-field-scoped Foundation track ids (see generateAuFieldGraph.ts's identical literal, incl.
 * its doc comment on the '-track' suffix avoiding a collision with the 'arts' field id) —
 * independent copy per house convention of not coupling graph-generation id lists with
 * eligibility-specific ones. */
const AU_FOUNDATION_TRACK_IDS = ['au-foundation-arts-track', 'au-foundation-science-track'];

/** Fields the Navitas Pathway Programme never leads into — independent copy of
 * generateAuFieldGraph.ts's identical set, per house convention of not coupling graph-generation
 * id lists with eligibility-specific ones. */
const NAVITAS_EXCLUDED_FIELD_IDS = new Set(['medicine', 'vetmed', 'dentistry', 'pharmacy']);

function hasAnyParentResult(ctx: EligibilityContext): boolean {
  return ctx.parentLevelResults.length > 0 || ctx.parentAggregateResult !== undefined;
}

/** Open-entry fallback for routes AU's data doesn't give this app a checkable bar for — see the
 * file-level doc comment above for which routes land here and why. */
function openEntryVerdict(ctx: EligibilityContext): EligibilityState {
  return hasAnyParentResult(ctx) ? 'ELIGIBLE' : 'UNKNOWN';
}

/** The field's own real subject-preservation bar (same sourced text Diploma/Foundation reuse on
 * the MY side) layered on top of the base AU Foundation floor — undefined fieldId means a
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

/** Shared by every au-foundation-* rule's evaluate/explain — trackChecks supplies whatever's on
 * top of the base floor (a field's real subjects, or the Science track's Maths + spread check,
 * or nothing for Arts). */
function foundationChecklistFor(
  ctx: EligibilityContext,
  trackChecks: (results: EligibilityContext['parentLevelResults'], parentId: string | null) => EligibilityCheck[],
  baseFloor: SpmFloor = AU_FOUNDATION_BASE_FLOOR,
): EligibilityCheck[] {
  if (!isSecondaryId(ctx.parentNodeId)) return [];
  // Prototype limit: at most three subject lines per checklist, base Mathematics/English included.
  return capSubjectChecks([...secondaryFloorChecks(ctx.parentNodeId, ctx.parentLevelResults, baseFloor), ...trackChecks(ctx.parentLevelResults, ctx.parentNodeId)]);
}

function foundationVerdictFor(
  ctx: EligibilityContext,
  trackChecks: (results: EligibilityContext['parentLevelResults'], parentId: string | null) => EligibilityCheck[],
  baseFloor: SpmFloor = AU_FOUNDATION_BASE_FLOOR,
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

  if (parentId === 'stpm') {
    if (ctx.parentAggregateResult?.kind !== 'cgpa') return 'UNKNOWN';
    const threshold = firstNumber(stripParenthetical(auEntryRules.direct_degree.STPM.typical));
    return threshold !== null && ctx.parentAggregateResult.value >= threshold ? 'ELIGIBLE' : 'INELIGIBLE';
  }
  if (parentId === 'ibdp') {
    if (ctx.parentAggregateResult?.kind !== 'points') return 'UNKNOWN';
    const threshold = firstNumber(auEntryRules.direct_degree.IBDP.typical);
    return threshold !== null && ctx.parentAggregateResult.value >= threshold ? 'ELIGIBLE' : 'INELIGIBLE';
  }
  // a_level (ATAR-equivalent bar vs letter-grade input — scale mismatch), ausmat/sace (native
  // fit, no baseline floor stated), uec (ATAR-equivalent bar vs UEC's own scale — scale
  // mismatch), au-foundation-year, diploma-{field}.
  return openEntryVerdict(ctx);
}

/** AU Master's/PhD gate on a prior-degree CGPA/classification this app has no input for —
 * treated as open entry once a prior result exists, same rationale as openEntryVerdict. */
function postgraduateVerdict(ctx: EligibilityContext): EligibilityState {
  return openEntryVerdict(ctx);
}

export function generateAuEligibilityRules(): EligibilityRule[] {
  const rules: EligibilityRule[] = [];
  const { foundation_route: foundationRoute, direct_degree: directDegree, postgraduate } = auEntryRules;

  const foundationBaseDescription = `Indicative: AU Foundation Year typically needs ${foundationRoute.SPM} (SPM), ${foundationRoute.IGCSE} (IGCSE), or ${foundationRoute.IB_MYP} (IB MYP). Specialist universities (Divinity, Avondale, Batchelor) do not run a Foundation Year.`;

  const genericDirectDegreeDescription = `Indicative: typical AU direct entry is STPM ${directDegree.STPM.typical}, or IBDP ${directDegree.IBDP.typical}. A-Level, SACE/AUSMAT, UEC, Foundation-progression, and Diploma-transfer are treated as open entry once results are entered in this prototype.`;

  for (const field of auFields) {
    const fieldFees = auFees[field.id];
    if (!fieldFees || !Object.values(fieldFees).some((entry) => entry.offered)) continue;

    const researchFieldLabel = RESEARCH_FIELD_NAME_BY_ID[field.id];
    const blockingConditions = ADMISSION_BLOCKING_CONDITIONS[field.id];

    const foundationFieldSubjects = researchFieldLabel ? masterRuleFor(field.id, 'SPM')?.prerequisiteSubjects : undefined;
    const foundationFieldHasSubjectReq = !isSubjectFreeField(field.id) && Boolean(foundationFieldSubjects && parseSubjectRequirement(foundationFieldSubjects));
    // Arts-driven fields need only the credit floor, with no required subjects (not even Mathematics / English).
    const foundationFloor = isSubjectFreeField(field.id) ? FOUNDATION_ARTS_FLOOR : AU_FOUNDATION_BASE_FLOOR;

    rules.push({
      id: `rule-au-foundation-${field.id}`,
      nodeId: `au-foundation-${field.id}`,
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
      id: `rule-au-degree-${field.id}`,
      nodeId: `au-degree-${field.id}`,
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

    // Navitas Pathway Programme's Bachelor's stage (au-degree-navitas-{field}) — the identical
    // academic bar as the regular au-degree-{field} rule above (same evaluate/explain closures,
    // reused as-is), since only the SELECTABLE INSTITUTIONS differ between the two routes, not
    // the underlying entry requirement.
    if (!NAVITAS_EXCLUDED_FIELD_IDS.has(field.id)) {
      rules.push({
        id: `rule-au-degree-navitas-${field.id}`,
        nodeId: `au-degree-navitas-${field.id}`,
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
      id: `rule-au-master-${field.id}`,
      nodeId: `au-master-${field.id}`,
      description: `Indicative: AU Master's typically needs ${postgraduate.masters_go8.req} (Go8) or ${postgraduate.masters_other.req} (other universities); treated as open entry once a prior result is entered in this prototype.`,
      evaluate: postgraduateVerdict,
    });

    rules.push({
      id: `rule-au-phd-${field.id}`,
      nodeId: `au-phd-${field.id}`,
      description: `Indicative: AU PhD entry needs ${postgraduate.phd.needs}; treated as open entry once a prior result is entered in this prototype.`,
      evaluate: postgraduateVerdict,
    });
  }

  // Navitas Pathway Programme — a not-field-scoped, lower-bar (3-credit) alternative to the
  // standard 5-credit Foundation Year above, restricted downstream to Navitas partner
  // universities only (see generateAuFieldGraph.ts).
  rules.push({
    id: 'rule-au-foundation-navitas',
    nodeId: 'au-foundation-navitas',
    description:
      "Indicative: the Navitas Pathway Programme is a lower-bar alternative to the standard AU Foundation Year — 3 credits (C+) incl. English from SPM/IGCSE, or completion for IB MYP, versus the standard 5-credit bar. Progresses to a Bachelor's only at Navitas partner universities.",
    evaluate: navitasVerdictFor,
    explain: navitasChecklistFor,
  });

  // Foundation in Arts / Foundation in Science — not-field-scoped tracks for students undecided
  // on a field (confirmed with the user). Same base AU Foundation floor as every field-specific
  // au-foundation-{field} rule above; Science additionally needs Mathematics (not part of AU's
  // own generic bar) plus the science-spread check.
  for (const nodeId of AU_FOUNDATION_TRACK_IDS) {
    const isScience = nodeId.endsWith('-science-track');
    const trackChecks = (results: EligibilityContext['parentLevelResults'], parentId: string | null): EligibilityCheck[] =>
      isScience ? [subjectCreditCheck(results, 'Mathematics'), foundationScienceSpreadCheck(results, isSecondaryId(parentId) ? parentId : 'spm')] : [];

    rules.push({
      id: `rule-${nodeId}`,
      nodeId,
      description: isScience
        ? `${foundationBaseDescription} This track also expects Mathematics plus at least 2 of Biology/Physics/Chemistry.`
        : foundationBaseDescription,
      // The Arts track needs only the credit floor; the Science track keeps the standard bar.
      evaluate: (ctx) => foundationVerdictFor(ctx, trackChecks, isScience ? undefined : FOUNDATION_ARTS_FLOOR),
      explain: (ctx) => foundationChecklistFor(ctx, trackChecks, isScience ? undefined : FOUNDATION_ARTS_FLOOR),
    });
  }

  return rules;
}
