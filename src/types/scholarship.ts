import type { AcademicResult } from './eligibility';

export interface ScholarshipOpportunity {
  id: string;
  name: string;
  /** The node this scholarship funds entry into. */
  nodeId: string;
  description: string;
  indicativeAmountMYR?: { min: number; max: number };
  /** Evaluated against the results of whichever level immediately precedes `nodeId`. */
  evaluate: (precedingLevelResults: AcademicResult[]) => boolean;
}

export type SpecialScholarshipCategory = 'sports' | 'community' | 'waiver';

/** A non-academic scholarship or fee waiver — sports, community/CCA, or an administrative fee
 * waiver. Deliberately NOT results-gated (contrast ScholarshipOpportunity.evaluate above): there's
 * no grade threshold to check, so `criteria` is plain text for the student to read and judge for
 * themselves, not a machine-evaluated condition. See graph/specialScholarships.ts's
 * stageForGraphNode for how `stages` is matched against the currently-selected card.
 *
 * `category === 'waiver'` is also the split FeesScholarshipsButton.tsx uses to separate "Other
 * Scholarships" (sports/community — competitive: a trial, a selection process, documentation to
 * verify) from "Fee Waivers" (this category — administrative: meet a plain, easily-checkable
 * condition like paying a deposit by a date, and the discount just applies, no interview or
 * selection involved). */
export interface SpecialScholarship {
  id: string;
  name: string;
  category: SpecialScholarshipCategory;
  description: string;
  /** Plain-text eligibility criteria (e.g. "State/national-level SUKMA representation") — never
   * evaluated against entered results. */
  criteria: string;
  indicativeAmountMYR?: { min: number; max: number };
  /** Which stage(s) of study this is offered at. Matched against the qualification/programme
   * type of whichever card is selected, not against a specific institution or field — real
   * schemes like these are typically offered broadly across a university's intake, not tied to
   * one narrow field. */
  stages: Array<'foundation' | 'diploma' | 'preu' | 'degree'>;
}
