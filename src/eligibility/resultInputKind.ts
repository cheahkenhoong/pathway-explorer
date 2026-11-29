import type { AggregateResultKind } from '../types/eligibility';
import {
  ALEVEL_SUBJECTS,
  AUSMAT_SUBJECTS,
  CIMP_SUBJECTS,
  IBDP_SUBJECTS,
  IGCSE_SUBJECTS,
  MUFY_SUBJECTS,
  MYP_SUBJECTS,
  SACE_SUBJECTS,
  STPM_SUBJECTS,
  SUBJECTS,
  UEC_SUBJECTS,
} from '../data/subjects';

export type ResultInputKind = 'subjects' | 'none' | AggregateResultKind;

/** Qualifications graded as a single aggregate number rather than per-subject letter grades.
 * A-Level is deliberately excluded — its band is derived from subject grades, and entry_rules'
 * required_subjects checks (Maths, Physics, ...) need named subjects to check against anyway.
 * IB MYP is graded 1-7 per subject with a /56 total (scholarships.json's high_school_quals["IB
 * MYP"].scale: "MYP total /56; per-subject >=4") — its aggregate total is the headline figure,
 * but (like STPM/Foundation's CGPA) it ALSO gets an optional per-subject list underneath, since
 * gated fields check specific MYP subjects the same way they do for SPM/IGCSE (see
 * engines/eligibility.ts's checkMypFloor and ResultsEditor.tsx). */
const EXACT_KIND: Record<string, ResultInputKind> = {
  stpm: 'cgpa',
  matrikulasi: 'cgpa',
  ibdp: 'points',
  ausmat: 'atar',
  sace: 'atar',
  cimp: 'percent',
  mufy: 'percent',
  ibmyp: 'myp_points',
};

/** A UK/AU Degree card's own results are never read by anything — eligibility always checks the
 * *parent* level's results (whatever preceded the Degree), never the Degree's own, since a
 * Bachelor's programme has a fixed curriculum rather than student-chosen subjects.
 *
 * Malaysia's Degree nodes are the one exception: a graduating CGPA is read by the Master's
 * merit-tier engine (graph/meritTier.ts's master- branch, per explicit user request), so
 * `degree-{field}` gets a CGPA input below instead of 'none'. */
function isNonMyDegreeNode(graphNodeId: string): boolean {
  return graphNodeId.startsWith('uk-degree-') || graphNodeId.startsWith('au-degree-');
}

export function resultInputKindFor(graphNodeId: string): ResultInputKind {
  if (isNonMyDegreeNode(graphNodeId)) return 'none';
  if (EXACT_KIND[graphNodeId]) return EXACT_KIND[graphNodeId];
  if (graphNodeId.startsWith('foundation-') || graphNodeId.startsWith('diploma-') || graphNodeId.startsWith('degree-')) return 'cgpa';
  // A Master's is graded as a CGPA too (asked for when a student starts from a Master's they are in).
  if (graphNodeId.startsWith('master-')) return 'cgpa';
  // A UK or Australian Foundation is judged against the same Foundation entry row as a Malaysian one ("Foundation CGPA
  // 2.00", see programmeNameForParent), so it takes a CGPA too. As subject grades it could never pass that row: the
  // degree after it showed INELIGIBLE for any grade, and a sample result saved nothing at all (2026-11-18).
  if (graphNodeId.startsWith('uk-foundation-') || graphNodeId.startsWith('au-foundation-')) return 'cgpa';
  return 'subjects';
}

/** Generic fallback grade letters for any qualification not given its own scale below. */
export const DEFAULT_SUBJECT_GRADES = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D', 'E', 'F'];

/** Cambridge A-Level's real per-subject scale (03_Qualification_Scoring in the research
 * workbook: "A*, A, B, C, D, E, U") — replaces the generic DEFAULT_SUBJECT_GRADES fallback A-Level
 * used to reuse, which had no source and didn't match Cambridge's actual grading. */
export const ALEVEL_SUBJECT_GRADES = ['A*', 'A', 'B', 'C', 'D', 'E', 'U'];

/** Malaysia's 2023-revamped SPM scale (scholarships.json's high_school_quals.SPM.scale: "A+/A/A-
 * counted as A") — 10 bands, no B-/C-, and the lowest grade is G (SPM has never used an F). */
export const SPM_SUBJECT_GRADES = ['A+', 'A', 'A-', 'B+', 'B', 'C+', 'C', 'D', 'E', 'G'];

/** Cambridge IGCSE's real scale (03_Qualification_Scoring / this session's subjects-and-
 * scoring workbook: "A*, A, B, C, D, E, F, G, U (Ungraded)") — no +/- variants at all, unlike SPM. */
export const CAMBRIDGE_SUBJECT_GRADES = ['A*', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'U'];

