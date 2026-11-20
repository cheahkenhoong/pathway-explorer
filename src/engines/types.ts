/**
 * Types mirroring pathway-data/*.json exactly (SPEC.md §2). Engines are framework-free and
 * import only these types plus the JSON itself — no domain values duplicated in code.
 */

import type { MarginUnit } from './recommendTypes';

export type Level = 'foundation' | 'diploma' | 'degree' | 'master' | 'phd';
export type Profile = 'PREMIUM' | 'VALUE' | 'PUBLIC';
export type FeeStatus = 'ok' | 'na' | 'unknown' | 'subsidised' | 'descriptive';

export interface Fee {
  value_rm: number | null;
  raw: string;
  status: FeeStatus;
  note?: string | null;
  /** A boolean flag on top of status "ok" — value_rm is a minimum, render as "RMx+". */
  floor?: boolean;
}

export interface LevelInfo {
  fee: Fee;
  duration: string;
  course_name: string;
}

export type FeesMatrix = Record<string, Record<string, Record<Level, LevelInfo>>>;

/** One physical campus — some institutions (MMU, UTAR, UNSW's Canberra site, ...) run more than
 * one, so `campuses` on a University/UkUniversity/AuUniversity is an array, not a single value;
 * the sort/filter engine matches a location filter against ANY campus, not just the first. */
export interface CampusLocation {
  city: string;
  /** MY/AU: the real state (e.g. "Selangor", "New South Wales"). UK: the home nation
   * (England/Scotland/Wales/Northern Ireland) — the source data has no UK "state" concept, so
   * this is derived from the city, not sourced directly (see ingestion script's own note). */
  state: string;
}

/** Sourced from QS World University Rankings 2026 (+ UK's own Guardian University Guide 2026) —
 * see src/pathway-data/*.json's `rankings` field and 06_Sources in the source workbook. `null`
 * means this institution genuinely isn't ranked/covered by that table, not "rank 0". Band ranks
 * published as e.g. "731-740" are stored as their lower bound in the numeric field, with the
 * original band text kept in the `*Display` field for showing to the user. */
export interface UniversityRankings {
  qsWorld2026: number | null;
  qsWorld2026Display: string | null;
  /** UK only — Guardian University Guide is a UK national ranking, not global (see workbook
   * README). Always null for MY/AU institutions. */
  guardian2026: number | null;
}

export interface University {
  id: string;
  name: string;
  sector: string;
  scholarship_profile: Profile;
  schemes: string;
  campuses?: CampusLocation[];
  rankings?: UniversityRankings;
  /** Malaysia's own rough equivalent of UK's `russell_group`/AU's `go8` — the 5 public Research
   * Universities (UM/USM/UKM/UPM/UTM). Not part of the sourced workbook (which only covered 23 MY
   * institutions, all private/branch) — added separately as well-established public fact, since
   * Malaysia otherwise had no institution-type grouping comparable to Go8/Russell Group. */
  researchUniversity?: boolean;
}

export interface Field {
  id: string;
  name: string;
  typical_award: string;
  regulated: boolean;
}

export interface SpmFloor {
  credits: string;
  subjects?: string[];
  english?: boolean;
}

export interface PreuRequirement {
  min?: string;
  min_cgpa?: number;
  required_subjects?: string[];
  note?: string;
}

export interface EntryRule {
  regulator: string;
  spm_floor: SpmFloor;
  preu: Record<string, PreuRequirement>;
  extra?: string[];
}

export type EntryRules = Record<string, EntryRule>;

export interface QualLadder {
  T1: string;
  T2: string;
  T3: string;
  T4: string;
  scale: string;
}

export interface Scholarships {
  profiles: Profile[];
  waiver_by_tier: Record<'PREMIUM' | 'VALUE', Record<string, string>>;
  tiers: string[];
  tier_labels: Record<string, string>;
  cgpa_progression: Record<'PREMIUM' | 'VALUE', Record<string, string>>;
  diploma_to_degree_note: string;
  high_school_quals: Record<string, QualLadder>;
  preu_quals: Record<string, QualLadder>;
  equivalence: Record<string, string>[];
  exclusions: string[];
  notes: string[];
}

