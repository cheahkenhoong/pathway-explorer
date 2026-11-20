import type { Edge, GraphNode } from '../../../types/graph';

/**
 * Accounting's professional/career chain — the degree itself is generated from fees.json by
 * graph/generateFieldGraph.ts; this file adds the post-degree MIA registration step and the
 * unregistered "Accounts Executive" alternative.
 */
export const accountingNodes: GraphNode[] = [
  {
    id: 'reg-accountant',
    type: 'professional_requirement',
    name: 'Chartered Accountant Registration (MIA)',
    description: 'Relevant working experience and membership examinations before registration as a Chartered Accountant.',
    duration: { minMonths: 12, maxMonths: 12 },
    registrationBody: 'Malaysian Institute of Accountants (MIA)',
    countryOrigin: 'MY',
    countryDestination: 'MY',
    field: 'accounting',
  },
  {
    id: 'career-chartered-accountant',
    type: 'career',
    name: 'Chartered Accountant',
    careerSummary: 'Provides audit, tax, and financial advisory services under full professional registration.',
    postgraduateRequired: false,
    countryOrigin: 'MY',
    countryDestination: 'MY',
    field: 'accounting',
  },
  {
    id: 'career-accounts-executive',
    type: 'career',
    name: 'Accounts Executive',
    careerSummary: 'Handles day-to-day bookkeeping, accounts payable/receivable, and financial reporting support.',
    postgraduateRequired: false,
    countryOrigin: 'MY',
    countryDestination: 'MY',
    field: 'accounting',
  },
];

export const accountingEdges: Edge[] = [
  { id: 'e-accounting-reg', from: 'degree-accounting', to: 'reg-accountant', kind: 'REQUIRED', validity: 'VALID' },
  { id: 'e-reg-accountant-career', from: 'reg-accountant', to: 'career-chartered-accountant', kind: 'REQUIRED', validity: 'VALID' },
  { id: 'e-accounting-executive-career', from: 'degree-accounting', to: 'career-accounts-executive', kind: 'OPTIONAL', validity: 'VALID' },
];
