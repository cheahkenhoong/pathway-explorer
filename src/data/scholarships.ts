import type { ScholarshipOpportunity } from '../types/scholarship';
import { countCreditsAtOrAbove, meetsMinGrade } from '../eligibility/engine';

/**
 * Indicative scholarship opportunities, researched at build time (JPA/MARA/Bank Negara/Yayasan
 * tiers). Each is evaluated against the results of whichever level immediately precedes the
 * node it funds — e.g. a pre-university scholarship checks SPM results; an undergraduate
 * scholarship checks pre-university results. Prototype / indicative — not an official offer.
 */
export const scholarshipOpportunities: ScholarshipOpportunity[] = [
  {
    id: 'sch-jpa-preu',
    name: 'JPA Scholarship (Program Khas Lepasan SPM)',
    nodeId: 'stpm',
    description: "JPA's SPM-leaver scholarship for pre-university study; typically needs 8–9 A+ at SPM.",
    indicativeAmountMYR: { min: 20000, max: 40000 },
    evaluate: (spmResults) => countCreditsAtOrAbove(spmResults, 'A+') >= 8,
  },
  {
    id: 'sch-mara-preu',
    name: 'MARA Scholarship',
    nodeId: 'stpm',
    description: "MARA pre-university scholarship (Bumiputera); typically needs 7 A+ at SPM.",
    indicativeAmountMYR: { min: 15000, max: 35000 },
    evaluate: (spmResults) => countCreditsAtOrAbove(spmResults, 'A+') >= 7,
  },
  {
    id: 'sch-bnm-preu',
    name: 'Bank Negara Malaysia Scholarship (Pre-University)',
    nodeId: 'foundation-psychology',
    description: "Bank Negara pre-university scholarship; typically needs 8 A/A+ at SPM.",
    indicativeAmountMYR: { min: 15000, max: 35000 },
    evaluate: (spmResults) => countCreditsAtOrAbove(spmResults, 'A') >= 8,
  },
  {
    id: 'sch-bnm-bachelor',
    name: 'Bank Negara Malaysia Scholarship (Undergraduate)',
    nodeId: 'degree-psychology',
    description: "Bank Negara undergraduate scholarship; typically needs strong pre-university results (proxy: 3+ subjects at A or better).",
    indicativeAmountMYR: { min: 60000, max: 120000 },
    evaluate: (precedingResults) => countCreditsAtOrAbove(precedingResults, 'A') >= 3,
  },
  {
    id: 'sch-ptptn-conversion',
    name: 'PTPTN Loan-to-Scholarship Conversion',
    nodeId: 'degree-psychology',
    description: "PTPTN converts part of your loan to a scholarship based on degree CGPA (proxy: 2+ subjects at A- or better at the preceding stage).",
    indicativeAmountMYR: { min: 5000, max: 15000 },
    evaluate: (precedingResults) => countCreditsAtOrAbove(precedingResults, 'A-') >= 2,
  },
  {
    id: 'sch-yayasan-medicine',
    name: 'Yayasan Scholarship (Medicine)',
    nodeId: 'degree-medicine',
    description: "Merit scholarship for medical degrees; typically needs excellent pre-university science results (Biology, Chemistry and Physics all A or better).",
    indicativeAmountMYR: { min: 150000, max: 300000 },
    evaluate: (precedingResults) =>
      meetsMinGrade(precedingResults, 'Biology', 'A') === true &&
      meetsMinGrade(precedingResults, 'Chemistry', 'A') === true &&
      meetsMinGrade(precedingResults, 'Physics', 'A') === true,
  },
];
