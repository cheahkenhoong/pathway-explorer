/**
 * What the starting-point box calls the school stages in the country the student is from (hand-reviewed wording; the choices behind each
 * stage are the same everywhere). "Secondary School" is "High School" where that is the everyday word, and the Pre-University examples are
 * the usual routes students from that country take.
 */
import type { PtptnOriginCountry } from '../engines/ptptn';

export interface SchoolStageTerms {
  secondary: string;
  preuExamples: string;
}

const TERMS: Record<PtptnOriginCountry, SchoolStageTerms> = {
  MY: { secondary: 'Secondary School', preuExamples: 'STPM, UEC, A-Level' },
  SG: { secondary: 'Secondary School', preuExamples: 'A-Level at Junior College, IB Diploma' },
  ID: { secondary: 'High School', preuExamples: 'A-Level, IB Diploma' },
  CN: { secondary: 'Middle School', preuExamples: 'Gaokao year, A-Level, IB Diploma' },
  IN: { secondary: 'High School', preuExamples: 'Class 12 (CBSE or ISC), A-Level, IB Diploma' },
  OTHER: { secondary: 'Secondary / High School', preuExamples: 'A-Level, IB Diploma' },
};

/** The terms for a country; Malaysia's until one is chosen. */
export function schoolStageTerms(country: PtptnOriginCountry | null): SchoolStageTerms {
  return TERMS[country ?? 'MY'];
}
