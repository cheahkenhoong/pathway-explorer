import type { Country } from './graph';

/**
 * Marks a tree node as a synthesized mid-programme transfer (its graphNodeId/edgeId point at a
 * node/edge built on the fly by graph/phaseSplit.ts, not a static seeded one) — 'official' for a
 * data-flagged twinning arrangement (e.g. Southampton's "2+2 UK"), 'custom' for one a student
 * built themselves via the transfer builder. Ancestor-resolution helpers (see
 * graph/summary.ts's nearestRealAncestor) skip over any node with this set, so a transfer sitting
 * between two real graph nodes doesn't make a student's real prior results invisible to whatever
 * comes after it.
 */
export interface TransferSpec {
  origin: 'official' | 'custom';
  targetInstitutionId: string;
  /** Where the student transfers to — Malaysia (another Malaysian university), the UK or Australia. */
  targetCountry: 'MY' | 'UK' | 'AU';
  /** Years the student intends to spend at the foreign institution — the local phase is
   * whatever's left of the source (MY) programme's own length once this is subtracted. */
  yearsAbroad: number;
  /** 'real-rate' prices both phases off each side's own annual fee (a twinning option the student picked in the course box). Missing keeps the
   * older rule for an official arrangement, which treats the Malaysian fee as one package price (Southampton's "2+2 UK"). */
  costBasis?: 'real-rate';
}