export type Tier = 'T1' | 'T2' | 'T3' | 'T4' | 'below';

/** One loan-amount row from PTPTN_Eligibility_Rules_and_Loan_Amounts_2026.xlsx — annual RM
 * figures at each funding tier. Absent (null) study levels in PtptnLoanTable mean "not offered
 * at this institution type" per the sourced table (e.g. IPTA has no Foundation row at all). */
export interface PtptnLoanRow {
  max: number;
  tier75: number;
  tier50: number;
}

export type PtptnStudyLevelKey =
  | 'foundation'
  | 'diploma'
  | 'diploma_health'
  | 'bachelor_science'
  | 'bachelor_arts'
  | 'bachelor_health'
  | 'bachelor_medicine'
  | 'masters'
  | 'phd';

export type PtptnLoanTable = Record<PtptnStudyLevelKey, PtptnLoanRow | null>;

export interface PtptnData {
  source: string;
  notes: string[];
  income: {
    deductionPerDependantMYR: number;
    adjustedIncomeCeilingMYR: number;
    fundingTierThresholdMYR: number;
  };
  loanTables: {
    IPTA: PtptnLoanTable;
    IPTS: PtptnLoanTable;
  };
  foundationIptsWhitelistInstitutionIds: string[];
  foundationIptsWhitelistNote: string;
}

/** SIMULATED / FABRICATED — see src/pathway-data/demoSubjectRankings.json's own `_disclaimer`.
 * Randomly generated per-(university, field) subject-ranking numbers, only for demonstrating the
 * subject-ranking filter mechanism (explicit user request — the real, sourced QS 2026 subject
 * data covers just 2 of this app's institutions, too sparse to power a real filter demo). Keyed
 * MY: university id; UK/AU: university name — matching how those countries' own datasets key
 * their per-institution records elsewhere (fees.json etc). A missing field id under a university
 * means "not ranked" — this app never claims a rank for a field the university doesn't offer. */
export interface DemoSubjectRankings {
  _disclaimer: string;
  MY: Record<string, Record<string, number>>;
  UK: Record<string, Record<string, number>>;
  AU: Record<string, Record<string, number>>;
}

export interface PreuProvidersEntry {
  a_level: string | null;
  ausmat: string | null;
  sace: string | null;
  cimp: string | null;
  mufy: string | null;
  ibdp: string | null;
  foundation: string | null;
}

export interface PreuCatalogEntry {
  id: string;
  name: string;
  duration: string;
  origin: string;
  grading: string;
}

export interface PreuProgrammes {
  providers: Record<string, PreuProvidersEntry>;
  catalog: PreuCatalogEntry[];
}

export type Durations = Record<string, [string, string, string, string, string]>;

export interface Manifest {
  data_version: string;
  generated_for: string;
  currency: string;
  fee_basis: string;
  levels: Level[];
  files: Record<string, string>;
  status_values: Record<string, string>;
}

/** One subject's grade, as entered by the student — feeds spm_floor / required_subjects checks. */
export interface SubjectResult {
  subject: string;
  grade: string;
}

export interface EligibilityCheck {
  rule: string;
  passed: boolean;
  /** True when this check couldn't be evaluated because the relevant subject/result was never
   * entered — distinct from "entered but doesn't meet the threshold" (also passed:false). Lets
   * the UI say "not yet entered" instead of a flat cross for something the student may just not
   * have gotten to yet. */
  missing?: boolean;
  /** Extra context for a failed-but-entered check, e.g. "needs B, you have D" — omitted when
   * missing (nothing to compare against) or passed (nothing to explain). */
  detail?: string;
  /** Groups this check under a labeled subsection in the gap-analysis UI (e.g. "SPM", "A-Level")
   * — checks with the same section render together, in order of first appearance, under their
   * own heading; checks with no section render in one flat list (the common case for rules that
   * only ever check one qualification at a time). Lets a Degree card show the SPM/IGCSE/IB MYP
   * checklist and the Pre-U/Foundation/Diploma checklist as two clearly separate lists, each
   * dynamically labeled with whichever real qualification the student actually took. */
  section?: string;
  /** True for the one CGPA/ATAR/points/percent/band/count "overall score" leaf a
   * researchEvaluator.ts condition tree can produce (see evaluateAggregate) — distinct from a
   * `${subject} taken` subject-presence leaf. Lets EntryRequirementButton.tsx's fill-completion
   * count treat "enter your CGPA" as its own separate item from "keep your required subjects",
   * per explicit user request, rather than folding it into the same Pre-U/Foundation group. */
  aggregate?: boolean;
  /** Student value minus the requirement in `unit` (negative when failing) — set only where a
   * numeric comparison was already being made; absent for pure presence/boolean checks. */
  margin?: { value: number; unit: MarginUnit; assumed?: boolean };
  /** True when this check's bar is a placeholder generic floor (see eligibility/genericFloors.ts)
   * rather than a per-field sourced figure. */
  genericFloor?: boolean;
}

