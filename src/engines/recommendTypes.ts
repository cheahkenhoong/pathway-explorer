/**
 * Shared contract for the lexicographic "Recommend Pathways" engine (engines/recommendRanking.ts,
 * engines/feeTiers.ts, engines/entryMargin.ts, graph/recommendCandidates.ts, data/
 * recommendPlaceholders.ts). Pure types + a few constants — framework-free, no graph/ imports, so
 * the engines stay unit-testable in isolation (see this codebase's engines/ vs graph/ split).
 */

/** The country a stage is studied in / the student's final graduating country. */
export type Dest = 'MY' | 'AU' | 'UK';
export const DESTS: readonly Dest[] = ['MY', 'AU', 'UK'];

export type BudgetTier = 'value' | 'standard' | 'premium';
export const BUDGET_TIERS: readonly BudgetTier[] = ['value', 'standard', 'premium'];

/** Mirrors the fee workbook's "Destination intent" column. */
export type RouteIntent = 'local' | 'overseas' | 'local-pre+abroad' | 'transfer';

/** The workbook's "Pathway" column, minus the "… only" rows the tool never recommends. */
export type PathwayKind =
  | 'Foundation + Degree'
  | 'International Pre-U + Degree'
  | 'Diploma + Degree'
  | 'Degree only';

export type DegreeType = 'GEN' | 'ENG' | 'MED';

export type StageKind = 'foundation' | 'preu' | 'diploma' | 'degree';

/** Where a number came from — surfaced in the UI so placeholder data is never mistaken for fact. */
export type DataQuality = 'sourced' | 'placeholder' | 'simulated';

// ---------------------------------------------------------------------------------------------
// Fee bands (engines/feeTiers.ts, pathway-data/fee_bands.json)
// ---------------------------------------------------------------------------------------------

/** One row of the workbook's "Pathway Matrix" sheet (total tuition, RM, Malaysian student). */
export interface FeeBandRow {
  pathway: PathwayKind;
  degreeType: DegreeType;
  intent: RouteIntent;
  /** Country the degree (or the overseas part of it) is studied in. */
  country: Dest;
  /** "local+overseas" degree-year split, e.g. "1+2"; null when the row has no split ('—'). */
  split: string | null;
  lowMYR: number;
  typicalMYR: number;
  highMYR: number;
}

// ---------------------------------------------------------------------------------------------
// Entry-requirement margins (engines/entryMargin.ts, eligibility/entryGate.ts)
// ---------------------------------------------------------------------------------------------

export type EntryLabel = 'comfortable' | 'just' | 'fail';

/** The unit a raw margin is measured in before being normalised into "steps". */
export type MarginUnit = 'gradeSteps' | 'cgpa' | 'points' | 'percent' | 'credits' | 'atar';

export interface MarginCheck {
  id: string;
  label: string;
  passed: boolean;
  /** Student value minus requirement, in `unit` (negative when failing); null if not numeric. */
  margin: number | null;
  unit: MarginUnit | null;
  /** `margin` normalised so 1 step ≈ one grade ≈ 0.3 CGPA ≈ 2 points ≈ 5% (see MARGIN_CONFIG). */
  steps: number | null;
}

export interface EntryEvaluation {
  label: EntryLabel;
  /** Smallest `steps` among passing numeric checks (negative if any failed); null if none numeric. */
  minMarginSteps: number | null;
  checks: MarginCheck[];
  /** Human-readable caveats: missing numeric bar, admission gates (MMI/UCAT/interview), etc. */
  caveats: string[];
  /** 'sourced' = per-field bar from the research layer; 'generic-floor' = placeholder floor;
   * 'none' = nothing numeric on file (reported as Just Meets with a caveat). */
  basis: 'sourced' | 'generic-floor' | 'none';
  /** Text-only description of the NEXT gate (e.g. "Foundation CGPA ≥ 3.00") — an SPM student
   * can't be scored on a degree-entry gate that needs Foundation results they don't have yet. */
  progressionNote?: string;
}

// ---------------------------------------------------------------------------------------------
// Universities, candidates
// ---------------------------------------------------------------------------------------------

