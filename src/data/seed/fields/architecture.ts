import type { Edge, GraphNode } from '../../../types/graph';

/**
 * Architecture's professional/career chain — the degree itself is generated from fees.json by
 * graph/generateFieldGraph.ts; this file adds the post-degree LAM Part III step and the
 * unregistered "Architectural Assistant" alternative.
 */
export const architectureNodes: GraphNode[] = [
  {
    id: 'reg-architect',
    type: 'professional_requirement',
    name: 'Professional Architect Registration (Part III)',
    description: 'Logged practical experience and the Part III professional examination before registration.',
    duration: { minMonths: 24, maxMonths: 24 },
    registrationBody: 'Lembaga Arkitek Malaysia (LAM)',
    countryOrigin: 'MY',
    countryDestination: 'MY',
    field: 'architecture',
  },
  {
    id: 'career-architect',
    type: 'career',
    name: 'Architect',
    careerSummary: 'Designs buildings and oversees construction projects, holding full professional registration.',
    postgraduateRequired: false,
    countryOrigin: 'MY',
    countryDestination: 'MY',
    field: 'architecture',
  },
  {
    id: 'career-architectural-assistant',
    type: 'career',
    name: 'Architectural Assistant',
    careerSummary: 'Supports design and documentation work in an architecture practice while gaining experience.',
    postgraduateRequired: false,
    countryOrigin: 'MY',
    countryDestination: 'MY',
    field: 'architecture',
  },
];

export const architectureEdges: Edge[] = [
  { id: 'e-architecture-reg', from: 'degree-architecture', to: 'reg-architect', kind: 'REQUIRED', validity: 'VALID' },
  { id: 'e-reg-architect-career', from: 'reg-architect', to: 'career-architect', kind: 'REQUIRED', validity: 'VALID' },
  { id: 'e-architecture-assistant-career', from: 'degree-architecture', to: 'career-architectural-assistant', kind: 'OPTIONAL', validity: 'VALID' },
];
