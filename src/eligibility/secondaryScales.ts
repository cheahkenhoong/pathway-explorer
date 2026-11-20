/**
 * The three secondary-school qualifications a pathway can start from (SPM, IGCSE, IB MYP) are treated alike for entry
 * checks: a compulsory Bahasa Melayu + Sejarah pass, then a credit floor. Each has its own grade scale, so this holds
 * the per-qualification facts the checks need.
 */
import { letterGradeRank, mypGradeRank } from '../engines/grades';

export type SecondaryId = 'spm' | 'igcse' | 'ibmyp';

export const SECONDARY_LABEL: Record<SecondaryId, string> = { spm: 'SPM', igcse: 'IGCSE', ibmyp: 'IB MYP' };

export function isSecondaryId(id: string | null | undefined): id is SecondaryId {
  return id === 'spm' || id === 'igcse' || id === 'ibmyp';
}

export interface SecondaryScale {
  /** Position on the qualification's own scale (higher is better, -1 when the token is not on it). */
  rank: (grade: string) => number;
  /** The lowest grade that is a pass. */
  passGrade: string;
  /** The lowest grade that counts as a credit. */
  creditGrade: string;
}

/**
 * Credit means grade C or above on SPM and IGCSE (the same bar by the app's existing assumed-grade table), and grade 4
 * or above on IB MYP (this dataset's documented per-subject floor). A pass is the lowest passing grade on each scale:
 * SPM E, IGCSE G, IB MYP 3.
 */
export const SECONDARY_SCALE: Record<SecondaryId, SecondaryScale> = {
  spm: { rank: letterGradeRank, passGrade: 'E', creditGrade: 'C' },
  igcse: { rank: letterGradeRank, passGrade: 'G', creditGrade: 'C' },
  ibmyp: { rank: mypGradeRank, passGrade: '3', creditGrade: '4' },
};

/**
 * What stands in for Bahasa Melayu and Sejarah on each qualification: SPM has them by name, IGCSE offers Malay and
 * History, and IB MYP covers them through Language Acquisition and Individuals and Societies. `token` is matched with
 * matchesSubject (a substring match, so "Malay – First Language" satisfies "Malay"); `label` is what the checklist shows.
 */
export const BM_SEJARAH_SUBJECTS: Record<SecondaryId, { bm: { token: string; label: string }; sejarah: { token: string; label: string } }> = {
  spm: { bm: { token: 'Bahasa Melayu', label: 'Bahasa Melayu' }, sejarah: { token: 'Sejarah', label: 'Sejarah' } },
  igcse: { bm: { token: 'Malay', label: 'Bahasa Melayu (Malay)' }, sejarah: { token: 'History', label: 'Sejarah (History)' } },
  ibmyp: {
    bm: { token: 'Language Acquisition', label: 'Bahasa Melayu (Language Acquisition)' },
    sejarah: { token: 'Individuals and Societies', label: 'Sejarah (Individuals and Societies)' },
  },
};
