import type { Pathway } from '../types/pathway';

/**
 * What taking a stage's ✕ would remove, so the card can ask first when it is more than one stage:
 * 'later-stages' when stages after it go too, 'stage' when only this one stage goes. A pathway's first card is no different: its ✕ clears
 * the pathway's stages but keeps the (now empty) pathway, back at the starting card (see `removeStage`).
 */
export function removeImpact(pathway: Pathway, treeNodeId: string): { kind: 'later-stages' | 'stage' } {
  const node = pathway.nodes[treeNodeId];
  return { kind: node && node.childrenIds.length > 0 ? 'later-stages' : 'stage' };
}
