/** CONDITIONALLY_ELIGIBLE: every academic check passes, but the field has genuine non-academic
 * admission gates (interview, portfolio, health screening, entrance test, age) this app can't
 * evaluate — distinct from plain ELIGIBLE, which implies nothing further stands in the way. */
import type { EligibilityCheck } from '../engines/types';

export type EligibilityState = 'ELIGIBLE' | 'CONDITIONALLY_ELIGIBLE' | 'POTENTIAL' | 'INELIGIBLE' | 'UNKNOWN';

export interface AcademicResult {
  subject: string;
  /** Letter grade, e.g. 'A', 'B', 'C'. Kept as a simple string for prototype crudeness (spec §8). */
  grade: string;
}

/** Results entered so far, keyed by the qualification/programme node id they belong to. */
export type LeveledResults = Record<string, AcademicResult[]>;

export type AggregateResultKind = 'cgpa' | 'points' | 'atar' | 'percent' | 'myp_points';

/** A single directly-entered aggregate score — for qualifications graded as one number
 * (STPM/Foundation/Diploma/Matrikulasi CGPA, IBDP points, AUSMAT/SACE ATAR, CIMP/MUFY %,
 * IB MYP total /56 — kept as its own kind rather than reusing IBDP's 'points' since MYP's scale
 * tops out at 56, not 45) rather than per-subject letter grades. */
export interface AggregateResult {
  kind: AggregateResultKind;
  value: number;
}

export type LeveledAggregateResults = Record<string, AggregateResult>;

/** Where a qualification's saved results came from: typed in by the student as their real results, or chosen from the
 * sample list for students still waiting on exams ("just exploring"). A sample stays a sample, even after Customise. */
export type ResultsSource = { kind: 'actual'; resultType?: ResultType } | { kind: 'sample'; presetId: string; label: string };

/** What the student's own results are: the real exam results, a school trial exam, or a mock exam. Missing means actual. */
export type ResultType = 'actual' | 'trial' | 'mock';

export const RESULT_TYPE_LABEL: Record<ResultType, string> = { actual: 'Actual', trial: 'Trial', mock: 'Mock' };

export type LeveledResultsSource = Record<string, ResultsSource>;

/** The student's actual results transcript, per qualification. The prototype has no server, so only the file's name and
 * size are kept (the file itself is not stored or sent anywhere). */
export interface ResultsTranscript {
  name: string;
  size: number;
  addedAt: string;
}

export type LeveledTranscripts = Record<string, ResultsTranscript>;

export interface EligibilityContext {
  /** Every level's results entered so far — for rules that must check a specific level
   * regardless of what immediately precedes this node (e.g. Medicine always checks SPM). */
  resultsByLevel: LeveledResults;
  /** Results for whichever node actually precedes this one in the student's current pathway. */
  parentLevelResults: AcademicResult[];
  /** The graph node id of that immediate predecessor, or null at the root. */
  parentNodeId: string | null;
  /** The parent level's directly-entered CGPA/points/ATAR/%, if any — preferred over deriving
   * an approximation from parentLevelResults when present. */
  parentAggregateResult?: AggregateResult;
  /** The nearest secondary-qualification ancestor in the tree (spm/igcse/ibmyp), or null
   * when the pathway is rooted past secondary school — used by compound requirements that must
   * check secondary-level results regardless of how far the student has since progressed. */
  nearestSecondaryAncestorId?: string | null;
  /** Opt-in (entryGate.ts): the student's qualification, e.g. 'spm'. When set, subject-presence
   * checks also report a grade margin against an assumed minimum grade (each result set graded on
   * its own owner's scale — see preUChecklist.ts's marginQualificationFor); unset, every check
   * behaves exactly as before. */
  qualificationId?: string;
}

export interface EligibilityRule {
  id: string;
  /** The GraphNode this rule gates. */
  nodeId: string;
  /** A plain string when the rule's requirement text doesn't vary by pathway instance (UK/AU
   * rules, and MY's generic pre-U routes). Research-sourced MY rules (rules.research.ts) instead
   * pass a function, since the real requirement text differs depending on which qualification
   * actually precedes this node in *this* student's tree (e.g. an SPM-rooted vs an IB MYP-rooted
   * pathway must show different sourced text on the same Degree node, not one static blurb). */
  description: string | ((ctx: EligibilityContext) => string);
  evaluate: (ctx: EligibilityContext) => EligibilityState;
  /** The raw per-condition checks behind `evaluate`'s collapsed state, when this rule can
   * produce them — feeds the gap-analysis UI ("you're missing X" / "Y is below the required
   * grade"). Optional: rules with nothing more granular than a single verdict can omit it. */
  explain?: (ctx: EligibilityContext) => EligibilityCheck[];
}