export interface EligibilityVerdict {
  eligible: boolean;
  checks: EligibilityCheck[];
}

export interface Pathway {
  level: Level;
  university_id: string;
  field_id: string;
  course_name: string;
  duration: string;
  fee: Fee;
  waiver?: string;
  net_fee?: number | null;
}

/**
 * UK dataset types — deliberately separate from the Malaysia shapes above rather than reused,
 * since the underlying model differs (no per-institution `id`, no per-field entry rules, no
 * duration string — everything is either a university name or a global route bar). See
 * src/pathway-data/uk/*.json and src/graph/ukPathwayData.ts.
 */

export interface UkUniversity {
  name: string;
  group: string;
  fee_tier: string;
  russell_group: boolean;
  scholarship_policy: string;
  campuses?: CampusLocation[];
  rankings?: UniversityRankings;
}

export interface UkField {
  id: string;
  name: string;
  regulated: boolean;
}

/** One field's offering at one university. `offered:false` rows carry no fee fields at all. */
export interface UkFeeEntry {
  offered: boolean;
  group?: string;
  annual_gbp?: number;
  total_gbp?: number;
  total_rm?: number;
  scholarship_pct?: number;
  net_total_rm?: number;
  programme?: string;
}

/** field id -> university name -> that field's offering at that university. */
export type UkFeesMatrix = Record<string, Record<string, UkFeeEntry>>;

/** UK Foundation Year (IFY) — one product per university, not per field. */
export interface UkFoundationEntry {
  offered: boolean;
  annual_gbp?: number;
  total_gbp?: number;
  total_rm?: number;
  scholarship_pct?: number;
  net_total_rm?: number;
}

export type UkFoundationMatrix = Record<string, UkFoundationEntry>;

/** Master's/PhD fees — also one product per university, not per field. */
export interface UkPostgraduateEntry {
  masters_annual_gbp: number;
  masters_total_rm: number;
  masters_scholarship_pct: number;
  masters_net_rm: number;
  phd_annual_gbp: number;
  phd_total_gbp: number;
  phd_total_rm: number;
}

export type UkPostgraduateMatrix = Record<string, UkPostgraduateEntry>;

/** A generic, field-agnostic grade bar for one pre-U qualification route into a UK degree. */
export interface UkRouteBar {
  typical: string;
  competitive?: string;
  note?: string;
}

export interface UkFoundationRoute {
  from: string[];
  SPM: string;
  IGCSE: string;
  IB_MYP: string;
  english: string;
  progression?: string;
  note?: string;
}

export interface UkPostgraduateRule {
  masters_competitive: { uk: string; cgpa: string };
  masters_standard: { uk: string; cgpa: string };
  phd: { needs: string; cgpa: string };
  english: string;
  classification_to_cgpa: Record<string, string>;
}

export interface UkEntryRules {
  foundation_route: UkFoundationRoute;
  /** Keyed by qualification name, e.g. 'A-Level', 'STPM', 'IBDP', 'UEC', 'SACE/AUSMAT'. */
  direct_degree: Record<string, UkRouteBar>;
  postgraduate: UkPostgraduateRule;
}

export interface UkScholarships {
  rule: string;
  russell_group_waiver: number;
  other_waiver_range: [number, number];
  applies_to: string;
  note: string;
}

