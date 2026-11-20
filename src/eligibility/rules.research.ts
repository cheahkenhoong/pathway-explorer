/**
 * Generates foundation-{field}/diploma-{field}/degree-{field} eligibility rules from the
 * research workbook (src/pathway-data/research/*.json) instead of entry_rules.json — see
 * graph/researchData.ts, eligibility/researchParser.ts, eligibility/researchEvaluator.ts.
 * Replaces rules.dataDriven.ts for the 31 fields RESEARCH_FIELD_NAME_BY_ID covers; useEligibility
 * .ts's rulesFor() still falls back to rules.dataDriven.ts's output for 'education', the one
 * field the workbook doesn't have under a matching name.
 *
 * The key improvement over rules.dataDriven.ts: every rule's description is a *function* of the
 * pathway instance (EligibilityRule.description's function form), so a Degree card sources its
 * requirement text from whichever qualification actually precedes it in *this* student's tree —
 * SPM, IGCSE, IB MYP, A-Level, IBDP, AUSMAT, SACE, CIMP, MUFY, UEC, STPM, Matrikulasi, Foundation,
 * or Diploma all get their own real, sourced text now, not one static blurb reused everywhere.
 */
import type { EligibilityContext, EligibilityRule } from '../types/eligibility';
import type { EligibilityCheck } from '../engines/types';
import type { MasterRuleRow } from '../engines/researchTypes';
import { parseSubjectRequirement } from './researchParser';
import { evaluateCondition } from './researchEvaluator';
import { masterRuleFor, secondaryPathwayGateFor, RESEARCH_FIELD_NAME_BY_ID } from '../graph/researchData';
import { entryRules } from '../graph/pathwayData';
import { BM_SEJARAH_SUBJECTS } from './secondaryScales';
import { SECONDARY_LABEL, isSecondaryId, secondaryCertificateChecks, secondaryCertificateGate, secondaryCombinedCertificateCheck, secondaryFloorChecks } from './secondaryGate';
import { resolveSecondaryResults } from './secondaryPrerequisite';
import { ADMISSION_BLOCKING_CONDITIONS } from './admissionConditions';
import { GENERIC_PREU_ROUTE_IDS, FOUNDATION_TRACK_ROUTE_IDS } from '../graph/generateFieldGraph';
import {
  AGGREGATE_SCALE_BY_PROGRAMME,
  PROGRAMME_NAME_BY_NODE_ID,
  programmeNameForParent,
  describeRow,
  evalCtxFor,
  conditionForRow,
  marginQualificationFor,
  computePreUChecklist,
  verdictToState,
} from './preUChecklist';
import {
  DIPLOMA_GENERIC_FLOOR,
  PREU_GENERIC_CREDIT_FLOOR,
  ROUTES_REQUIRING_BM_CREDIT,
  FOUNDATION_ARTS_FLOOR,
  checkFoundationScienceTrack,
  foundationCreditFloorFor,
  isSubjectFreeField,
  markGenericFloor,
} from './genericFloors';

export { AGGREGATE_SCALE_BY_PROGRAMME };

/** Display labels for the secondary-stage checklist section header — deliberately distinct from
 * preUChecklist.ts's PROGRAMME_NAME_BY_NODE_ID, since here we want the label the student actually
 * recognises rather than the workbook's own programme name. */
const SECONDARY_DISPLAY_NAME: Record<string, string> = {
  spm: 'SPM',
  igcse: 'IGCSE',
  ibmyp: 'IB MYP',
};

/** "Bahasa Melayu and Sejarah" for SPM; for IGCSE/IB MYP the equivalent subjects are named in brackets. */
function certificateSubjectsText(id: 'spm' | 'igcse' | 'ibmyp', bmCredit = false): string {
  const bm = bmCredit ? 'a credit in Bahasa Melayu' : 'a pass in Bahasa Melayu';
  if (id === 'spm') return `${bm} and Sejarah`;
  const subjects = BM_SEJARAH_SUBJECTS[id];
  return `${bm} (${subjects.bm.token}) and Sejarah (${subjects.sejarah.token})`;
}

