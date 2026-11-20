import type { AcademicResult, AggregateResult, LeveledAggregateResults, LeveledResults } from '../types/eligibility';
import type { Scholarships, Tier, University } from '../engines/types';
import type { Pathway } from '../types/pathway';
import type { GraphIndex } from './traversal';
import { nearestRealAncestor } from './summary';
import {
  diplomaToDegreeWaiver,
  medicineDentistryExclusionReason,
  meritTier,
  parseWaiverPercent,
  waiverFor,
  waiverRangeAcrossProfiles,
} from '../engines/scholarships';
import type { PercentRange } from '../engines/scholarships';
import { formatPercentRange } from '../utils/format';
import { scholarships, universities } from './pathwayData';
import { confirmedResultsFor } from './confirmedResults';
import { deriveBandFromSubjects } from '../eligibility/rules.dataDriven';

export interface MeritTierInfo {
  tier: Tier | null;
  waiver: string;
  /** Numeric version of `waiver`, for computing a Gross/Waiver/Net fee breakdown — null when
   * excluded or no waiver applies. Before an institution is selected this is the full range
   * across university profiles (see waiverRangeAcrossProfiles); once one is picked, any range a
   * single tier itself spans (e.g. Tier 1's "75–100%") collapses to its guaranteed-minimum bound
   * — a fixed figure the student can actually rely on, not an optimistic best case. */
  waiverPercent: PercentRange | null;
  excluded: boolean;
  reason?: string;
  qualificationLabel: string;
  /** Set only for a Diploma→Degree credit-transfer step, instead of a merit tier. */
  diplomaProgressionNote?: string | null;
  /** True when this node WOULD compute a real merit tier once the preceding qualification's
   * results are entered, but none have been yet — distinct from a genuine `null` return (this
   * node/parent combination never has a merit scheme at all). Lets DetailPanel keep showing the
   * Gross Fee and a prompt to go fill in the preceding card, instead of hiding the whole section
   * (confirmed with the user — previously results-not-yet-entered looked identical to
   * not-applicable-at-all, which hid the scholarship's existence entirely). */
  resultsPending?: boolean;
  /** Set alongside resultsPending: the tree-node id of the preceding card the student needs to go
   * fill in (nearestRealAncestor's own `.id`, not the graph node id) — lets the "Enter your X
   * results" prompt in DetailPanel become a real link that jumps straight there, instead of just
   * naming the qualification and leaving the student to find the card themselves. */
  resultsPendingAncestorTreeNodeId?: string | null;
}

/** Shared "no results yet, but this WOULD be a real merit tier" placeholder — see
 * MeritTierInfo.resultsPending's own doc comment. */
function pendingMeritTierInfo(ladderName: string, ancestorTreeNodeId: string): MeritTierInfo {
  return {
    tier: null,
    waiver: '—',
    waiverPercent: null,
    excluded: false,
    qualificationLabel: ladderName,
    resultsPending: true,
    resultsPendingAncestorTreeNodeId: ancestorTreeNodeId,
  };
}

/** Foundation in Arts/Science (generateFieldGraph.ts's FOUNDATION_TRACK_ROUTES) carry no `field`
 * of their own — deliberately, since neither is tied to one field — so they'd otherwise never
 * satisfy the Foundation branch's `graphNode.field &&` guard below and would show no merit tier
 * at all. Per explicit user direction, Arts follows Business's waiver profile and Science follows
 * Health Sciences's — MY-only (mirrors PREU_LADDER_NAME/SECONDARY_LADDER_NAME's MY-only scope);
 * UK/AU's 'uk-'/'au-' prefixed equivalents never reach this branch in the first place (their
 * `graphNode.id` doesn't start with 'foundation-'), since UK/AU tuition scholarships are computed
 * entirely separately in DetailPanel.tsx's ukAuFeeBreakdown, not through this MY-only engine. */
const FOUNDATION_TRACK_FIELD_ALIAS: Record<string, string> = {
  'foundation-arts-track': 'business',
  'foundation-science-track': 'health',
};

export const SECONDARY_LADDER_NAME: Record<string, string> = {
  spm: 'SPM',
  igcse: 'IGCSE',
  ibmyp: 'IB MYP',
};

