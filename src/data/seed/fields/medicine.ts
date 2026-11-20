import type { Edge, GraphNode } from '../../../types/graph';

/**
 * Medicine's professional/career chain — the degree itself (with its 26-institution fee
 * breakdown) is generated from fees.json by graph/generateFieldGraph.ts; this file adds the
 * post-degree registration step that a flat fee matrix doesn't model.
 */
export const medicineNodes: GraphNode[] = [
  {
    id: 'reg-medicine',
    type: 'professional_requirement',
    name: 'Full Registration (MMC)',
    description: 'Two-year housemanship followed by full registration with the Malaysian Medical Council.',
    duration: { minMonths: 24, maxMonths: 24 },
    registrationBody: 'Malaysian Medical Council (MMC)',
    countryOrigin: 'MY',
    countryDestination: 'MY',
    field: 'medicine',
  },
  {
    id: 'career-doctor',
    type: 'career',
    name: 'Medical Doctor',
    careerSummary: 'Diagnoses and treats patients in clinical settings, hospitals, or general practice.',
    postgraduateRequired: false,
    countryOrigin: 'MY',
    countryDestination: 'MY',
    field: 'medicine',
  },
];

export const medicineEdges: Edge[] = [
  { id: 'e-medicine-reg', from: 'degree-medicine', to: 'reg-medicine', kind: 'REQUIRED', validity: 'VALID' },
  { id: 'e-reg-medicine-career', from: 'reg-medicine', to: 'career-doctor', kind: 'REQUIRED', validity: 'VALID' },
];