/** UEC's real 9-band per-subject scale — distinct from every other qualification's letters,
 * so it can't reuse DEFAULT_SUBJECT_GRADES (see engines/grades.ts's UEC_GRADE_ORDER). Kept in
 * this letter-first order deliberately — the sourced eligibility-requirement text (e.g.
 * Medicine/UEC: "B4 each in Biology...") already uses it, and the subjects/scoring workbook's own
 * digit-first claim would put this out of sync with that already-ingested data (confirmed with
 * the user). */
export const UEC_SUBJECT_GRADES = ['A1', 'A2', 'B3', 'B4', 'B5', 'B6', 'C7', 'C8', 'F9'];

/** IB MYP's real per-subject achievement scale: 1 (lowest) .. 7 (highest) — see
 * engines/grades.ts's mypGradeRank. */
export const MYP_SUBJECT_GRADES = ['7', '6', '5', '4', '3', '2', '1'];

/** STPM's real scale (subjects-and-scoring workbook's 00_Scoring_Summary: "A, A-, B+, B, B-, C+,
 * C, C-, D+, D, F") — no A+ and no E, unlike SPM/DEFAULT_SUBJECT_GRADES's shape. */
export const STPM_SUBJECT_GRADES = ['A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'F'];

/** AUSMAT's best-effort per-subject scale — the source data says to store the exact WACE
 * transcript mark rather than force a letter (confirmed with the user as a known simplification;
 * a single flat A-E is used here rather than modelling WACE's real per-course-type variation). */
export const AUSMAT_SUBJECT_GRADES = ['A', 'B', 'C', 'D', 'E'];

/** SACE's own Stage 2 scale (the one that actually feeds ATAR/tertiary entry — Stage 1's simpler
 * A-E exists in the source but doesn't count toward university admission the way Stage 2 does). */
export const SACE_SUBJECT_GRADES = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'D-', 'E+', 'E', 'E-'];

export function subjectGradeOptionsFor(graphNodeId: string): string[] {
  if (graphNodeId === 'uec') return UEC_SUBJECT_GRADES;
  if (graphNodeId === 'spm') return SPM_SUBJECT_GRADES;
  if (graphNodeId === 'igcse') return CAMBRIDGE_SUBJECT_GRADES;
  // IBDP subjects are scored 1-7 per subject, same real scale as IB MYP.
  if (graphNodeId === 'ibmyp' || graphNodeId === 'ibdp') return MYP_SUBJECT_GRADES;
  if (graphNodeId === 'a_level') return ALEVEL_SUBJECT_GRADES;
  if (graphNodeId === 'stpm') return STPM_SUBJECT_GRADES;
  if (graphNodeId === 'ausmat') return AUSMAT_SUBJECT_GRADES;
  if (graphNodeId === 'sace') return SACE_SUBJECT_GRADES;
  return DEFAULT_SUBJECT_GRADES;
}

/** CIMP/MUFY subjects are scored 0-100% per course, not on a letter scale at all — the results
 * editor renders a numeric percent field instead of the grade `<select>` for these two. */
export function subjectGradeKindFor(graphNodeId: string): 'letter' | 'percent' {
  return graphNodeId === 'cimp' || graphNodeId === 'mufy' ? 'percent' : 'letter';
}

/** Which subject-name list to offer, per qualification — each sits on a different real
 * curriculum (see data/subjects.ts), so this can't be one shared list. */
export function subjectListFor(graphNodeId: string): string[] {
  if (graphNodeId === 'igcse') return IGCSE_SUBJECTS;
  if (graphNodeId === 'ibmyp') return MYP_SUBJECTS;
  if (graphNodeId === 'a_level') return ALEVEL_SUBJECTS;
  if (graphNodeId === 'ausmat') return AUSMAT_SUBJECTS;
  if (graphNodeId === 'sace') return SACE_SUBJECTS;
  if (graphNodeId === 'stpm') return STPM_SUBJECTS;
  if (graphNodeId === 'uec') return UEC_SUBJECTS;
  if (graphNodeId === 'ibdp') return IBDP_SUBJECTS;
  if (graphNodeId === 'cimp') return CIMP_SUBJECTS;
  if (graphNodeId === 'mufy') return MUFY_SUBJECTS;
  return SUBJECTS;
}

export const AGGREGATE_INPUT_CONFIG: Record<AggregateResultKind, { label: string; min: number; max: number; step: number }> = {
  cgpa: { label: 'CGPA', min: 0, max: 4, step: 0.01 },
  points: { label: 'IB points', min: 0, max: 45, step: 1 },
  atar: { label: 'ATAR', min: 0, max: 99.95, step: 0.05 },
  percent: { label: 'Average %', min: 0, max: 100, step: 0.1 },
  myp_points: { label: 'IB MYP total (out of 56)', min: 0, max: 56, step: 1 },
};