export interface UkManifest {
  country: string;
  currency_primary: string;
  currency_secondary: string;
  fx_rate_simulation: number;
  data_version: string;
  fee_basis: string;
  fields_count: number;
  universities_count: number;
  routes: string[];
  files: Record<string, string>;
  note: string;
}

/**
 * Australia dataset types — a third, separate set of interfaces rather than reuse of the UK
 * shapes above, since the underlying data genuinely differs: `direct_degree` is keyed by named
 * routes plus a sibling `english` string (not a uniform `Record<string, UkRouteBar>`), and
 * `postgraduate` splits Go8 vs other-university bars rather than a competitive/standard split.
 * See src/pathway-data/au/*.json and src/graph/auPathwayData.ts.
 */

export interface AuUniversity {
  name: string;
  group: string;
  fee_tier: string;
  go8: boolean;
  sector: string;
  scholarship_policy: string;
  campuses?: CampusLocation[];
  rankings?: UniversityRankings;
}

export interface AuField {
  id: string;
  name: string;
  regulated: boolean;
}

/** One field's offering at one university. `offered:false` rows keep only `offered`/`group`. */
export interface AuFeeEntry {
  offered: boolean;
  group?: string;
  annual_aud?: number;
  total_aud?: number;
  total_rm?: number;
  scholarship_pct?: number;
  net_total_rm?: number;
  programme?: string;
}

/** field id -> university name -> that field's offering at that university. */
export type AuFeesMatrix = Record<string, Record<string, AuFeeEntry>>;

/** Australian Foundation Year — one product per university, not per field. */
export interface AuFoundationEntry {
  offered: boolean;
  annual_aud?: number;
  total_aud?: number;
  total_rm?: number;
  scholarship_pct?: number;
  net_total_rm?: number;
}

export type AuFoundationMatrix = Record<string, AuFoundationEntry>;

/** Master's/PhD fees — also one product per university, not per field. No `masters_total_aud`
 * (Master's duration isn't derivable from this data, same gap the UK dataset has). */
export interface AuPostgraduateEntry {
  masters_annual_aud: number;
  masters_total_rm: number;
  masters_scholarship_pct: number;
  masters_net_rm: number;
  phd_annual_aud: number;
  phd_total_aud: number;
  phd_total_rm: number;
}

export type AuPostgraduateMatrix = Record<string, AuPostgraduateEntry>;

/** A grade bar for one pre-U qualification route into an AU degree. */
export interface AuRouteBar {
  typical: string;
  competitive?: string;
  note?: string;
}

/** `direct_degree` is a fixed set of named routes plus a sibling `english` string — not a
 * uniform map, unlike the UK dataset's `Record<string, UkRouteBar>`. */
export interface AuDirectDegreeRules {
  'A-Level': AuRouteBar;
  STPM: AuRouteBar;
  'SACE/AUSMAT': AuRouteBar;
  UEC: AuRouteBar;
  IBDP: AuRouteBar;
  Malaysian_Diploma: AuRouteBar;
  english: string;
}

export interface AuFoundationRoute {
  from: string[];
  SPM: string;
  IGCSE: string;
  IB_MYP: string;
  english: string;
  progression?: string;
  providers?: string[];
  note?: string;
}

export interface AuPostgraduateRule {
  masters_go8: { req: string; cgpa: string };
  masters_other: { req: string; cgpa: string };
  phd: { needs: string; cgpa: string; funding?: string };
  graduate_entry: { medicine: string; jd_law: string; note?: string };
  english: string;
  honours_to_cgpa: Record<string, string>;
}

export interface AuEntryRules {
  foundation_route: AuFoundationRoute;
  direct_degree: AuDirectDegreeRules;
  postgraduate: AuPostgraduateRule;
}

export interface AuScholarships {
  rule: string;
  go8_waiver_range: [number, number];
  other_waiver_range: [number, number];
  applies_to: string;
  note: string;
}

export interface AuManifest {
  country: string;
  currency_primary: string;
  currency_secondary: string;
  fx_rate_simulation: number;
  data_version: string;
  fee_basis: string;
  fields_count: number;
  universities_count: number;
  scholarship_rule: string;
  routes: string[];
  notable?: string;
  files: Record<string, string>;
  note: string;
}