export function generateResearchEligibilityRules(fieldIds: string[]): EligibilityRule[] {
  const rules: EligibilityRule[] = [];
  const researchFieldIds = fieldIds.filter((id) => RESEARCH_FIELD_NAME_BY_ID[id]);

  for (const fieldId of researchFieldIds) {
    const fieldLabel = RESEARCH_FIELD_NAME_BY_ID[fieldId];

    // Foundation/Diploma: sourced from the "High School -> Pre-U/Diploma" stage. The SPM
    // compulsory Bahasa Melayu/Sejarah gate (unrelated to this workbook) stays the only hard
    // academic block here; the workbook's own subject-preservation guidance is advisory (its
    // "PATHWAY + FUTURE DEGREE GATE" status is forward-looking — it doesn't block Foundation/
    // Diploma entry itself, it flags what still has to be true by the time the Degree is
    // reached, which is exactly where the compound recheck below enforces it).
    for (const level of ['foundation', 'diploma'] as const) {
      const nodeId = `${level}-${fieldId}`;

      const secondaryProgrammeName = (ctx: EligibilityContext): string | null =>
        ctx.parentNodeId ? (PROGRAMME_NAME_BY_NODE_ID[ctx.parentNodeId] ?? null) : null;

      const secondaryRow = (ctx: EligibilityContext): MasterRuleRow | undefined => {
        const programmeName = secondaryProgrammeName(ctx);
        return programmeName ? masterRuleFor(fieldId, programmeName) : undefined;
      };

      /** Foundation shows the real sourced (field, SPM) row's full subject/credit bar. Diploma
       * shows a generic, indicative credit floor (not a sourced per-field figure — see
       * genericFloors.ts) PLUS the same real subject-preservation condition Foundation uses,
       * since a Diploma still needs the right high-school subjects kept even though its exact
       * credit bar isn't separately sourced. For fields with no real subject condition (Business,
       * Design, Hospitality, ...) this naturally contributes nothing, leaving Diploma at just the
       * generic floor + SPM certificate gate — matching the confirmed "3 credits + BM/Sejarah is
       * enough for basic fields" behaviour. Only computed once the SPM-certificate gate has
       * already cleared (evaluate/explain below only reach this for a 'spm' parent), so it's
       * always SPM-scale. */
      const diplomaSubjectCondition = (ctx: EligibilityContext) =>
        isSubjectFreeField(fieldId) ? null : parseSubjectRequirement(secondaryRow(ctx)?.prerequisiteSubjects ?? '');

      const computeFieldChecks = (ctx: EligibilityContext): EligibilityCheck[] => {
        if (level === 'diploma') {
          const floorChecks = markGenericFloor(secondaryFloorChecks(ctx.parentNodeId, ctx.parentLevelResults, DIPLOMA_GENERIC_FLOOR));
          const subjectCondition = diplomaSubjectCondition(ctx);
          if (!subjectCondition) return floorChecks;
          const subjectChecks = evaluateCondition(
            subjectCondition,
            evalCtxFor(ctx.parentLevelResults, undefined, marginQualificationFor(ctx, ctx.parentNodeId)),
          ).checks;
          return [...floorChecks, ...subjectChecks];
        }
        // Every Foundation needs the 5-credit floor (see genericFloors.ts's foundationCreditFloorFor), then the field's own subjects.
        const sourcedCredits = entryRules[fieldId]?.spm_floor.credits;
        const sourced = sourcedCredits === '5B';
        const floor = secondaryFloorChecks(ctx.parentNodeId, ctx.parentLevelResults, foundationCreditFloorFor(sourcedCredits));
        const floorChecks = sourced ? floor : markGenericFloor(floor);
        const condition = conditionForRow(secondaryRow(ctx));
        if (!condition) return floorChecks;
        return [
          ...floorChecks,
          ...evaluateCondition(
            condition,
            evalCtxFor(ctx.parentLevelResults, ctx.parentAggregateResult, marginQualificationFor(ctx, ctx.parentNodeId)),
          ).checks,
        ];
      };

      rules.push({
        id: `rule-${nodeId}`,
        nodeId,
        description: (ctx) => {
          const programmeName = secondaryProgrammeName(ctx);
          if (!programmeName) {
            return 'Indicative: SPM, IGCSE and IB MYP candidates must pass Bahasa Melayu and Sejarah (or the equivalent subjects) and meet the credit floor to progress here.';
          }
          const base =
            level === 'diploma'
              ? (() => {
                  const floorText = `Indicative MQA baseline (not field-specific): ${DIPLOMA_GENERIC_FLOOR.credits}, any subjects.`;
                  const subjects = secondaryRow(ctx)?.prerequisiteSubjects;
                  return diplomaSubjectCondition(ctx) && subjects
                    ? `${floorText} This field also typically expects: ${subjects.trim()}.`
                    : floorText;
                })()
              : `${describeRow(secondaryRow(ctx), programmeName, fieldLabel)} Foundation entry needs at least ${foundationCreditFloorFor(entryRules[fieldId]?.spm_floor.credits).credits} in SPM.${isSubjectFreeField(fieldId) ? ' No particular school subjects are required.' : ''}`;
          return isSecondaryId(ctx.parentNodeId)
            ? `${base} ${SECONDARY_LABEL[ctx.parentNodeId]} candidates additionally need ${certificateSubjectsText(ctx.parentNodeId)} to progress here.`
            : base;
        },
        evaluate: (ctx) => {
          const hasAnyResult = ctx.parentLevelResults.length > 0 || ctx.parentAggregateResult !== undefined;
          if (!hasAnyResult) return 'UNKNOWN';
          // The compulsory Bahasa Melayu + Sejarah gate applies to every secondary qualification (SPM, IGCSE,
          // IB MYP), each on its own subjects and grade scale (see secondaryGate.ts).
          if (isSecondaryId(ctx.parentNodeId)) {
            const gate = secondaryCertificateGate(ctx.parentNodeId, ctx.parentLevelResults);
            if (gate.unknown) return 'UNKNOWN';
            if (gate.blocked) return 'INELIGIBLE';
          }
          // Field-specific subject/credit checks apply to whichever secondary qualification
          // actually precedes this node — computeFieldChecks resolves the right programme row via
          // secondaryRow()/PROGRAMME_NAME_BY_NODE_ID.
          const fieldChecks = computeFieldChecks(ctx);
          if (fieldChecks.length === 0) return 'ELIGIBLE';
          return verdictToState(fieldChecks.every((c) => c.passed), fieldChecks);
        },
        // Always computes the full checklist, even before any result has been entered (or before
        // the SPM certificate gate resolves) — per explicit user request: the checklist must be
        // visible from the very first render, with each item starting "not yet entered" rather
        // than the section being hidden until the student has filled enough in. spmCertificateChecks
        // /checkSpmFloor/evaluateCondition all report `missing: true` (not failed) for anything not
        // yet entered, which EligibilityGapList renders as its own pending state.
        explain: (ctx) => {
          if (!isSecondaryId(ctx.parentNodeId)) return computeFieldChecks(ctx);
          const gate = secondaryCertificateGate(ctx.parentNodeId, ctx.parentLevelResults);
          const certCheck = secondaryCombinedCertificateCheck(ctx.parentNodeId, ctx.parentLevelResults);
          if (gate.blocked) return [certCheck];
          return [certCheck, ...computeFieldChecks(ctx)];
        },
      });
    }

    // Degree: sourced from the "Pre-U/Diploma -> Degree" stage — the real admission gate, now
    // resolved against whichever of the 14 qualifying programmes actually precedes this node.
    const degreeNodeId = `degree-${fieldId}`;
    const blockingConditions = ADMISSION_BLOCKING_CONDITIONS[fieldId];

    const degreeRow = (ctx: EligibilityContext): MasterRuleRow | undefined => {
      const programmeName = programmeNameForParent(ctx.parentNodeId);
      return programmeName ? masterRuleFor(fieldId, programmeName) : undefined;
    };

    /** The SPM/IGCSE/IB MYP checklist: the field's secondary-stage subject-preservation
     * requirement (secondary_pathway_gates.json), checked against whichever secondary
     * qualification is actually this tree's nearest ancestor — dynamic and always shown
     * alongside the Pre-U checklist above, regardless of whether the path goes straight from
     * that secondary qualification to a Pre-U route or bridges through Foundation/Diploma first
     * (confirmed with the user: both structures should show this section). IB MYP's column is
     * deliberately prose ("readiness only, not direct degree entry") for most fields, so
     * parseSubjectRequirement returns null there and no section renders — an honest reflection
     * of the workbook's own framing, not a gap. Returns null when the pathway has no secondary
     * ancestor at all (e.g. rooted directly at a Pre-U/Foundation node). */
    const computeSecondaryChecklist = (
      ctx: EligibilityContext,
    ): { label: string; passed: boolean; checks: EligibilityCheck[] } | null => {
      const ancestorId = ctx.nearestSecondaryAncestorId ?? null;
      if (!ancestorId) return null;
      const gateRow = secondaryPathwayGateFor(fieldId);
      if (!gateRow || isSubjectFreeField(fieldId)) return null;
      const columnText = ancestorId === 'ibmyp' ? gateRow.ibMyp : ancestorId === 'igcse' ? gateRow.igcse : gateRow.spm;
      const condition = parseSubjectRequirement(columnText);
      if (!condition) return null;
      const secondaryResults = resolveSecondaryResults(ctx.resultsByLevel, ancestorId);
      const { passed, checks } = evaluateCondition(
        condition,
        evalCtxFor(secondaryResults, undefined, marginQualificationFor(ctx, ancestorId)),
      );
      return { label: SECONDARY_DISPLAY_NAME[ancestorId] ?? ancestorId, passed, checks };
    };

    rules.push({
      id: `rule-${degreeNodeId}`,
      nodeId: degreeNodeId,
      description: (ctx) => {
        const programmeName = programmeNameForParent(ctx.parentNodeId);
        if (!programmeName) {
          return 'Indicative: entry requirements vary by qualifying programme — enter results on the previous step to see a sourced check.';
        }
        return describeRow(degreeRow(ctx), programmeName, fieldLabel);
      },
      evaluate: (ctx) => {
        const programmeName = programmeNameForParent(ctx.parentNodeId);
        const hasAnyResult = ctx.parentLevelResults.length > 0 || ctx.parentAggregateResult !== undefined;
        if (!programmeName) return hasAnyResult ? 'ELIGIBLE' : 'UNKNOWN';
        if (!hasAnyResult) return 'UNKNOWN';

        const preU = computePreUChecklist(fieldId, ctx);
        const secondary = computeSecondaryChecklist(ctx);
        const checks = [...(preU?.checks ?? []), ...(secondary?.checks ?? [])];
        const passed = (preU?.passed ?? true) && (secondary?.passed ?? true);
        const state = preU || secondary ? verdictToState(passed, checks) : 'ELIGIBLE';
        return state === 'ELIGIBLE' && blockingConditions ? 'CONDITIONALLY_ELIGIBLE' : state;
      },
      explain: (ctx) => {
        const secondary = computeSecondaryChecklist(ctx);
        const preU = computePreUChecklist(fieldId, ctx);
        return [
          ...(secondary?.checks.map((c) => ({ ...c, section: secondary.label })) ?? []),
          ...(preU?.checks.map((c) => ({ ...c, section: preU.label })) ?? []),
        ];
      },
    });
  }

  // Generic pre-U routes (STPM, A-Level, IBDP, ...) aren't field-scoped — the SPM compulsory
  // gate plus a generic, non-field-specific SPM credit floor apply to them, identical to
  // rules.dataDriven.ts's own generic-route rules (see genericFloors.ts).
  for (const nodeId of GENERIC_PREU_ROUTE_IDS) {
    const requireBmCredit = ROUTES_REQUIRING_BM_CREDIT.has(nodeId);
    rules.push({
      id: `rule-${nodeId}`,
      nodeId,
      description: (ctx) => {
        const qualification = isSecondaryId(ctx.parentNodeId) ? SECONDARY_LABEL[ctx.parentNodeId] : 'SPM';
        const subjects = isSecondaryId(ctx.parentNodeId) ? certificateSubjectsText(ctx.parentNodeId, requireBmCredit) : 'Bahasa Melayu and Sejarah';
        return requireBmCredit
          ? `Indicative: ${qualification} candidates need ${subjects}, plus a general ${qualification} floor of ${PREU_GENERIC_CREDIT_FLOOR}, to enter here. Other qualifications are treated as open entry in this prototype.`
          : `Indicative: ${qualification} candidates need ${subjects}, plus a general ${qualification} floor of ${PREU_GENERIC_CREDIT_FLOOR}, to progress here. Other qualifications are treated as open entry in this prototype.`;
      },
      evaluate: (ctx) => {
        const hasAnyResult = ctx.parentLevelResults.length > 0 || ctx.parentAggregateResult !== undefined;
        if (!hasAnyResult) return 'UNKNOWN';
        if (!isSecondaryId(ctx.parentNodeId)) return 'ELIGIBLE';
        const gate = secondaryCertificateGate(ctx.parentNodeId, ctx.parentLevelResults, { requireBmCredit });
        if (gate.unknown) return 'UNKNOWN';
        if (gate.blocked) return 'INELIGIBLE';
        const floorChecks = secondaryFloorChecks(ctx.parentNodeId, ctx.parentLevelResults, { credits: PREU_GENERIC_CREDIT_FLOOR });
        return verdictToState(floorChecks.every((c) => c.passed), floorChecks);
      },
      // Unlike evaluate() above, this never early-returns on gate.unknown — the BM/Sejarah tick/X
      // pair should be visible from the very first render of this card, not only after the
      // student has entered enough for the gate to resolve (per explicit user request: the
      // checklist must show from the start, not hide until some result exists). The certificate
      // checks report each subject as `missing: true` — not failed — when nothing's entered yet,
      // which EligibilityGapList renders as its own pending state rather than a false X.
      explain: (ctx) => {
        if (!isSecondaryId(ctx.parentNodeId)) return [];
        const certChecks = secondaryCertificateChecks(ctx.parentNodeId, ctx.parentLevelResults, requireBmCredit);
        // The floor shows from the first render; it only steps aside while a compulsory subject is failed.
        if (secondaryCertificateGate(ctx.parentNodeId, ctx.parentLevelResults, { requireBmCredit }).blocked) return certChecks;
        return [...certChecks, ...markGenericFloor(secondaryFloorChecks(ctx.parentNodeId, ctx.parentLevelResults, { credits: PREU_GENERIC_CREDIT_FLOOR }))];
      },
    });
  }

  // Foundation in Arts / Foundation in Science — broad, not-field-scoped Foundation options
  // (confirmed with the user) alongside the field-specific foundation-{field} rules above. Same
  // SPM compulsory-gate pattern as the generic Pre-U routes; only the floor check differs: Arts
  // is just the generic 5-credit floor, Science additionally needs Mathematics plus a spread
  // across the sciences (see genericFloors.ts).
  for (const nodeId of FOUNDATION_TRACK_ROUTE_IDS) {
    const trackFloorChecks = (results: EligibilityContext['parentLevelResults'], parentId: string | null | undefined): EligibilityCheck[] =>
      nodeId === 'foundation-science-track'
        ? checkFoundationScienceTrack(results, parentId)
        : secondaryFloorChecks(parentId, results, FOUNDATION_ARTS_FLOOR);

    rules.push({
      id: `rule-${nodeId}`,
      nodeId,
      description: (ctx) => {
        const qualification = isSecondaryId(ctx.parentNodeId) ? SECONDARY_LABEL[ctx.parentNodeId] : 'SPM';
        const subjects = isSecondaryId(ctx.parentNodeId) ? certificateSubjectsText(ctx.parentNodeId) : 'Bahasa Melayu and Sejarah';
        return nodeId === 'foundation-science-track'
          ? `Indicative: ${qualification} candidates need ${subjects}, plus a 5-credit ${qualification} floor including Mathematics and at least 2 of Biology/Physics/Chemistry, to enter here. Other qualifications are treated as open entry in this prototype.`
          : `Indicative: ${qualification} candidates need ${subjects}, plus a general 5-credit ${qualification} floor, to enter here. Other qualifications are treated as open entry in this prototype.`;
      },
      evaluate: (ctx) => {
        const hasAnyResult = ctx.parentLevelResults.length > 0 || ctx.parentAggregateResult !== undefined;
        if (!hasAnyResult) return 'UNKNOWN';
        if (!isSecondaryId(ctx.parentNodeId)) return 'ELIGIBLE';
        const gate = secondaryCertificateGate(ctx.parentNodeId, ctx.parentLevelResults);
        if (gate.unknown) return 'UNKNOWN';
        if (gate.blocked) return 'INELIGIBLE';
        const floorChecks = trackFloorChecks(ctx.parentLevelResults, ctx.parentNodeId);
        return verdictToState(floorChecks.every((c) => c.passed), floorChecks);
      },
      // Unlike evaluate() above, this never early-returns on gate.unknown — see the generic Pre-U routes' note.
      explain: (ctx) => {
        if (!isSecondaryId(ctx.parentNodeId)) return [];
        const certChecks = secondaryCertificateChecks(ctx.parentNodeId, ctx.parentLevelResults, false);
        if (secondaryCertificateGate(ctx.parentNodeId, ctx.parentLevelResults).blocked) return certChecks;
        return [...certChecks, ...markGenericFloor(trackFloorChecks(ctx.parentLevelResults, ctx.parentNodeId))];
      },
    });
  }

  return rules;
}
