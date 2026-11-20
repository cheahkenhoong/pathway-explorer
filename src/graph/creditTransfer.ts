import type { Pathway } from '../types/pathway';

/**
 * Whether moving to a new university needs the "credit transfer" notice: a degree, master's or PhD card (or a built transfer)
 * whose university is not the one the student studied at in the stage before. The new university decides whether it accepts
 * the credits, so a counsellor should check. Official twinning arrangements (credits agreed in advance) never trigger it.
 */

/** Degree, master's and PhD stages (local, UK and Australian), and the degree stages of the popular transfer pathways. */
export function isDegreeOrAbove(graphNodeId: string): boolean {
  return /^(uk-|au-)?(degree|master|phd)-/.test(graphNodeId) || /^transfer-.+-(local|award)$/.test(graphNodeId);
}

/** A university the student is (or will be) at: a listed one by id, or a typed-in one by name. */
export type UniKey = { kind: 'real' | 'custom'; key: string };

const sameUni = (a: UniKey, b: UniKey) => a.kind === b.kind && a.key.trim().toLowerCase() === b.key.trim().toLowerCase();

/** The university of the nearest earlier stage that has one (a built transfer counts as its target university). Null when none is chosen yet. */
export function priorUniversity(pathway: Pathway, parentTreeNodeId: string | null): UniKey | null {
  let id = parentTreeNodeId;
  while (id) {
    const node = pathway.nodes[id];
    if (!node) return null;
    if (node.transfer) return { kind: 'real', key: node.transfer.targetInstitutionId };
    if (node.selectedInstitutionId) return { kind: 'real', key: node.selectedInstitutionId };
    if (node.customInstitutionName) return { kind: 'custom', key: node.customInstitutionName };
    id = node.parentId;
  }
  return null;
}

/** True when a card for `graphNodeId` at `next` follows a stage at a different university. Nothing to say until both are known. */
export function needsCreditTransferNotice(pathway: Pathway, parentTreeNodeId: string | null, graphNodeId: string, next: UniKey | null): boolean {
  if (!next || !isDegreeOrAbove(graphNodeId)) return false;
  const prior = priorUniversity(pathway, parentTreeNodeId);
  return prior !== null && !sameUni(prior, next);
}