/** One position in a working/saved pathway tree. Normalized so branches (what-if forks) can coexist. */
export interface PathwayTreeNode {
  id: string;
  graphNodeId: string;
  parentId: string | null;
  /** The edge walked from parent to reach this node. Null for the root. */
  edgeId: string | null;
  childrenIds: string[];
  /** No longer set from the UI (the expand/collapse arrow on a card was removed, so descendants always show); kept so pathways
   * saved earlier still load. */
  collapsed: boolean;
  /** UI-only "clean view" toggle — when true, this card renders in compact form (name, duration,
   * fees, and the selected institution name only), hiding its Entry Requirement/Fees & Scholarships/
   * Universities & Courses buttons, "Check Your Path", notes, and the Save Pathway button. Distinct
   * from `collapsed` (which hides a node's DESCENDANTS): this hides a node's OWN detail, siblings
   * and descendants render unaffected. Set in bulk, never per-card — either via a leaf's own
   * "minimize this pathway" toggle (every node in that root-to-leaf chain flips together, see
   * graph/store.ts's TOGGLE_MINIMIZE_CHAIN) or the canvas-wide "Collapse/Expand All" control
   * (TOGGLE_MINIMIZE_ALL). Missing on pathways saved before this field existed — always read via
   * `?? false`. */
  minimized: boolean;
  /** Whether this node was hand-built by the student ('manual', the default — every node created
   * via AddNextStepMenu/TransferBuilder) or placed by the "Choose Recommended Pathways" flow
   * ('recommended') — see graph/recommendedPathways.ts and useGraphState.ts's
   * applyRecommendedPathways, which tags EVERY node in a resolved chain, not just its top one, so
   * a student manually extending a recommended branch (their new node defaults to 'manual' like
   * always) is distinguishable from the recommended nodes it hangs off. Recommended routes only ever
   * add to the canvas; nothing is removed when more are picked. Distinct from TransferSpec's own unrelated `origin` field (that one distinguishes an
   * official twinning arrangement from a student-built one) — named `source` instead of `origin`
   * specifically to avoid confusion between the two. Missing on pathways saved before this field
   * existed — always read via `?? 'manual'`. */
  source: 'manual' | 'recommended';
  /** For programme nodes: the institution the student has picked, "sticking" to this card. */
  selectedInstitutionId: string | null;
  /** A hand-typed institution name, used when the student's actual institution isn't in the
   * dataset — mutually exclusive with selectedInstitutionId. No fee/duration data exists for
   * these, so the node falls back to its indicative range instead of a fixed offering. */
  customInstitutionName: string | null;
  /** The specific named course variant chosen within this institution's field+level catalog (see
   * graph/courses.ts) — a composite `${graphNodeId}:${institutionGraphNodeId}:${slot}` id (slot is
   * 'general' or 0|1|2), deterministically reconstructable via coursesFor()/resolveSelectedCourse()
   * so nothing but this string needs to persist. Only meaningful on a Degree/Master's node with a
   * real (non-custom) institution selected; null otherwise. Cleared whenever the selected
   * institution changes or is unset, since a course catalog is specific to one institution.
   * Missing on pathways saved before this field existed — always read via `?? null`. */
  selectedCourseId: string | null;
  /** Set on the top node of a pathway a counsellor added for the student ("+ For Student"). Such pathways are named
   * "Pathway N (by counsellor)" (numbered among themselves, never renamed) and always listed after the student's own. */
  fromCounsellor?: boolean;
  /** Set only on a synthesized mid-programme transfer node — see TransferSpec. */
  transfer: TransferSpec | null;
  /** Whether the real Merit Scholarship (from the tier engine) counts toward this card's Net Fee
   * and the pathway-wide scholarship total — default true, shown as a tickable checkbox in the
   * Fees Breakdown & Scholarships panel section once a university is selected (see DetailPanel.tsx).
   * Missing on pathways saved before this field existed — always read as `!== false`, never
   * compared to `=== true`, so old saves default to included. */
  meritScholarshipIncluded: boolean;
  /** Whether the estimated PTPTN loan (engines/ptptn.ts) counts toward this card's Net Fee —
   * default true, shown as a tickable checkbox alongside the merit/tuition scholarship rows once
   * a university is selected (see DetailPanel.tsx). Same "missing on old saves reads as `!==
   * false`" rule as meritScholarshipIncluded. */
  ptptnLoanIncluded: boolean;
  /** Whether the ticked "Other scholarships" / "Fee waivers" totals count toward this card's Net
   * Fee — default true each, shown as a tickable checkbox on their own breakdown row (see
   * FeesScholarshipsButton.tsx). Deliberately independent of `specialScholarshipSelections` below:
   * unticking this checkbox stops the category's total from being subtracted, but does NOT clear
   * which individual items are ticked inside that category's own popup — same "missing on old
   * saves reads as `!== false`" rule as meritScholarshipIncluded. */
  otherScholarshipsIncluded: boolean;
  feeWaiversIncluded: boolean;
  /** Instant waivers (graph/instantWaivers.ts) the student switched OFF on this card, by rule id. They apply automatically, so
   * only the opt-outs are stored. Rule ids include the university, so a different university starts with none switched off.
   * Missing on old saves — read via `?? []`. */
  instantWaiverOptOuts?: string[];
  /** Simulation-only "Other scholarships" ticked for this card, keyed by scholarship id. Each
   * entry pins one randomised fixed amount, generated the first time it's ticked and kept even if
   * later unticked (so re-ticking within the same session shows the same simulated figure).
   * Persisted per card so totals stay stable across navigation and feed the pathway-wide
   * scholarship total — never treated as a real awarded amount. Missing on pathways saved before
   * this field existed — always read via `?? {}`. */
  specialScholarshipSelections: Record<string, { selected: boolean; amountMYR: number }>;
  /** A free-text note or question the student has left on this specific card, visible to the
   * counsellor. Empty string means no note — this is also what drives the "Add note" button's
   * green "has note" state (see ui/graph/NodeNote.tsx). Missing on pathways saved before this
   * field existed — always read via `?? ''`. */
  note: string;
  /** "Your Progress" — Verify step. Set only via a checkbox next to a LEAF card's own "Check Your
   * Path" button (GraphCanvas.tsx), which also swaps that button's label to "Pathway Verified"
   * while this is true. Counted (across every leaf in the tree) as the Verify step's tick/count in
   * YourProgress.tsx. Missing on pathways saved before this field existed — always read via
   * `?? false`. */
  verified: boolean;
  /** "Your Progress" — Apply step. True once this specific stage (an institution+course already
   * picked) has been ticked and submitted in ReadyToApplyModal.tsx's per-pathway checklist — a
   * pathway with a Foundation and a Degree stage can have either, both, or neither marked applied,
   * independently. Counted (across every node in the tree with an institution selected) toward the
   * Apply step's university/course counts. Missing on pathways saved before this field existed —
   * always read via `?? false`. */
  appliedForApplication: boolean;
  /** True once the student has pressed Done on this card's "Enter My [xx] Results" box (step 2). The card's eligibility
   * checks and scholarship use the saved results only after that; see graph/confirmedResults.ts. Missing means not yet. */
  resultsConfirmed?: boolean;
  /** Only on the starting card of a programme the student studies at an institution (A-Level, a Diploma…): they chose to stay generic
   * instead of picking which institution and course (see graph/rootInstitution.ts). Missing means they have not answered, or did. */
  institutionSkipped?: boolean;
  /** Only meaningful on a direct child of the root, which is the top of one pathway: the student's own name for
   * that pathway. Missing or empty means the default "Pathway N" by position (see graph/pathwayBranches.ts). */
  label?: string;
}

export interface Pathway {
  id: string;
  name: string;
  rootId: string;
  nodes: Record<string, PathwayTreeNode>;
  mainField?: string;
  destinationCareerNodeId?: string | null;
  /** The top node (a direct child of the root) of the pathway on show. Undefined means the first pathway; null
   * means the student is starting a new one and has not chosen its first step yet. See activePathwayChildId in
   * graph/pathwayBranches.ts. */
  activePathwayChildId?: string | null;
  countryOrigin: Country;
  countryDestination: Country;
  createdAt: string;
  lastModified: string;
}
