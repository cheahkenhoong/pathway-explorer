import type { GraphNode } from '../types/graph';
import type { SpecialScholarship } from '../types/scholarship';
import { specialScholarships } from '../data/specialScholarships';

export type ScholarshipStage = 'foundation' | 'diploma' | 'preu' | 'degree';

/** The generic (non-field-scoped) Pre-U route ids — an independent literal copy, per house
 * convention of keeping graph-generation/display id lists uncoupled from each other (see
 * generateUkFieldGraph.ts's identical rationale for its own copy of this set). */
const GENERIC_PREU_IDS = new Set(['a_level', 'ausmat', 'sace', 'cimp', 'mufy', 'ibdp', 'stpm', 'uec', 'matrikulasi']);

/** Which stage a graph node belongs to, for matching against SpecialScholarship.stages — null
 * for node types special scholarships never apply to (institutions, careers, secondary
 * qualifications, etc). Covers Degree nodes for every destination country (MY/UK/AU), since a
 * sports/community/promo scholarship isn't specific to one country's Degree track the way the
 * Malaysia-only merit-tier engine is. */
export function stageForGraphNode(node: GraphNode): ScholarshipStage | null {
  if (node.id.startsWith('foundation-')) return 'foundation';
  if (node.id.startsWith('diploma-')) return 'diploma';
  if (node.id.startsWith('degree-') || node.id.startsWith('uk-degree-') || node.id.startsWith('au-degree-')) return 'degree';
  if (GENERIC_PREU_IDS.has(node.id)) return 'preu';
  return null;
}

/** Special (non-results, non-institution-specific) scholarships offered at this node's stage —
 * always the same list for a given stage, never filtered by entered results or selected
 * institution (contrast scholarshipsForTreeNode in graph/scholarships.ts). */
export function specialScholarshipsForNode(node: GraphNode): SpecialScholarship[] {
  const stage = stageForGraphNode(node);
  if (!stage) return [];
  return specialScholarships.filter((s) => s.stages.includes(stage));
}
