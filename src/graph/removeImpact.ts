import type { Pathway } from '../types/pathway';
import { pathwayLabelFor } from './pathwayBranches';

/**
 * What taking a stage's ✕ would remove, so the card can ask first when it is more than one stage:
 * 'pathway' when the stage is the top of its pathway (the whole pathway goes), 'later-stages' when stages after it go too,
 * 'stage' when only this one stage goes (the last stage of a longer pathway).
 */
export function removeImpact(pathway: Pathway, treeNodeId: string): { kind: 'pathway' | 'later-stages' | 'stage'; pathwayName: string | null } {
  const node = pathway.nodes[treeNodeId];
  if (!node) return { kind: 'stage', pathwayName: null };
  if (node.parentId === pathway.rootId) return { kind: 'pathway', pathwayName: pathwayLabelFor(pathway, treeNodeId) };
  if (node.childrenIds.length > 0) return { kind: 'later-stages', pathwayName: null };
  return { kind: 'stage', pathwayName: null };
}