export interface CampusInfo {
  city: string;
  /** MY/AU: real state. UK: home nation (England/Scotland/…), per CampusLocation's own note. */
  state: string;
  type: 'city' | 'outOfTown' | null;
  onCampusHousing: boolean | null;
  lat: number | null;
  lng: number | null;
  /** Quality of `type`/coordinates/housing (state+city themselves are sourced where present). */
  quality: DataQuality;
}

export interface UniInfo {
  /** Graph institution node id ('inst-sunway', 'uk-inst-…', 'au-inst-…'). */
  id: string;
  name: string;
  dest: Dest;
  /** null = unknown (e.g. every UK university: the source has no sector field). */
  sector: 'public' | 'private' | null;
  campuses: CampusInfo[];
  /** Lower bound of the QS World 2026 rank (band strings like "851–900" → 851); null = unranked. */
  qsWorld: number | null;
  /** Subject-level QS rank by app field id — SIMULATED data today (see demoSubjectRankings.json). */
  qsSubject: Record<string, number>;
  qsSubjectQuality: DataQuality;
  /** Months (1–12) in which a new cohort typically starts. */
  intakeMonths: number[];
  intakeQuality: DataQuality;
}

/** One stage of a candidate route. */
export interface RouteStage {
  kind: StageKind;
  /** Where this stage is studied. */
  location: Dest;
  /** Graph institution node id of the provider. */
  providerId: string;
  providerName: string;
  /** Graph stage node id, e.g. 'foundation-compsci' / 'uk-degree-compsci'. */
  graphNodeId: string;
  years: number;
  costMYR: number;
  /** The provider's own name for this programme (e.g. "BSc (Hons) Computer Science (AI)"), when on file. */
  courseName?: string | null;
  /** The scholarship counted off this stage's fee in the route's net price. */
  scholarship?: { label: string; amountMYR: number };
}

/** Same shape as graph/resolveProviderInstitution.ts's ChainStep (structurally compatible), copied
 * here so engines/ never imports from graph/. */
export interface RouteChainStep {
  graphNodeId: string;
  institution: { kind: 'real'; instId: string } | { kind: 'custom'; name: string } | { kind: 'none' };
  /** Set on a local degree step that transfers abroad after `yearsAbroad` of it is left. */
  transfer?: { targetInstitutionId: string; targetCountry: 'MY' | 'UK' | 'AU'; yearsAbroad: number };
  /** A specific course picked at this step's institution. */
  courseId?: string;
}

export interface RecommendCandidate {
  id: string;
  fieldId: string;
  /** Final (graduating) country. */
  dest: Dest;
  /** `${dest}:${finalUniId}` — the ranking unit; several routes share one group. */
  groupKey: string;
  finalUniId: string;
  finalUniName: string;
  pathway: PathwayKind;
  /** The name to show when it says more than `pathway` ("Diploma + UK Top-Up"). */
  label?: string;
  /** A Diploma finished with the final year in the UK. */
  topUp?: boolean;
  intent: RouteIntent;
  /** Local + overseas degree-year split for transfer routes. */
  split?: { localYears: number; abroadYears: number };
  stages: RouteStage[];
  /** Total tuition across all stages, before any scholarship. Budget tier is computed on this. */
  grossMYR: number;
  /** Gross minus first-stage merit waiver (or the UK/AU flat %); null when no waiver applies. */
  netMYR: number | null;
  waiverPct: number | null;
  /** Tier of this concrete route within its workbook band; null when no band row could be found. */
  tier: BudgetTier | null;
  entry: EntryEvaluation;
  totalYears: number;
  /** Add-to-canvas chain (see hooks/useGraphState.ts applyRecommendedPathways). */
  chain: RouteChainStep[];
  /** Free-text flags shown in the UI ("tier estimated", "Diploma fee estimated", …). */
  dataFlags: string[];
  /** Local partner credibility (4 branch campus / 3 same-field transfer record / 1 any record),
   * only for routes with a Malaysian stage that feeds an overseas degree. */
  partnerScore?: number;
  partnerNote?: string;
}

// ---------------------------------------------------------------------------------------------
// Profile (the Input Dashboard's output)
// ---------------------------------------------------------------------------------------------

export type ConditionKey =
  | 'startPlace'
  | 'campusState'
  | 'campusType'
  | 'campusDistance'
  | 'worldQs'
  | 'subjectQs'
  | 'intake';