/** The Pre-U routes a private-university merit-tuition-waiver scheme applies to. STPM,
 * Matrikulasi, and UEC are included per explicit user direction — Degree scholarships also
 * recognise these three qualifications, so they get the same scheme as A-Level/Foundation/etc.
 * (an earlier version of this map deliberately excluded them as publicly-administered routes;
 * that exclusion has been reversed). Real sourced ladder tables for all three already exist in
 * scholarships.json's preu_quals — this map just un-gates the lookup, it introduces no new data. */
const PREU_LADDER_NAME: Record<string, string> = {
  a_level: 'A-Level',
  ibdp: 'IBDP',
  ausmat: 'AUSMAT / SACE (ATAR)',
  sace: 'AUSMAT / SACE (ATAR)',
  cimp: 'CIMP',
  mufy: 'MUFY',
  stpm: 'STPM',
  matrikulasi: 'Matrikulasi (MOE)',
  uec: 'UEC (Senior)',
};

/** STPM/Matrikulasi (Ministry of Education) and UEC (Chinese independent schools) — government/
 * community-administered routes with no private-institution merit-tuition scheme of their own
 * (unlike A-Level/AUSMAT/etc, which run at private colleges with PREMIUM/VALUE profiles). Used to
 * suppress the "secondary result feeds a waiver onto this route's own card" branch below, while
 * leaving these three fully able to feed a tier into whatever private Degree follows them (see
 * PREU_LADDER_NAME's own doc comment and the Pre-U-→-Degree branch further down). */
const GOVERNMENT_PREU_ROUTE_IDS = new Set(['stpm', 'matrikulasi', 'uec']);

/** SPM's ladder documents A+/A/A- as interchangeable ("A+/A/A- counted as A"), so this reports
 * the count of any A-or-better subject at the top token to avoid under-representing a strong
 * student's tier. SPM-only — IGCSE's real top grade is A*, not A+ (see
 * deriveCambridgeCountGrade), and IB MYP isn't graded in subjects at all. */
function deriveCountGrade(results: AcademicResult[]): string {
  const count = results.filter((r) => ['A+', 'A', 'A-'].includes(r.grade.toUpperCase())).length;
  return `${count}A+`;
}

/** IGCSE's ladder documents A* / A as interchangeable (e.g. "9A* / A" tier thresholds
 * in scholarships.json) — Cambridge's real top grade is A*, which deriveCountGrade never matches. */
function deriveCambridgeCountGrade(results: AcademicResult[]): string {
  const count = results.filter((r) => ['A*', 'A'].includes(r.grade.toUpperCase())).length;
  return `${count}A*`;
}

/** UEC's ladder counts A1 (its top per-subject grade) the same way SPM counts A+/A/A- and IGCSE
 * counts A star / A. UEC is graded per-subject on its own A1-F9 scale (see UEC_SUBJECT_GRADES),
 * not as a CGPA — reading those letters as a CGPA scale would be wrong, so UEC needs its own deriver. */
function deriveUecCountGrade(results: AcademicResult[]): string {
  const count = results.filter((r) => r.grade.toUpperCase() === 'A1').length;
  return `${count}A1`;
}

/** Shared by both directions a secondary result can feed a merit tier (into Foundation/Diploma,
 * or into a generic Pre-U route like A-Level/AUSMAT/IBDP) — the derivation only depends on which
 * secondary qualification the result is FROM, not on the destination. IB MYP is graded as an
 * aggregate /56 total (parentAggregate), not per-subject letter grades — the count-grade
 * derivers only make sense for SPM/IGCSE. */
export function secondaryResultRawFor(
  parentGraphNodeId: string,
  parentResults: AcademicResult[],
  parentAggregate: AggregateResult | undefined,
): string {
  if (parentGraphNodeId === 'ibmyp') return parentAggregate?.value.toString() ?? '';
  if (parentGraphNodeId === 'igcse') return deriveCambridgeCountGrade(parentResults);
  return deriveCountGrade(parentResults);
}

