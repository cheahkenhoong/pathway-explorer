import type { AcademicResult } from '../types/eligibility';
import { meetsMinGrade } from './engine';

export interface SpmGateResult {
  blocked: boolean;
  unknown: boolean;
}

/**
 * The one compulsory-progression rule modelled in this prototype: SPM candidates must pass
 * Bahasa Melayu and Sejarah to receive the SPM certificate at all, and STPM entry additionally
 * requires a credit (not just a pass) in Bahasa Melayu. Failing either blocks the mainstream
 * Foundation/STPM/Diploma routes — only open-entry certificate/vocational routes remain.
 */
export function checkSpmCompulsorySubjects(
  spmResults: AcademicResult[],
  { requireBmCredit = false }: { requireBmCredit?: boolean } = {},
): SpmGateResult {
  const bmOk = meetsMinGrade(spmResults, 'Bahasa Melayu', requireBmCredit ? 'C' : 'E');
  const sejarahOk = meetsMinGrade(spmResults, 'Sejarah', 'E');

  if (bmOk === null || sejarahOk === null) {
    return { unknown: true, blocked: false };
  }
  return { unknown: false, blocked: !bmOk || !sejarahOk };
}