export const CONDITION_KEYS: readonly ConditionKey[] = [
  'startPlace',
  'campusState',
  'campusType',
  'campusDistance',
  'worldQs',
  'subjectQs',
  'intake',
];

/** A QS ranking preference: no preference, any ranked university, or inside the top N (the ladder is in data/qsRanking.ts; 'top20' from older saved forms still works). */
export type QsPref = 'any' | 'ranked' | `top${number}`;
export type DistancePref = 'onCampus' | 'within30' | 'over30SameState' | 'outOfState' | 'any';

export interface IntakeChoice {
  year: number;
  quarter: 1 | 2 | 3 | 4;
}

/** Where the route begins: its first stage in Malaysia or overseas. A soft preference, never a filter. */
export type StartPref = 'any' | 'malaysia' | 'overseas';

export interface PrefValues {
  start: StartPref;
  /** Malaysian states the student will accept; [] = no preference. */
  myStates: string[];
  /** Overseas countries the student will accept; [] = no preference. */
  abroadCountries: ('AU' | 'UK')[];
  campusType: 'city' | 'outOfTown' | 'any';
  campusDistance: DistancePref;
  worldQs: QsPref;
  subjectQs: QsPref;
  /** null = "Further out" / no constraint (intakes recur annually). */
  intake: IntakeChoice | null;
}

export const DEFAULT_PREFS: PrefValues = {
  start: 'any',
  myStates: [],
  abroadCountries: [],
  campusType: 'any',
  campusDistance: 'any',
  worldQs: 'any',
  subjectQs: 'any',
  intake: null,
};

export interface HomeLocation {
  city: string;
  state: string;
  /** Resolved from the placeholder city-coordinate table when the student picks their city. */
  lat: number | null;
  lng: number | null;
}

export interface RecommendProfile {
  fieldId: string;
  dests: Dest[];
  tierByDest: Partial<Record<Dest, BudgetTier>>;
  prefs: PrefValues;
  /** Up to 3 preferences the student cares about most. Equally weighted — order is irrelevant. */
  priorities: ConditionKey[];
  home?: HomeLocation;
}

// ---------------------------------------------------------------------------------------------
// Ranking output
// ---------------------------------------------------------------------------------------------

/** 'na' = "No preference"; 'unknown' = the data to judge it is missing (counts as unmet for
 * bucketing but is shown as "no data", never as a failure). */
export type CondStatus = 'met' | 'unmet' | 'unknown' | 'na';

export interface ConditionResult {
  key: ConditionKey;
  status: CondStatus;
  /** 0..1 — how close an unmet condition was / how comfortably a met one holds; tie-break only. */
  closeness: number;
  detail: string;
  dataQuality: DataQuality;
}

export type FitBucket = 'best' | 'good' | 'relevant' | 'all';

export interface RankedRoute {
  candidate: RecommendCandidate;
  conditions: ConditionResult[];
  /** Whether each chosen priority is met (parallel to profile.priorities; weights are equal). */
  priorityMet: boolean[];
  /** Number of non-priority, non-na conditions met. */
  otherMet: number;
}

export interface RankedEntry {
  groupKey: string;
  dest: Dest;
  uniId: string;
  uniName: string;
  bucket: FitBucket;
  /** The group's best in-scope route; its checklist is the group's checklist. */
  best: RankedRoute;
  routes: RankedRoute[];
}

export interface RankedReport {
  /** Per selected destination, entries in final order within each bucket. */
  byDest: Partial<Record<Dest, Record<FitBucket, RankedEntry[]>>>;
  /** Candidates dropped because the student fails the entry gate (shown as a collapsed note). */
  hiddenByEligibility: number;
  /** True when every in-FOS candidate fails eligibility — the Report must be blocked. */
  allFail: boolean;
}

export interface LiveCount {
  /** University groups passing the hard filters (FOS, eligibility, destination, budget). */
  inScope: number;
  /** Of those, groups where every non-'na' condition is met. */
  matchAll: number;
  /** Routes (concrete pathways) passing the hard filters. */
  courses: number;
}

export interface RankEnv {
  uni: Record<string, UniInfo>;
  now: Date;
}
