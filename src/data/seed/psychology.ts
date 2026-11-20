import type { Edge, GraphNode } from '../../types/graph';

/**
 * Psychology enrichment layer — SPM entry point, the SPM-blocked certificate bridge, and the
 * postgraduate/career richness that fees.json/entry_rules.json don't model (a flat 5-level
 * fee matrix has no concept of "Clinical Psychologist requires a Master's + registration, but
 * Counsellor/HR/Research don't"). Foundation/Diploma/Degree/Master nodes for Psychology itself,
 * their institution offerings, and Psychology's entry rules are generated from the real dataset
 * by graph/generateFieldGraph.ts — see data/seed/index.ts for how the two are merged.
 */
export const psychologyNodes: GraphNode[] = [
  {
    id: 'spm',
    type: 'qualification',
    name: 'SPM',
    description: 'Sijil Pelajaran Malaysia — Malaysia’s national secondary school exam.',
    countryOrigin: 'MY',
    countryDestination: 'MY',
  },
  {
    id: 'certificate-vocational',
    type: 'qualification',
    name: 'Certificate in Behavioural & Social Studies',
    description:
      'A 1-year open-entry vocational certificate. Remains available even when the SPM compulsory-pass rule blocks the mainstream Foundation/STPM/Diploma routes.',
    duration: { minMonths: 12, maxMonths: 12 },
    cost: { minMYR: 8000, maxMYR: 15000 },
    institutionCount: 15,
    scholarshipCount: 1,
    countryOrigin: 'MY',
    countryDestination: 'MY',
    field: 'psychology',
  },
  {
    id: 'master-clinical-psych',
    type: 'programme',
    name: 'Master of Clinical Psychology',
    description: 'A 2-year postgraduate programme with supervised clinical placements, required to practise as a clinical psychologist.',
    duration: { minMonths: 24, maxMonths: 24 },
    cost: { minMYR: 40000, maxMYR: 70000 },
    institutionCount: 14,
    scholarshipCount: 1,
    countryOrigin: 'MY',
    countryDestination: 'MY',
    field: 'psychology',
  },
  {
    id: 'reg-clinical-psych',
    type: 'professional_requirement',
    name: 'Clinical Psychologist Registration',
    description: 'Registration with the Malaysian Allied Health Professions Council (MAHPC), including supervised practice hours.',
    duration: { minMonths: 6, maxMonths: 12 },
    registrationBody: 'Malaysian Allied Health Professions Council (MAHPC)',
    countryOrigin: 'MY',
    countryDestination: 'MY',
    field: 'psychology',
  },
  {
    id: 'career-clinical-psychologist',
    type: 'career',
    name: 'Clinical Psychologist',
    careerSummary: 'Assesses and treats mental health conditions using evidence-based psychological therapies, usually in clinical or hospital settings.',
    postgraduateRequired: true,
    countryOrigin: 'MY',
    countryDestination: 'MY',
    field: 'psychology',
  },
  {
    id: 'reg-counsellor',
    type: 'professional_requirement',
    name: 'Registered Counsellor',
    description: 'Registration with Lembaga Kaunselor Malaysia (Board of Counsellors Malaysia), including supervised practicum hours.',
    duration: { minMonths: 3, maxMonths: 9 },
    registrationBody: 'Lembaga Kaunselor Malaysia',
    countryOrigin: 'MY',
    countryDestination: 'MY',
    field: 'psychology',
  },
  {
    id: 'career-counsellor',
    type: 'career',
    name: 'Counsellor',
    careerSummary: 'Supports individuals through personal, educational, or career challenges via one-on-one or group counselling.',
    postgraduateRequired: false,
    countryOrigin: 'MY',
    countryDestination: 'MY',
    field: 'psychology',
  },
  {
    id: 'career-hr-executive',
    type: 'career',
    name: 'HR Executive',
    careerSummary: 'Applies an understanding of human behaviour to recruitment, employee relations, and workplace policy.',
    postgraduateRequired: false,
    countryOrigin: 'MY',
    countryDestination: 'MY',
    field: 'psychology',
  },
  {
    id: 'career-research-assistant',
    type: 'career',
    name: 'Research Assistant',
    careerSummary: 'Supports academic or applied psychology research — data collection, literature review, and analysis.',
    postgraduateRequired: false,
    countryOrigin: 'MY',
    countryDestination: 'MY',
    field: 'psychology',
  },
];

export const psychologyEdges: Edge[] = [
  // Always-open bridge: available even to students blocked from the mainstream Foundation/
  // STPM/Diploma routes by the SPM compulsory Bahasa Melayu / Sejarah pass rule.
  { id: 'e-spm-certificate', from: 'spm', to: 'certificate-vocational', kind: 'OPTIONAL', validity: 'VALID' },
  { id: 'e-certificate-diploma', from: 'certificate-vocational', to: 'diploma-psychology', kind: 'OPTIONAL', validity: 'VALID' },

  // Clinical Psychologist requires going all the way through a Master's + registration (spec §9).
  { id: 'e-degree-masterclin', from: 'degree-psychology', to: 'master-clinical-psych', kind: 'REQUIRED', validity: 'VALID' },
  { id: 'e-masterclin-reg', from: 'master-clinical-psych', to: 'reg-clinical-psych', kind: 'REQUIRED', validity: 'VALID' },
  { id: 'e-reg-career-clinpsych', from: 'reg-clinical-psych', to: 'career-clinical-psychologist', kind: 'REQUIRED', validity: 'VALID' },

  // Counsellor is a Bachelor's-only alternative route (no Master's needed, but registration is required once chosen).
  { id: 'e-degree-regcounsellor', from: 'degree-psychology', to: 'reg-counsellor', kind: 'OPTIONAL', validity: 'VALID' },
  { id: 'e-regcounsellor-career', from: 'reg-counsellor', to: 'career-counsellor', kind: 'REQUIRED', validity: 'VALID' },

  // Other Bachelor's-only career options, no further study required.
  { id: 'e-degree-hr', from: 'degree-psychology', to: 'career-hr-executive', kind: 'OPTIONAL', validity: 'VALID' },
  { id: 'e-degree-research', from: 'degree-psychology', to: 'career-research-assistant', kind: 'OPTIONAL', validity: 'VALID' },
];

/** The Master of Clinical Psychology is hand-authored above, so it has no institution offerings of its own. The dataset
 * lists the universities running a psychology Master's (generic node `master-psychology`); this lends those to the clinical
 * Master's so "1. Choose Uni & Course" has a list. Fees come from the dataset row, the 2-year duration from the clinical
 * programme itself (the dataset's "1–2 yr" lower bound would understate it), and the course name carries "(approx.)" like
 * the other assumed names in the dataset: the dataset doesn't say which of these universities run the clinical strand. */
export function clinicalPsychologyOfferingEdges(generatedEdges: Edge[]): Edge[] {
  return generatedEdges
    .filter((e) => e.from === 'master-psychology' && e.to.startsWith('inst-'))
    .map((e) => ({
      ...e,
      id: e.id.replace('e-master-psychology-', 'e-master-clinical-psych-'),
      from: 'master-clinical-psych',
      offeringDurationMonths: 24,
      offeringCourseName: 'Master of Clinical Psychology (approx.)',
    }));
}
