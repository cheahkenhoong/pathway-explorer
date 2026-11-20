import { mypGradeRank, uecGradeRank } from '../engines/grades';

/** ASSUMPTION / placeholder — NOT sourced from the research workbook: the minimum per-subject
 * grade a required-subject leaf is assumed to need, per qualification node id. The workbook only
 * says which subjects must be taken, not at what grade, so this fills the gap for the entry-margin
 * labels (Comfortable / Just Meets). Tune or replace once real per-subject grade bars exist. */
export const ASSUMED_MIN_SUBJECT_GRADE: Record<string, string> = {
  spm: 'C',
  igcse: 'C',
  a_level: 'D',
  stpm: 'C',
  uec: 'B4',
  ibdp: '5',
  ibmyp: '4',
  ausmat: 'C',
  sace: 'C',
};

export function assumedMinGradeFor(qualificationId: string): string | null {
  return ASSUMED_MIN_SUBJECT_GRADE[qualificationId] ?? null;
}

/** Worst-to-best real grade order per qualification (each differs: SPM has no B-/C-, A-Level and
 * IGCSE have no +/-, STPM has D+ but no A+). SPM's 'F' is not a real band but the app's generic
 * fail token (and what hand-built fixtures use), so it ranks below G. */
const GRADE_ORDER: Record<string, string[]> = {
  spm: ['F', 'G', 'E', 'D', 'C', 'C+', 'B', 'B+', 'A-', 'A', 'A+'],
  igcse: ['U', 'G', 'F', 'E', 'D', 'C', 'B', 'A', 'A*'],
  a_level: ['U', 'E', 'D', 'C', 'B', 'A', 'A*'],
  stpm: ['F', 'D', 'D+', 'C-', 'C', 'C+', 'B-', 'B', 'B+', 'A-', 'A'],
  ausmat: ['E', 'D', 'C', 'B', 'A'],
  sace: ['E-', 'E', 'E+', 'D-', 'D', 'D+', 'C-', 'C', 'C+', 'B-', 'B', 'B+', 'A-', 'A', 'A+'],
};

/** Rank of `grade` on the qualification's own scale (higher = better); -1 when the qualification
 * has no per-subject letter scale here or the token isn't on it. */
export function gradeRankFor(qualificationId: string, grade: string): number {
  const token = grade.trim().toUpperCase();
  if (qualificationId === 'uec') return uecGradeRank(token);
  if (qualificationId === 'ibdp' || qualificationId === 'ibmyp') return mypGradeRank(token);
  return GRADE_ORDER[qualificationId]?.indexOf(token) ?? -1;
}
