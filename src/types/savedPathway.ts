import type { EligibilityState } from './eligibility';

export type SpecialArrangement = 'topup' | 'navitas' | 'transfer-official' | 'transfer-custom';

/** One stage (root-to-leaf, inclusive) of a saved pathway's crystallized route. */
export interface SavedPathwayStage {
  graphNodeId: string;
  name: string;
  /** e.g. "Foundation" / "Diploma" / "Bachelor's" / "Navitas Pathway Programme" — see
   * graph/buildSavedPathwaySnapshot.ts's stageTypeLabel. */
  programmeTypeLabel: string;
  universityName: string | null;
  /** The specific named course variant chosen for this stage, resolved to its display name at
   * save time (see graph/courses.ts) — only ever set alongside universityName on a Degree/Master's
   * stage where a course was picked. Frozen text, not a re-resolvable id, matching every other
   * figure in this snapshot. */
  courseName: string | null;
  note: string;
  specialArrangement: SpecialArrangement | null;
  /** Where this stage is, and its own duration and fees, frozen at save time so Compare Pathways can show each stage on its own.
   * Missing on entries saved before these were recorded (they fill in the next time the pathway is edited). */
  country?: 'MY' | 'UK' | 'AU';
  durationMonths?: { minMonths: number; maxMonths: number };
  costMYR?: { minMYR: number; maxMYR: number };
}

/**
 * A frozen snapshot of one root-to-leaf branch of a working pathway, taken at the moment a
 * student clicks Save — every figure here is fixed at save time and never recomputed against
 * later edits to the working tree or later-entered academic results, so it stays a stable,
 * comparable record even after the source pathway changes or the student switches workspaces.
 */
export interface SavedPathwaySnapshot {
  id: string;
  /** User-given name at save time. */
  name: string;
  savedAt: string;
  workspace: 'student' | 'counsellor';
  startingPointName: string;
  stages: SavedPathwayStage[];
  finalProgrammeTypeLabel: string;
  finalStageName: string;
  finalUniversityName: string | null;
  country: 'Malaysia' | 'United Kingdom' | 'Australia';
  totalDurationMonths: { minMonths: number; maxMonths: number };
  totalCostGrossMYR: { minMYR: number; maxMYR: number };
  scholarshipValueMYR: { min: number; max: number };
  /** Eligibility of the leaf stage, frozen at save time. */
  eligibility: EligibilityState | null;
  /** The student's own preference ranking (1, 2, 3, …) — NOT a computed score, purely a manual
   * "which of my saved pathways do I like best" marker they set themselves in Compare Pathways.
   * Ties are allowed and expected (e.g. two pathways both ranked #2) — this is deliberately a free
   * per-snapshot number, not a unique position in a list, so the student can rank pathways they
   * genuinely like equally without the app forcing a tiebreak. null until the student sets one.
   * Only ever written from CompareTable.tsx; SavedPathwaysLibrary.tsx shows it read-only. */
  preferenceRank: number | null;
  /** The student's own free-text annotation on this saved pathway, set from Compare Pathways
   * ("+ Add Note"). Deliberately independent of both `preferenceRank` and whether this pathway is
   * currently ticked for comparison — it survives unchecking the pathway in Saved Pathways and is
   * still there if it's re-checked later, since it's stored on the snapshot itself, not on any
   * transient selection state. Distinct from each SavedPathwayStage's own `note` (that one is a
   * frozen copy of a tree card's note at save time; this one is written and edited here). Missing
   * on snapshots saved before this field existed — always read via `?? ''`. */
  comparisonNote: string;
  /** Whether a counsellor has confirmed this saved pathway is workable — set from the "Verified"
   * checkbox next to "Check Your Path" in both CompareTable.tsx and SavedPathwaysLibrary.tsx (both
   * read/write the same field on the same snapshot, so ticking it in either place shows up in the
   * other). Counted into the "Your Progress" bar's Verify step alongside the live canvas's own
   * PathwayTreeNode.verified count (see App.tsx) — the two are independent flags on independent
   * data models, so a pathway verified as both a live node and a saved snapshot counts twice; that
   * mirrors how "Save" already counts snapshots separately from the live tree. Missing on
   * snapshots saved before this field existed — always read via `?? false`. */
  verified: boolean;
  /** Which pathway on the canvas this entry follows (the top card of that pathway, in `workspace`'s working pathway). While
   * set, the entry is kept in step with that pathway as it is edited and is removed when the pathway is deleted — see
   * hooks/useSavedPathwaySync.ts. Missing on entries saved before pathways were live: those stay frozen until they can be
   * matched to a pathway on the canvas. */
  source?: { pathwayTopId: string };
}
