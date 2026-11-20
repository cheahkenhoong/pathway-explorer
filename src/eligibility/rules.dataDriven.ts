import type { AcademicResult, EligibilityContext, EligibilityRule, EligibilityState } from '../types/eligibility';
import type { EligibilityVerdict, SpmFloor } from '../engines/types';
import type { PreuCheckInput } from '../engines/eligibility';
import { evaluateEligibility } from '../engines/eligibility';
import { entryRules } from '../graph/pathwayData';
import { GENERIC_PREU_ROUTE_IDS, FOUNDATION_TRACK_ROUTE_IDS } from '../graph/generateFieldGraph';
import { SECONDARY_LABEL, isSecondaryId, secondaryCertificateChecks, secondaryCertificateGate, secondaryCombinedCertificateCheck, secondaryFloorChecks } from './secondaryGate';
import { resolveSecondaryResults } from './secondaryPrerequisite';
import { ADMISSION_BLOCKING_CONDITIONS } from './admissionConditions';
import {
  DIPLOMA_GENERIC_FLOOR,
  PREU_GENERIC_CREDIT_FLOOR,
  ROUTES_REQUIRING_BM_CREDIT,
  FOUNDATION_ARTS_FLOOR,
  checkFoundationScienceTrack,
  foundationCreditFloorFor,
  isSubjectFreeField,
} from './genericFloors';

/** entry_rules.json only ever gates three pre-U qualification keys: a_level, stpm, foundation.
 * Diploma and every other generic pre-U route have no field-specific preu[] entry, so they're
 * open once held (see GENERIC_PREU_ROUTE_IDS in graph/generateFieldGraph.ts). Exported for the
 * secondary-prerequisite widget, which needs to know the same active qualification key. */
export function preuQualificationForParent(parentNodeId: string | null): string | null {
  if (!parentNodeId) return null;
  if (parentNodeId === 'stpm' || parentNodeId === 'a_level') return parentNodeId;
  if (parentNodeId.startsWith('foundation-')) return 'foundation';
  return null;
}

const GRADE_POINTS: Record<string, number> = {
  // 'A*' is Cambridge A-Level's real top grade (resultInputKind.ts's ALEVEL_SUBJECT_GRADES) —
  // ranked above 'A+' since it's the highest grade the scale actually has, not an SPM token.
  'A*': 4.3,
  'A+': 4.0,
  A: 4.0,
  'A-': 3.7,
  'B+': 3.3,
  B: 3.0,
  'B-': 2.7,
  'C+': 2.3,
  C: 2.0,
  'C-': 1.7,
  D: 1.0,
  E: 0.5,
  F: 0,
  G: 0,
  // A-Level's 'U' (Ungraded/fail) — below every other grade, including E.
  U: -1,
};

/** Approximates a CGPA from subject grades — used for STPM/Foundation until a direct CGPA
 * input exists. A real CGPA figure (if entered) should be preferred over this once available. */
export function deriveCgpaFromSubjects(results: AcademicResult[]): number | null {
  if (results.length === 0) return null;
  const points = results.map((r) => GRADE_POINTS[r.grade.toUpperCase()] ?? 0);
  return points.reduce((a, b) => a + b, 0) / points.length;
}

/** Approximates an A-Level-style 3-letter band from the best 3 subject grades. */
export function deriveBandFromSubjects(results: AcademicResult[]): string | null {
  if (results.length === 0) return null;
  const sorted = [...results].sort((a, b) => (GRADE_POINTS[b.grade.toUpperCase()] ?? 0) - (GRADE_POINTS[a.grade.toUpperCase()] ?? 0));
  const toLetter = (grade: string): string => {
    const p = GRADE_POINTS[grade.toUpperCase()] ?? 0;
    if (p >= 3.7) return 'A';
    if (p >= 2.7) return 'B';
    if (p >= 1.7) return 'C';
    if (p >= 1.0) return 'D';
    return 'E';
  };
  return sorted.slice(0, 3).map((r) => toLetter(r.grade)).join('');
}

function verdictToState(verdict: EligibilityVerdict): EligibilityState {
  if (verdict.checks.length === 0) return 'UNKNOWN';
  if (verdict.eligible) return 'ELIGIBLE';
  return verdict.checks.some((c) => c.passed) ? 'POTENTIAL' : 'INELIGIBLE';
}

/**
 * Generates eligibility rules for every field's foundation-{field}/diploma-{field}/degree-
 * {field} nodes from entry_rules.json, folding in the SPM compulsory Bahasa Melayu/Sejarah
 * gate (spec-external Malaysia policy, not modelled in entry_rules.json) at the SPM→Foundation/
 * Diploma transition specifically. Each node gets exactly ONE rule — evaluateNodeEligibility
 * only ever uses the first rule matching a nodeId, so the SPM gate and the data-driven floor
 * check must be combined here rather than registered as two separate rules.
 */
