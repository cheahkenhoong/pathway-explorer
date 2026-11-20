import type { Edge, GraphNode } from '../../../types/graph';

/**
 * Engineering's professional/career chain — the degree itself is generated from fees.json by
 * graph/generateFieldGraph.ts; this file adds the post-degree BEM registration step and the
 * unregistered "Graduate Engineer" alternative.
 */
export const engineeringNodes: GraphNode[] = [
  {
    id: 'reg-engineer',
    type: 'professional_requirement',
    name: 'Professional Engineer Registration (BEM)',
    description: 'Supervised working experience and a professional interview before registration as a Professional Engineer.',
    duration: { minMonths: 36, maxMonths: 36 },
    registrationBody: 'Board of Engineers Malaysia (BEM)',
    countryOrigin: 'MY',
    countryDestination: 'MY',
    field: 'engineering',
  },
  {
    id: 'career-professional-engineer',
    type: 'career',
    name: 'Professional Engineer',
    careerSummary: 'Leads and signs off on engineering work, holding full professional registration.',
    postgraduateRequired: false,
    countryOrigin: 'MY',
    countryDestination: 'MY',
    field: 'engineering',
  },
  {
    id: 'career-graduate-engineer',
    type: 'career',
    name: 'Graduate Engineer',
    careerSummary: 'Works under supervision on engineering projects while accumulating experience toward full registration.',
    postgraduateRequired: false,
    countryOrigin: 'MY',
    countryDestination: 'MY',
    field: 'engineering',
  },
];

export const engineeringEdges: Edge[] = [
  { id: 'e-engineering-reg', from: 'degree-engineering', to: 'reg-engineer', kind: 'REQUIRED', validity: 'VALID' },
  { id: 'e-reg-engineer-career', from: 'reg-engineer', to: 'career-professional-engineer', kind: 'REQUIRED', validity: 'VALID' },
  { id: 'e-engineering-grad-career', from: 'degree-engineering', to: 'career-graduate-engineer', kind: 'OPTIONAL', validity: 'VALID' },
];
