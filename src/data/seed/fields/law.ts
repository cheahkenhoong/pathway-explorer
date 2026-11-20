import type { Edge, GraphNode } from '../../../types/graph';

/**
 * Law's professional/career chain — the degree itself is generated from fees.json by
 * graph/generateFieldGraph.ts; this file adds the post-degree chambering/Bar step.
 */
export const lawNodes: GraphNode[] = [
  {
    id: 'reg-law',
    type: 'professional_requirement',
    name: 'Chambering & Bar Admission',
    description: 'Nine months of chambering (pupillage) followed by admission to the Malaysian Bar.',
    duration: { minMonths: 9, maxMonths: 9 },
    registrationBody: 'Malaysian Bar',
    countryOrigin: 'MY',
    countryDestination: 'MY',
    field: 'law',
  },
  {
    id: 'career-lawyer',
    type: 'career',
    name: 'Lawyer (Advocate & Solicitor)',
    careerSummary: 'Represents and advises clients on legal matters in court or in legal practice.',
    postgraduateRequired: false,
    countryOrigin: 'MY',
    countryDestination: 'MY',
    field: 'law',
  },
];

export const lawEdges: Edge[] = [
  { id: 'e-law-reg', from: 'degree-law', to: 'reg-law', kind: 'REQUIRED', validity: 'VALID' },
  { id: 'e-reg-law-career', from: 'reg-law', to: 'career-lawyer', kind: 'REQUIRED', validity: 'VALID' },
];
