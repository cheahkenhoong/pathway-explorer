import type { GraphNode } from '../../types/graph';

/**
 * Alternative starting points equivalent to SPM (spec §1's "SPM, IGCSE, etc."). UEC is
 * deliberately NOT here — it's a pre-university-level qualification (Senior Middle 3, taken
 * after 6 years of Chinese independent school), equivalent to STPM/A-Level rather than to SPM,
 * so it's modelled as a generic pre-U route in graph/generateFieldGraph.ts instead.
 * Edges from these into every generated Foundation/Diploma node (and into STPM/A-Level/UEC/...)
 * are created by graph/generateFieldGraph.ts, which loops over ['spm','igcse','ibmyp']
 * for every field — see data/seed/index.ts. Only SPM carries the compulsory Bahasa Melayu/
 * Sejarah pass rule (eligibility/rules.secondary.ts); the others read as open entry.
 */
export const secondaryQualificationNodes: GraphNode[] = [
  {
    id: 'igcse',
    type: 'qualification',
    name: 'IGCSE',
    description: 'International General Certificate of Secondary Education, offered by international/private schools in Malaysia.',
    countryOrigin: 'MY',
    countryDestination: 'MY',
  },
  {
    id: 'ibmyp',
    type: 'qualification',
    name: 'IB MYP',
    description: 'International Baccalaureate Middle Years Programme, completed around age 16 at IB World Schools.',
    countryOrigin: 'MY',
    countryDestination: 'MY',
  },
];