/** Shared by all three merit-tier branches below — builds the tier's waiver info, with or
 * without a selected institution. Before one is picked, `waiver`/`waiverPercent` describe the
 * full range across university profiles (the real waiver genuinely varies by which one the
 * student ends up at). Once one is picked, any range the tier itself spans (e.g. Tier 1's real
 * "75–100%") collapses to its guaranteed-minimum bound, so the fee breakdown shown downstream is
 * a single fixed figure rather than an optimistic best case — a deliberate choice, not something
 * the source data itself specifies either way. */
function meritTierResult(
  tier: Tier,
  ladderName: string,
  selectedUni: University | undefined,
  fieldId: string | undefined,
  schol: Scholarships,
  applyMedDentExclusion = true,
): MeritTierInfo {
  if (!selectedUni) {
    const range = waiverRangeAcrossProfiles(tier, fieldId, schol, applyMedDentExclusion);
    return {
      tier,
      waiver: range ? formatPercentRange(range) : '—',
      waiverPercent: range,
      excluded: !range,
      // Before an institution is picked, waiverRangeAcrossProfiles already returns null for
      // Medicine/Dentistry (when applyMedDentExclusion is true), so `excluded` is true here with
      // no reason otherwise attached — this surfaces the SAME exclusion waiverFor explains once a
      // university IS picked, so the section never renders blank in between (previously it did:
      // just a bare tier line with no explanation, which read as broken rather than as a real,
      // sourced exclusion). Gated on applyMedDentExclusion too — when it's false (Foundation-level
      // Medicine/Dentistry), any !range here has nothing to do with the field, so no reason should
      // be attached (there's nothing to explain: the field is not being excluded).
      reason: !range && applyMedDentExclusion ? medicineDentistryExclusionReason(fieldId) : undefined,
      qualificationLabel: ladderName,
    };
  }
  const result = waiverFor(selectedUni, tier, fieldId, schol, applyMedDentExclusion);
  const range = result.excluded ? null : parseWaiverPercent(result.waiver);
  const fixedPercent = range ? { min: range.min, max: range.min } : null;
  return {
    tier,
    waiver: fixedPercent ? formatPercentRange(fixedPercent) : result.waiver,
    waiverPercent: fixedPercent,
    excluded: result.excluded,
    reason: result.reason,
    qualificationLabel: ladderName,
  };
}

/**
 * The real merit-tier scholarship engine (SPEC §5) for one tree-node instance — distinct from
 * (and additive to) the hand-authored ScholarshipOpportunity list in data/scholarships.ts.
 * Returns null when this node isn't a Foundation/Diploma/Degree/merit-eligible-Pre-U step at all.
 * When it IS one of those but the preceding level has no results entered yet, returns a
 * `resultsPending` placeholder instead of null (see MeritTierInfo's doc comment) so the UI can
 * still show the Gross Fee and prompt the student to go fill in that card, rather than hiding the
 * section entirely. A plain function (not a hook) so it can also be called in a loop over a whole
 * pathway chain — see chainScholarshipValueMYR in
 * graph/scholarships.ts — not just for whichever single node is currently selected. Wrapped by
 * hooks/useMeritTier.ts's useMeritTier for the single-node, reactive case.
 */
