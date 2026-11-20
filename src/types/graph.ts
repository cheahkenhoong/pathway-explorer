export type NodeType =
  | 'qualification'
  | 'programme'
  | 'institution'
  | 'career'
  | 'professional_requirement';

export type Country = 'MY' | 'UK' | 'AU';

export interface DurationRange {
  minMonths: number;
  maxMonths: number;
}

export interface CostRange {
  minMYR: number;
  maxMYR: number;
}

export interface GraphNode {
  id: string;
  type: NodeType;
  name: string;
  /** Short factual description shown in the detail panel. */
  description?: string;
  duration?: DurationRange;
  cost?: CostRange;
  institutionCount?: number;
  scholarshipCount?: number;
  /** Where this option is undertaken from / leads to. Only 'MY' is populated in this prototype (see spec §12). */
  countryOrigin: Country;
  countryDestination: Country;
  /** Field of study this node belongs to, e.g. 'psychology'. Drives filtering in later slices. */
  field?: string;
  /** Career-only: what the role does day to day. */
  careerSummary?: string;
  /** Career-only: whether postgraduate study is required to enter this career. */
  postgraduateRequired?: boolean;
  /** professional_requirement-only: the registration/licensing body, indicative. */
  registrationBody?: string;
  /**
   * Set only on a synthesized mid-programme transfer node (see types/pathway.ts's TransferSpec
   * and graph/phaseSplit.ts) — drives the UI's caveat badge/note. `origin` distinguishes an
   * official, data-flagged twinning arrangement from a student-built speculative one; `costBasis`
   * distinguishes a real per-side rate from an even tenure split of an un-decomposed package
   * price (see phaseSplit.ts's doc comment for when each applies).
   */
  transferMeta?: {
    origin: 'official' | 'custom';
    costBasis: 'real-rate' | 'package-fallback';
    /** Set when graph/phaseSplit.ts flagged the split as unusual (e.g. very little time left
     * abroad) — a soft notice, never a block. */
    warning?: string;
  };
}

/** How strongly this edge is needed to reach `to` from `from`. */
export type EdgeKind = 'REQUIRED' | 'RECOMMENDED' | 'OPTIONAL';

export type EdgeValidity = 'VALID' | 'FORBIDDEN';

export interface Edge {
  id: string;
  from: string;
  to: string;
  kind: EdgeKind;
  validity: EdgeValidity;
  /** Required when validity is FORBIDDEN — shown to explain why a route isn't offered. */
  invalidReason?: string;
  /**
   * Advanced standing / credit transfer granted by taking this specific edge, e.g. a Diploma
   * counting as Year 1 of a Bachelor's. When set, the destination programme's duration and
   * cost are reduced by this many months for pathway instances that arrive via this edge —
   * see graph/effectiveProperties.ts.
   */
  advancedStandingMonths?: number;
  /**
   * Set only on Programme/Qualification → Institution edges: that specific institution's fixed
   * duration and total cost for this programme (before any advanced-standing exemption from
   * the edge that led into the programme). Shown as a single fixed figure once the student
   * selects this institution, rather than the programme-wide range — see graph/effectiveProperties.ts.
   */
  offeringDurationMonths?: number;
  offeringCostMYR?: number;
  /** That institution's actual course title for this offering (SPEC.md course-name honesty
   * rule — names ending "(approx.)" are conventional, not confirmed catalogue names). */
  offeringCourseName?: string;
  /** True when this offering's fee and/or duration was not in the source data and was filled in by graph/offeringFallback.ts
   * (a placeholder to be replaced with real figures), so every university + course choice still has one fixed fee. */
  offeringEstimated?: boolean;
  /** UK offerings only — the GBP figures the RM total above was converted from, shown as a
   * supplementary line alongside offeringCostMYR (never the primary figure). */
  offeringAnnualGBP?: number;
  offeringCostGBP?: number;
  /** AU offerings only — same role as the GBP figures above, in AUD. */
  offeringAnnualAUD?: number;
  offeringCostAUD?: number;
  /** UK/AU offerings only — that institution's flat tuition scholarship percentage for this
   * programme (fees.json/foundation.json/postgraduate.json's own scholarship_pct/
   * masters_scholarship_pct fields: Russell Group/Go8 get less, everyone else more — see
   * pathway-data/{uk,au}/scholarships.json's `rule`). Distinct from MY's grade-tiered merit
   * scholarship (graph/meritTier.ts) — this is a fixed per-institution figure, not tied to any
   * entered result. Undefined where the source data has no scholarship figure for this specific
   * offering (e.g. every UK/AU PhD row), which must not be treated as 0%. */
  offeringScholarshipPct?: number;
}

export interface Graph {
  nodes: Record<string, GraphNode>;
  edges: Edge[];
}