export function generateDataDrivenEligibilityRules(fieldIds: string[]): EligibilityRule[] {
  const rules: EligibilityRule[] = [];

  // All generic pre-U routes (STPM, A-Level, IBDP, AUSMAT, SACE, CIMP, MUFY, Matrikulasi) are
  // not field-scoped, so only the SPM compulsory gate applies to them here.
  for (const nodeId of GENERIC_PREU_ROUTE_IDS) {
    const requireBmCredit = ROUTES_REQUIRING_BM_CREDIT.has(nodeId);
    rules.push({
      id: `rule-${nodeId}`,
      nodeId,
      description: (ctx) => {
        const qualification = isSecondaryId(ctx.parentNodeId) ? SECONDARY_LABEL[ctx.parentNodeId] : 'SPM';
        return requireBmCredit
          ? `Indicative: ${qualification} candidates need a credit in Bahasa Melayu and a pass in Sejarah (or the equivalent subjects), plus a general ${qualification} floor of ${PREU_GENERIC_CREDIT_FLOOR}, to enter here. Other qualifications are treated as open entry in this prototype.`
          : `Indicative: ${qualification} candidates must pass Bahasa Melayu and Sejarah (or the equivalent subjects), plus meet a general ${qualification} floor of ${PREU_GENERIC_CREDIT_FLOOR}, to progress here. Other qualifications are treated as open entry in this prototype.`;
      },
      evaluate: (ctx) => {
        const hasAnyResult = ctx.parentLevelResults.length > 0 || ctx.parentAggregateResult !== undefined;
        if (!hasAnyResult) return 'UNKNOWN';
        if (!isSecondaryId(ctx.parentNodeId)) return 'ELIGIBLE';
        const gate = secondaryCertificateGate(ctx.parentNodeId, ctx.parentLevelResults, { requireBmCredit });
        if (gate.unknown) return 'UNKNOWN';
        if (gate.blocked) return 'INELIGIBLE';
        // Certificate gate cleared — layer the generic, not-field-specific credit floor on top,
        // using the same ELIGIBLE/POTENTIAL/INELIGIBLE grouping the field-specific Foundation/
        // Diploma rules below already use for their own floor checks.
        const floorChecks = secondaryFloorChecks(ctx.parentNodeId, ctx.parentLevelResults, { credits: PREU_GENERIC_CREDIT_FLOOR });
        return verdictToState({ eligible: floorChecks.every((c) => c.passed), checks: floorChecks });
      },
      // Never early-returns on gate.unknown, so the BM/Sejarah pair shows from the first render.
      explain: (ctx) => {
        if (!isSecondaryId(ctx.parentNodeId)) return [];
        const certChecks = secondaryCertificateChecks(ctx.parentNodeId, ctx.parentLevelResults, requireBmCredit);
        // The floor shows from the first render; it only steps aside while a compulsory subject is failed.
        if (secondaryCertificateGate(ctx.parentNodeId, ctx.parentLevelResults, { requireBmCredit }).blocked) return certChecks;
        return [...certChecks, ...secondaryFloorChecks(ctx.parentNodeId, ctx.parentLevelResults, { credits: PREU_GENERIC_CREDIT_FLOOR })];
      },
    });
  }

  // Foundation in Arts / Foundation in Science — broad, not-field-scoped Foundation options
  // (confirmed with the user) alongside the field-specific foundation-{field} rules below. Same
  // SPM compulsory-gate pattern as the generic Pre-U routes above; only the floor check differs:
  // Arts is just the generic 5-credit floor, Science additionally needs Mathematics plus a
  // spread across the sciences (see genericFloors.ts).
  for (const nodeId of FOUNDATION_TRACK_ROUTE_IDS) {
    const trackFloorChecks = (results: AcademicResult[], parentId: string | null | undefined) =>
      nodeId === 'foundation-science-track' ? checkFoundationScienceTrack(results, parentId) : secondaryFloorChecks(parentId, results, FOUNDATION_ARTS_FLOOR);

    rules.push({
      id: `rule-${nodeId}`,
      nodeId,
      description: (ctx) => {
        const qualification = isSecondaryId(ctx.parentNodeId) ? SECONDARY_LABEL[ctx.parentNodeId] : 'SPM';
        return nodeId === 'foundation-science-track'
          ? `Indicative: ${qualification} candidates must pass Bahasa Melayu and Sejarah (or the equivalent subjects), plus meet a 5-credit ${qualification} floor including Mathematics and at least 2 of Biology/Physics/Chemistry, to enter here. Other qualifications are treated as open entry in this prototype.`
          : `Indicative: ${qualification} candidates must pass Bahasa Melayu and Sejarah (or the equivalent subjects), plus meet a general 5-credit ${qualification} floor, to enter here. Other qualifications are treated as open entry in this prototype.`;
      },
      evaluate: (ctx) => {
        const hasAnyResult = ctx.parentLevelResults.length > 0 || ctx.parentAggregateResult !== undefined;
        if (!hasAnyResult) return 'UNKNOWN';
        if (!isSecondaryId(ctx.parentNodeId)) return 'ELIGIBLE';
        const gate = secondaryCertificateGate(ctx.parentNodeId, ctx.parentLevelResults);
        if (gate.unknown) return 'UNKNOWN';
        if (gate.blocked) return 'INELIGIBLE';
        const floorChecks = trackFloorChecks(ctx.parentLevelResults, ctx.parentNodeId);
        return verdictToState({ eligible: floorChecks.every((c) => c.passed), checks: floorChecks });
      },
      // Never early-returns on gate.unknown, so the BM/Sejarah pair shows from the first render.
      explain: (ctx) => {
        if (!isSecondaryId(ctx.parentNodeId)) return [];
        const certChecks = secondaryCertificateChecks(ctx.parentNodeId, ctx.parentLevelResults, false);
        if (secondaryCertificateGate(ctx.parentNodeId, ctx.parentLevelResults).blocked) return certChecks;
        return [...certChecks, ...trackFloorChecks(ctx.parentLevelResults, ctx.parentNodeId)];
      },
    });
  }

  for (const fieldId of fieldIds) {
    const entryRule = entryRules[fieldId];
    if (!entryRule) continue;

    for (const level of ['foundation', 'diploma'] as const) {
      const nodeId = `${level}-${fieldId}`;
      // Diploma uses one generic, indicative MQA-style credit COUNT (3 credits) across every
      // field, rather than reusing Foundation's field-specific sourced count — entry_rules.json
      // only encodes one spm_floor per field, and its credits figure describes Foundation's
      // (higher) bar. The field's own required SUBJECTS still carry over, though: a Diploma in a
      // technical field (Engineering, Health Sciences, ...) genuinely needs the right high-school
      // subjects kept even if its exact credit count isn't separately sourced, while a field with
      // no named subjects (Business, Design, ...) naturally stays at just the generic floor.
      // Confirmed with the user as an acceptable placeholder.
      // Arts-driven fields need no particular subjects at either level, and every Foundation needs the 5-credit floor
      // (see genericFloors.ts).
      const subjectFree = isSubjectFreeField(fieldId);
      const subjectsOf = (): Pick<SpmFloor, 'subjects' | 'english'> =>
        subjectFree ? {} : { subjects: entryRule.spm_floor.subjects, english: entryRule.spm_floor.english };
      const floor: SpmFloor =
        level === 'diploma'
          ? { ...DIPLOMA_GENERIC_FLOOR, ...subjectsOf() }
          : { ...foundationCreditFloorFor(entryRule.spm_floor.credits), ...subjectsOf() };

      /** Shared by evaluate/explain so both read off the exact same computation — always runs
       * (checkSpmFloor/checkMypFloor report each subject as `missing: true`, not failed, when
       * nothing's entered yet, so there's no "nothing to check" case worth special-casing). IB
       * MYP uses its own per-subject 1-7 scale (checkMypFloor via secondaryScale:'myp') rather
       * than SPM/IGCSE's letter grades — see engines/eligibility.ts. */
      const computeVerdict = (ctx: EligibilityContext): EligibilityVerdict => {
        const secondaryScale = ctx.parentNodeId === 'ibmyp' ? 'myp' : 'letter';
        return evaluateEligibility(
          { spmResults: ctx.parentLevelResults, secondaryScale, spmFloorOverride: floor },
          entryRule,
          'secondary',
        );
      };

      rules.push({
        id: `rule-${nodeId}`,
        nodeId,
        description:
          level === 'diploma'
            ? `Indicative MQA baseline (not field-specific credit count): ${floor.credits}${floor.subjects ? ` incl. ${floor.subjects.join(', ')}` : ', any subjects'}${floor.english ? ' + English credit' : ''}. SPM candidates additionally need Bahasa Melayu + Sejarah to progress here. IB MYP candidates are checked at MYP grade 4+ (this dataset's documented per-subject floor), since the letter-grade bar above has no MYP-scale equivalent.`
            : `Indicative: SPM/IGCSE floor ${floor.credits}${floor.subjects ? ` incl. ${floor.subjects.join(', ')}` : ''}${floor.english ? ' + English credit' : ''}. SPM candidates additionally need Bahasa Melayu + Sejarah to progress here. IB MYP candidates are checked against the same subjects at MYP grade 4+ (this dataset's documented per-subject floor), since the letter-grade bar above has no MYP-scale equivalent.`,
        evaluate: (ctx) => {
          if (ctx.parentLevelResults.length === 0) return 'UNKNOWN';
          if (isSecondaryId(ctx.parentNodeId)) {
            const gate = secondaryCertificateGate(ctx.parentNodeId, ctx.parentLevelResults);
            if (gate.unknown) return 'UNKNOWN';
            if (gate.blocked) return 'INELIGIBLE';
          }
          return verdictToState(computeVerdict(ctx));
        },
        // Always computes the full checklist, even before any result has been entered (or before
        // the SPM certificate gate resolves) — per explicit user request: the checklist must be
        // visible from the very first render, with each item starting "not yet entered" rather
        // than the section being hidden until the student has filled enough in.
        explain: (ctx) => {
          if (!isSecondaryId(ctx.parentNodeId)) return computeVerdict(ctx).checks;
          const gate = secondaryCertificateGate(ctx.parentNodeId, ctx.parentLevelResults);
          const certCheck = secondaryCombinedCertificateCheck(ctx.parentNodeId, ctx.parentLevelResults);
          if (gate.blocked) return [certCheck];
          return [certCheck, ...computeVerdict(ctx).checks];
        },
      });
    }

    const degreeNodeId = `degree-${fieldId}`;
    const blockingConditions = ADMISSION_BLOCKING_CONDITIONS[fieldId];

    /** Shared by evaluate/explain. Returns null only when there's no field-specific preu gate
     * matched at all (no qualifying parent) — checkPreu/checkSpmFloor already report each item as
     * `missing: true` rather than omitting it when nothing's entered yet, so explain() can always
     * show the full checklist from the first render once a qualification IS resolvable. */
    const computeDegreeVerdict = (ctx: EligibilityContext): EligibilityVerdict | null => {
      const qualification = preuQualificationForParent(ctx.parentNodeId);
      if (!qualification) return null;

      // A directly-entered CGPA is preferred over deriving one from subject letter grades.
      const cgpaResult =
        ctx.parentAggregateResult?.kind === 'cgpa'
          ? ctx.parentAggregateResult.value
          : ((qualification === 'stpm' || qualification === 'foundation'
              ? deriveCgpaFromSubjects(ctx.parentLevelResults)
              : null) ?? undefined);

      const input: PreuCheckInput = {
        qualification,
        subjectResults: ctx.parentLevelResults,
        bandResult: qualification === 'a_level' ? (deriveBandFromSubjects(ctx.parentLevelResults) ?? undefined) : undefined,
        cgpaResult,
      };
      const secondaryAncestorId = ctx.nearestSecondaryAncestorId ?? null;
      const spmResults = resolveSecondaryResults(ctx.resultsByLevel, secondaryAncestorId);
      // The Foundation-caveat compound recheck (e.g. Medicine's "SPM 5B still required") re-tests
      // the secondary-floor bar against whichever qualification actually precedes this student in
      // the tree — IB MYP on its own per-subject 1-7 scale (checkMypFloor), everyone else on the
      // shared letter-grade scale (checkSpmFloor).
      const secondaryScale = secondaryAncestorId === 'ibmyp' ? 'myp' : 'letter';
      return evaluateEligibility({ preu: input, spmResults, secondaryScale }, entryRule, 'preu');
    };

    rules.push({
      id: `rule-${degreeNodeId}`,
      nodeId: degreeNodeId,
      description: `Indicative: pre-university entry requirements for ${entryRule.regulator} vary by qualification (A-Level grade band, STPM/Foundation CGPA, or required subjects).`,
      evaluate: (ctx) => {
        const qualification = preuQualificationForParent(ctx.parentNodeId);
        const hasAnyResult = ctx.parentLevelResults.length > 0 || ctx.parentAggregateResult !== undefined;
        if (!qualification) {
          // Diploma (credit transfer) or an unmodelled route — no field-specific preu gate.
          return hasAnyResult ? 'ELIGIBLE' : 'UNKNOWN';
        }
        if (!hasAnyResult) return 'UNKNOWN';

        const verdict = computeDegreeVerdict(ctx);
        const state = verdict ? verdictToState(verdict) : 'UNKNOWN';
        // All academic checks pass, but this field still has non-academic admission gates
        // (interview, portfolio, entrance test, ...) this app can't evaluate.
        return state === 'ELIGIBLE' && blockingConditions ? 'CONDITIONALLY_ELIGIBLE' : state;
      },
      explain: (ctx) => computeDegreeVerdict(ctx)?.checks ?? [],
    });
  }

  return rules;
}
