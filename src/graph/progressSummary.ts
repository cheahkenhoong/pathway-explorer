// =============================================================================
// "YOUR PROGRESS" — aggregate counts for the Build/Qualify/Verify/Apply steps
// of the top-bar progress checklist (see ui/panels/YourProgress.tsx). Save and
// Analyze don't need anything here — Save reads straight off
// useSavedPathways().snapshots.length, and Analyze off the ephemeral
// useAnalysisReportCount() counter.
// =============================================================================
import type { GraphIndex } from './traversal';
import type { LeveledAggregateResults, LeveledResults } from '../types/eligibility';
import type { Pathway } from '../types/pathway';
import { computeEligibilityForNode } from '../hooks/useEligibility';
import { chainScholarshipValueMYR } from './scholarships';

function leafNodes(pathway: Pathway) {
  return Object.values(pathway.nodes).filter((n) => n.childrenIds.length === 0);
}

/** Build step — one "pathway" per distinct branch currently in the canvas, i.e. one per leaf
 * card. Recomputed live off `pathway.nodes` on every render, so it naturally goes back to 0 the
 * moment every branch is removed — no separate tracking needed. Excludes the bare root: choosing
 * a starting point alone (root with no children yet) isn't a "built" pathway on its own — per
 * explicit user request, at least one more step must be added beyond the starting point before it
 * counts. Once a child exists, the root is no longer a leaf anyway, so this only ever matters for
 * that single-node case. */
export function computeBuildCount(pathway: Pathway): number {
  return leafNodes(pathway).filter((n) => n.id !== pathway.rootId).length;
}

export interface QualifySummary {
  /** Count of every programme card (not just leaves) whose entry-requirement results have been
   * filled in enough to produce a real verdict — i.e. `eligibility` resolves to something other
   * than null/'UNKNOWN', the same signal each card's own "1. Check Entry Requirements" badge is
   * built from (see useEligibility.ts's computeEligibilityForNode). */
  courseCount: number;
  /** Combined Merit + Other Scholarship value, summed once per QUALIFIED LEAF's own whole chain
   * (chainScholarshipValueMYR) rather than once per qualified card — summing per-card instead
   * would double-count a shared ancestor's scholarship across every branch under it. A deliberate
   * simplification for this prototype figure, not a precise non-overlapping total. */
  scholarshipMYR: { min: number; max: number };
}

export function computeQualifySummary(
  pathway: Pathway,
  index: GraphIndex,
  resultsByLevel: LeveledResults,
  aggregateResultsByLevel: LeveledAggregateResults,
): QualifySummary {
  let courseCount = 0;
  for (const node of Object.values(pathway.nodes)) {
    const eligibility = computeEligibilityForNode(pathway, node.id, resultsByLevel, aggregateResultsByLevel, index);
    if (eligibility !== null && eligibility !== 'UNKNOWN') courseCount += 1;
  }

  let scholarshipMin = 0;
  let scholarshipMax = 0;
  for (const leaf of leafNodes(pathway)) {
    const eligibility = computeEligibilityForNode(pathway, leaf.id, resultsByLevel, aggregateResultsByLevel, index);
    if (eligibility === null || eligibility === 'UNKNOWN') continue;
    const value = chainScholarshipValueMYR(pathway, index, leaf.id, resultsByLevel, aggregateResultsByLevel);
    scholarshipMin += value.min;
    scholarshipMax += value.max;
  }

  return { courseCount, scholarshipMYR: { min: scholarshipMin, max: scholarshipMax } };
}

/** Verify step — every leaf card's own "Check Your Path" checkbox writes `verified` directly
 * (GraphCanvas.tsx), so this is a plain tree-wide count; removing a verified card's node removes
 * it from `pathway.nodes` entirely, which already takes it out of this count with no extra
 * bookkeeping. */
export function computeVerifyCount(pathway: Pathway): number {
  return Object.values(pathway.nodes).filter((n) => n.verified).length;
}

export interface ApplySummary {
  courseCount: number;
  universityCount: number;
}

/** Apply step — every stage (in any pathway) the student ticked and submitted in
 * ReadyToApplyModal.tsx. `courseCount` is a plain count of those stages; `universityCount` counts
 * distinct institution NAMES among them, since two submitted stages can share the same university
 * (e.g. a Foundation and a Degree both at the same institution) without that being two
 * universities. */
export function computeApplySummary(pathway: Pathway, index: GraphIndex): ApplySummary {
  const universityNames = new Set<string>();
  let courseCount = 0;
  for (const node of Object.values(pathway.nodes)) {
    if (!node.appliedForApplication) continue;
    const universityName = node.customInstitutionName ?? (node.selectedInstitutionId ? index.graph.nodes[node.selectedInstitutionId]?.name : null);
    if (!universityName) continue;
    courseCount += 1;
    universityNames.add(universityName);
  }
  return { courseCount, universityCount: universityNames.size };
}