export function computeMeritTierForNode(
  pathway: Pathway,
  index: GraphIndex,
  pathwayTreeNodeId: string,
  allResultsByLevel: LeveledResults,
  allAggregateResultsByLevel: LeveledAggregateResults,
): MeritTierInfo | null {
  // Saved results count only once the student has confirmed them on this card (see confirmedResults.ts).
  const { resultsByLevel, aggregateResultsByLevel } = confirmedResultsFor(pathway, pathwayTreeNodeId, allResultsByLevel, allAggregateResultsByLevel);
  const treeNode = pathway.nodes[pathwayTreeNodeId];
  if (!treeNode) return null;
  const graphNode = index.graph.nodes[treeNode.graphNodeId];
  if (!graphNode) return null;
  const parent = nearestRealAncestor(pathway, pathwayTreeNodeId);
  if (!parent) return null;
  const parentResults: AcademicResult[] = resultsByLevel[parent.graphNodeId] ?? [];
  const parentAggregate = aggregateResultsByLevel[parent.graphNodeId];
  // Distinct from the per-branch "raw result string didn't parse" checks below — this only says
  // whether ANYTHING has been entered at all, so each branch can tell "genuinely not applicable"
  // (real null) apart from "applicable, just not filled in yet" (resultsPending placeholder).
  const hasAnyParentResult = parentResults.length > 0 || parentAggregate !== undefined;

  const selectedUni = treeNode.selectedInstitutionId
    ? universities.find((u) => `inst-${u.id}` === treeNode.selectedInstitutionId)
    : undefined;

  const effectiveField = graphNode.field ?? FOUNDATION_TRACK_FIELD_ALIAS[graphNode.id];
  if (effectiveField && (graphNode.id.startsWith('foundation-') || graphNode.id.startsWith('diploma-'))) {
    const ladderName = SECONDARY_LADDER_NAME[parent.graphNodeId];
    if (!ladderName) return null;
    if (!hasAnyParentResult) return pendingMeritTierInfo(ladderName, parent.id);
    const secondaryResultRaw = secondaryResultRawFor(parent.graphNodeId, parentResults, parentAggregate);
    if (!secondaryResultRaw) return pendingMeritTierInfo(ladderName, parent.id);
    const tier = meritTier(ladderName, secondaryResultRaw, scholarships, 'foundation');
    // Foundation-level Medicine/Dentistry bypasses the usual exclusion, per explicit user
    // request that every Foundation track — no exceptions — show a real Gross/Merit
    // Scholarship/Net Fee breakdown. Diploma keeps the real sourced exclusion (not asked to
    // change), as does every later stage (the generic Pre-U branch, Pre-U-→-Degree, Master's).
    const applyMedDentExclusion = !graphNode.id.startsWith('foundation-');
    return meritTierResult(tier, ladderName, selectedUni, effectiveField, scholarships, applyMedDentExclusion);
  }

  // A generic (non-field-scoped) Pre-U route that carries a merit-waiver scheme — A-Level,
  // AUSMAT, SACE, CIMP, MUFY, IBDP — fed directly by a secondary result. STPM/Matrikulasi/UEC are
  // deliberately excluded HERE even though they're in PREU_LADDER_NAME: that map also drives the
  // Pre-U-route-→-Degree branch below (where the discount is a receiving PRIVATE university's
  // real tuition waiver, which STPM/Matrikulasi/UEC legitimately unlock). This branch is different
  // — it would show a "waiver" on the government route's OWN card, discounting its own tiny
  // exam/registration fee as if it were private-university tuition, which is real for A-Level/
  // AUSMAT/etc (private colleges with PREMIUM/VALUE profiles) but not for STPM/Matrikulasi
  // (government/matriculation colleges) or UEC (independent Chinese schools) — none of which
  // carry a private-university merit-tuition scheme on themselves (confirmed with the user).
  if (
    PREU_LADDER_NAME[graphNode.id] &&
    SECONDARY_LADDER_NAME[parent.graphNodeId] &&
    !GOVERNMENT_PREU_ROUTE_IDS.has(graphNode.id)
  ) {
    const ladderName = SECONDARY_LADDER_NAME[parent.graphNodeId];
    if (!hasAnyParentResult) return pendingMeritTierInfo(ladderName, parent.id);
    const secondaryResultRaw = secondaryResultRawFor(parent.graphNodeId, parentResults, parentAggregate);
    if (!secondaryResultRaw) return pendingMeritTierInfo(ladderName, parent.id);
    const tier = meritTier(ladderName, secondaryResultRaw, scholarships, 'foundation');
    return meritTierResult(tier, ladderName, selectedUni, graphNode.field, scholarships);
  }

  if (graphNode.field && graphNode.id.startsWith('degree-')) {
    if (parent.graphNodeId.startsWith('diploma-')) {
      if (!hasAnyParentResult) return pendingMeritTierInfo('Diploma', parent.id);
      // The scholarship rests on the CGPA the student typed in; one is never guessed from subject grades.
      const cgpa = parentAggregate?.kind === 'cgpa' ? parentAggregate.value : null;
      if (cgpa === null) return pendingMeritTierInfo('Diploma', parent.id);
      const note = cgpa !== null && cgpa !== undefined ? diplomaToDegreeWaiver(cgpa, scholarships) : null;
      return {
        tier: null,
        waiver: note ?? '—',
        // The Diploma→Degree note isn't profile-specific in the source data (unlike the tier
        // tables above) — it's the same figure regardless of which institution is selected, so
        // there's no "collapse to guaranteed-minimum" step here; the range it states (if any)
        // is shown as-is.
        waiverPercent: note ? parseWaiverPercent(note) : null,
        excluded: !note,
        qualificationLabel: 'Diploma (credit transfer)',
        diplomaProgressionNote: note,
      };
    }

    const ladderName = parent.graphNodeId.startsWith('foundation-') ? 'Foundation' : PREU_LADDER_NAME[parent.graphNodeId];
    if (!ladderName) return null;
    if (!hasAnyParentResult) return pendingMeritTierInfo(ladderName, parent.id);
    // A-Level's band is derived from subject grades (it has no direct-entry aggregate field);
    // UEC is also per-subject but on its own A1-F9 scale, not a CGPA; every other pre-U ladder
    // here is a single aggregate number (CGPA, points, ...) that the student must enter. It is
    // never approximated from subject grades, so with no overall result typed in the scholarship
    // stays "pending" rather than appearing already earned.
    const resultRaw =
      ladderName === 'A-Level'
        ? (deriveBandFromSubjects(parentResults) ?? '')
        : ladderName === 'UEC (Senior)'
          ? deriveUecCountGrade(parentResults)
          : (parentAggregate?.value.toString() ?? '');
    if (!resultRaw) return pendingMeritTierInfo(ladderName, parent.id);
    const tier = meritTier(ladderName, resultRaw, scholarships, 'degree');
    return meritTierResult(tier, ladderName, selectedUni, graphNode.field, scholarships);
  }

  // Master's entering from a Degree — MY-only (no equivalent UK/AU node id shape), an invented
  // ladder per explicit user request ("make up your own scholarship structure for Master['s]
  // entering from a Degree qualification"). Reuses the same generic waiver_by_tier percentages as
  // every other ladder; only the CGPA thresholds themselves (scholarships.json's
  // preu_quals.Degree) are new/self-authored, since no sourced postgraduate merit-scholarship
  // data exists anywhere in this app's source material.
  if (graphNode.field && graphNode.id.startsWith('master-') && parent.graphNodeId.startsWith('degree-')) {
    if (!hasAnyParentResult) return pendingMeritTierInfo('Degree', parent.id);
    const cgpa = parentAggregate?.kind === 'cgpa' ? parentAggregate.value : null;
    if (cgpa === null) return pendingMeritTierInfo('Degree', parent.id);
    const tier = meritTier('Degree', cgpa.toFixed(2), scholarships, 'degree');
    return meritTierResult(tier, 'Degree', selectedUni, graphNode.field, scholarships);
  }

  return null;
}

/** Whether entering results at this level can ever unlock a Merit Scholarship waiver on
 * whatever the student adds next — true for SPM/IGCSE/IB MYP (feeds Foundation/Diploma/every
 * merit-eligible Pre-U route, including STPM/Matrikulasi/UEC), Foundation and any field-scoped
 * Diploma (feeds Degree), every merit-eligible Pre-U route itself (feeds Degree), and now a MY
 * Degree (feeds Master's — see the master- branch in computeMeritTierForNode). UK/AU degree
 * nodes are excluded naturally — 'uk-degree-x'/'au-degree-x' don't match the 'degree-' prefix.
 * Used by ResultsEditor.tsx to decide whether to show the "this unlocks a scholarship" note. */
export function levelFeedsAMeritScholarship(graphNodeId: string): boolean {
  if (graphNodeId in SECONDARY_LADDER_NAME) return true;
  if (graphNodeId in PREU_LADDER_NAME) return true;
  return graphNodeId.startsWith('foundation-') || graphNodeId.startsWith('diploma-') || graphNodeId.startsWith('degree-');
}
