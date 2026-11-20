import type { Edge, GraphNode } from '../../../types/graph';

/**
 * ACCA (Association of Chartered Certified Accountants) — a professional qualification, not a
 * Foundation/Diploma/Degree/Master's ladder, so unlike every other field it isn't touched by
 * graph/generateFieldGraph.ts at all ('acca' has no fees.json entry, so the generator's main loop
 * skips it via its `if (!fieldFees) continue` check). Instead this file hand-authors three
 * entry-point nodes — direct entry (13 exam papers, no exemptions), Diploma-in-Accounting entry
 * (Applied Knowledge's 3 papers exempted), and Degree-in-Accounting entry (up to 9 papers
 * exempted, often leaving just the 4-paper Strategic Professional level) — reflecting how ACCA's
 * exam-exemption system actually works, per ACCA Global's published exemption rules. All three
 * converge on the same post-exam Practical Experience Requirement and membership career, mirroring
 * the reg-{field}/career-{field} pattern already used by fields/accounting.ts (MIA registration)
 * and psychology.ts (MAHPC/Lembaga Kaunselor registration). Indicative figures — institution cost/
 * duration are sourced from provider-published ranges (Sunway's own published range spans
 * RM10,295–RM72,592 across entry points), not exact confirmed tuition.
 */
export const accaNodes: GraphNode[] = [
  {
    id: 'acca-direct',
    type: 'programme',
    name: 'ACCA Qualification (Direct Entry)',
    description:
      'The full ACCA Qualification: 13 exams across Applied Knowledge, Applied Skills, and Strategic Professional, plus the Ethics and Professional Skills Module. No prior-study exemptions — the complete syllabus, typically 3–4 years alongside STPM/A-Level or Foundation results.',
    duration: { minMonths: 36, maxMonths: 42 },
    cost: { minMYR: 27500, maxMYR: 34500 },
    institutionCount: 4,
    scholarshipCount: 1,
    countryOrigin: 'MY',
    countryDestination: 'MY',
    field: 'acca',
  },
  {
    id: 'acca-diploma-entry',
    type: 'programme',
    name: 'ACCA Qualification (with Diploma Exemption)',
    description:
      'A relevant Diploma in Accounting typically exempts the 3 Applied Knowledge papers, leaving around 10 papers across Applied Skills, Strategic Professional, and the Ethics and Professional Skills Module — typically 2.5–3 years. Exemptions are assessed case-by-case by ACCA Global.',
    duration: { minMonths: 28, maxMonths: 32 },
    cost: { minMYR: 21000, maxMYR: 25800 },
    institutionCount: 4,
    scholarshipCount: 1,
    countryOrigin: 'MY',
    countryDestination: 'MY',
    field: 'acca',
  },
  {
    id: 'acca-degree-entry',
    type: 'programme',
    name: 'ACCA Qualification (with Degree Exemption)',
    description:
      'A recognised Accounting degree can exempt up to 9 papers (Applied Knowledge and most of Applied Skills), often leaving just the 4-paper Strategic Professional level plus the Ethics and Professional Skills Module — typically 1.5–2 years. Exemptions are assessed case-by-case by ACCA Global.',
    duration: { minMonths: 18, maxMonths: 22 },
    cost: { minMYR: 11000, maxMYR: 14800 },
    institutionCount: 4,
    scholarshipCount: 1,
    countryOrigin: 'MY',
    countryDestination: 'MY',
    field: 'acca',
  },
  {
    id: 'reg-acca-member',
    type: 'professional_requirement',
    name: 'ACCA Membership (Practical Experience Requirement)',
    description:
      '3 years of relevant, supervised work experience (the Practical Experience Requirement), tracked against ACCA’s Performance Objectives, alongside the Ethics and Professional Skills Module completed during study — required for full ACCA membership.',
    duration: { minMonths: 30, maxMonths: 36 },
    registrationBody: 'Association of Chartered Certified Accountants (ACCA)',
    countryOrigin: 'MY',
    countryDestination: 'MY',
    field: 'acca',
  },
  {
    id: 'career-chartered-certified-accountant',
    type: 'career',
    name: 'Chartered Certified Accountant (ACCA)',
    careerSummary: 'Provides audit, tax, advisory, and financial reporting services as a fully qualified ACCA member, recognised in over 180 countries.',
    postgraduateRequired: false,
    countryOrigin: 'MY',
    countryDestination: 'MY',
    field: 'acca',
  },
  {
    id: 'career-finance-analyst',
    type: 'career',
    name: 'Finance Analyst',
    careerSummary: 'Works in financial planning, reporting, or analysis roles using ACCA exam-passed technical knowledge, without completing full ACCA membership.',
    postgraduateRequired: false,
    countryOrigin: 'MY',
    countryDestination: 'MY',
    field: 'acca',
  },
];

/** inst-sunway/inst-taylors/inst-help/inst-uow already exist as global institution nodes, built
 * by generateFieldGraph.ts from pathway-data/universities.json — these are the only 4 Platinum
 * Approved Learning Partners already present in that dataset (Taylor's College, Sunway College,
 * HELP University, UOW Malaysia (KDU)); LSBF Malaysia has no existing institution node and isn't
 * added here to avoid inventing a whole new university profile just for this. */
function accaOfferingEdges(
  fromId: string,
  offerings: { uniId: string; durationMonths: number; costMYR: number; courseName: string }[],
): Edge[] {
  return offerings.map((o) => ({
    id: `e-${fromId}-inst-${o.uniId}`,
    from: fromId,
    to: `inst-${o.uniId}`,
    kind: 'OPTIONAL',
    validity: 'VALID',
    offeringDurationMonths: o.durationMonths,
    offeringCostMYR: o.costMYR,
    offeringCourseName: o.courseName,
  }));
}

