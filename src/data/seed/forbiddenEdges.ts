import type { Edge } from '../../types/graph';

/**
 * Explicit forbidden transitions (spec §7). These are never offered as "Add next step"
 * options — they exist so validity is a data fact, not an ad-hoc UI filter, and so a future
 * "why not?" affordance has a reason to show. The generated field graph (32 fields x 26
 * institutions) never creates a direct SPM→Degree or Diploma→Master edge in the first place,
 * so these are documentation of the rule rather than a runtime block — see graph/
 * generateFieldGraph.ts's Foundation/Diploma/STPM/A-Level → Degree wiring.
 */
export const forbiddenEdges: Edge[] = [
  {
    id: 'f-spm-degree-psychology',
    from: 'spm',
    to: 'degree-psychology',
    kind: 'OPTIONAL',
    validity: 'FORBIDDEN',
    invalidReason:
      'SPM alone does not meet direct-entry requirements for a Bachelor’s degree — an intermediate pre-university, foundation, or diploma qualification is required first.',
  },
  {
    id: 'f-diploma-masterclin',
    from: 'diploma-psychology',
    to: 'master-clinical-psych',
    kind: 'OPTIONAL',
    validity: 'FORBIDDEN',
    invalidReason:
      'A Diploma cannot articulate directly into a Master’s programme — a recognised Bachelor’s degree is required first.',
  },
  {
    id: 'f-spm-degree-medicine',
    from: 'spm',
    to: 'degree-medicine',
    kind: 'OPTIONAL',
    validity: 'FORBIDDEN',
    invalidReason: 'SPM alone does not meet direct-entry requirements for Medicine — STPM, Matriculation, or an accredited pre-medical Foundation is required first.',
  },
  {
    id: 'f-spm-degree-law',
    from: 'spm',
    to: 'degree-law',
    kind: 'OPTIONAL',
    validity: 'FORBIDDEN',
    invalidReason: 'SPM alone does not meet direct-entry requirements for Law — an intermediate pre-university qualification is required first.',
  },
  {
    id: 'f-spm-degree-engineering',
    from: 'spm',
    to: 'degree-engineering',
    kind: 'OPTIONAL',
    validity: 'FORBIDDEN',
    invalidReason: 'SPM alone does not meet direct-entry requirements for Engineering — an intermediate pre-university qualification is required first.',
  },
  {
    id: 'f-spm-degree-architecture',
    from: 'spm',
    to: 'degree-architecture',
    kind: 'OPTIONAL',
    validity: 'FORBIDDEN',
    invalidReason: 'SPM alone does not meet direct-entry requirements for Architecture — an intermediate pre-university qualification is required first.',
  },
  {
    id: 'f-spm-degree-accounting',
    from: 'spm',
    to: 'degree-accounting',
    kind: 'OPTIONAL',
    validity: 'FORBIDDEN',
    invalidReason: 'SPM alone does not meet direct-entry requirements for Accounting — an intermediate pre-university qualification is required first.',
  },
  {
    id: 'f-diploma-degree-medicine',
    from: 'diploma-medicine',
    to: 'degree-medicine',
    kind: 'OPTIONAL',
    validity: 'FORBIDDEN',
    invalidReason:
      'A Diploma does not meet direct-entry requirements for Medicine — STPM, Matriculation, or an accredited pre-medical Foundation is required first.',
  },
];