export const accaEdges: Edge[] = [
  // Entry points — anyone with STPM/A-Level (any field) or a Foundation in Accounting can start
  // direct entry; Diploma/Degree in Accounting route into the exemption-adjusted variants instead.
  // SPM alone also reaches direct entry, via the real-world ACCA FIA (Foundation in Accountancy)
  // bridge — 5 SPM credits incl. Math/English is enough to start FIA, which itself exempts the
  // Applied Knowledge papers once complete, landing back on the same direct-entry papers/duration
  // this node already models. Not spelled out as its own node (kept in scope as a single bridge
  // edge, matching the level of detail this file already uses) — added specifically so the
  // Recommended Pathways dataset's Malaysia "Professional Certification" accounting records
  // (1-year entry-level cert straight off SPM, see graph/recommendedPathways.ts) have a real node
  // to resolve onto.
  { id: 'e-spm-acca-direct', from: 'spm', to: 'acca-direct', kind: 'OPTIONAL', validity: 'VALID' },
  { id: 'e-stpm-acca-direct', from: 'stpm', to: 'acca-direct', kind: 'OPTIONAL', validity: 'VALID' },
  { id: 'e-a_level-acca-direct', from: 'a_level', to: 'acca-direct', kind: 'OPTIONAL', validity: 'VALID' },
  { id: 'e-foundation-accounting-acca-direct', from: 'foundation-accounting', to: 'acca-direct', kind: 'OPTIONAL', validity: 'VALID' },
  { id: 'e-diploma-accounting-acca-diploma-entry', from: 'diploma-accounting', to: 'acca-diploma-entry', kind: 'OPTIONAL', validity: 'VALID' },
  { id: 'e-degree-accounting-acca-degree-entry', from: 'degree-accounting', to: 'acca-degree-entry', kind: 'OPTIONAL', validity: 'VALID' },

  ...accaOfferingEdges('acca-direct', [
    { uniId: 'sunway', durationMonths: 36, costMYR: 32000, courseName: 'ACCA Professional Qualification (Direct Entry) (approx.)' },
    { uniId: 'taylors', durationMonths: 40, costMYR: 34500, courseName: 'ACCA Accountancy Programme (Direct Entry) (approx.)' },
    { uniId: 'help', durationMonths: 36, costMYR: 29800, courseName: 'ACCA Qualification Programme (approx.)' },
    { uniId: 'uow', durationMonths: 42, costMYR: 27500, courseName: 'ACCA Professional Programme (approx.)' },
  ]),
  ...accaOfferingEdges('acca-diploma-entry', [
    { uniId: 'sunway', durationMonths: 28, costMYR: 24000, courseName: 'ACCA Professional Qualification (Diploma Exemption) (approx.)' },
    { uniId: 'taylors', durationMonths: 30, costMYR: 25800, courseName: 'ACCA Accountancy Programme (Diploma Exemption) (approx.)' },
    { uniId: 'help', durationMonths: 28, costMYR: 22500, courseName: 'ACCA Qualification Programme (Diploma Exemption) (approx.)' },
    { uniId: 'uow', durationMonths: 32, costMYR: 21000, courseName: 'ACCA Professional Programme (Diploma Exemption) (approx.)' },
  ]),
  ...accaOfferingEdges('acca-degree-entry', [
    { uniId: 'sunway', durationMonths: 18, costMYR: 13500, courseName: 'ACCA Professional Qualification (Degree Exemption) (approx.)' },
    { uniId: 'taylors', durationMonths: 20, costMYR: 14800, courseName: 'ACCA Accountancy Programme (Degree Exemption) (approx.)' },
    { uniId: 'help', durationMonths: 18, costMYR: 12200, courseName: 'ACCA Qualification Programme (Degree Exemption) (approx.)' },
    { uniId: 'uow', durationMonths: 22, costMYR: 11000, courseName: 'ACCA Professional Programme (Degree Exemption) (approx.)' },
  ]),

  // All three entry points converge on the same Practical Experience Requirement + membership —
  // the exemption path only changes how many exams you sit, not the post-exam membership process.
  { id: 'e-acca-direct-reg', from: 'acca-direct', to: 'reg-acca-member', kind: 'REQUIRED', validity: 'VALID' },
  { id: 'e-acca-diploma-entry-reg', from: 'acca-diploma-entry', to: 'reg-acca-member', kind: 'REQUIRED', validity: 'VALID' },
  { id: 'e-acca-degree-entry-reg', from: 'acca-degree-entry', to: 'reg-acca-member', kind: 'REQUIRED', validity: 'VALID' },
  { id: 'e-reg-acca-member-career', from: 'reg-acca-member', to: 'career-chartered-certified-accountant', kind: 'REQUIRED', validity: 'VALID' },

  // Passing the exams without full membership is still a real, employable outcome.
  { id: 'e-acca-direct-finance', from: 'acca-direct', to: 'career-finance-analyst', kind: 'OPTIONAL', validity: 'VALID' },
  { id: 'e-acca-diploma-entry-finance', from: 'acca-diploma-entry', to: 'career-finance-analyst', kind: 'OPTIONAL', validity: 'VALID' },
  { id: 'e-acca-degree-entry-finance', from: 'acca-degree-entry', to: 'career-finance-analyst', kind: 'OPTIONAL', validity: 'VALID' },
];
