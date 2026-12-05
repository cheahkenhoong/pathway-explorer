import type { PathwayTreeNode } from '../types/pathway';

/**
 * Whether the starting point is somewhere the student studies at an institution, so the canvas asks which one (or lets them stay generic):
 * the pre-university programmes (A-Level, IB Diploma, AUSMAT, SACE, CIMP, MUFY, Matrikulasi) and any Foundation, Diploma, Degree or
 * Master's. UEC and STPM are school-system curricula and SPM, IGCSE and IB MYP are secondary school, so none of those ask.
 * A local literal list (house convention): it must equal generateFieldGraph's pre-U ids minus UEC and STPM (checked in the test).
 */
export const PREU_ROOTS_THAT_ASK = ['a_level', 'ibdp', 'ausmat', 'sace', 'cimp', 'mufy', 'matrikulasi'];

export function rootAsksInstitution(graphNodeId: string): boolean {
  return PREU_ROOTS_THAT_ASK.includes(graphNodeId) || /^(foundation|diploma|degree|master)-/.test(graphNodeId);
}

/** 'none' = never asked here; 'ask' = waiting for the student's answer; 'chosen' = an institution was picked; 'generic' = they chose to stay generic. */
export type RootInstitutionState = 'none' | 'ask' | 'chosen' | 'generic';

/**
 * Where the starting card is in its "which institution?" question. A pathway that already has stages is never asked (older saves, or a
 * student who built one before this question existed); a starting point with no institutions to choose from is never asked either.
 */
export function rootInstitutionState(
  graphNodeId: string,
  institutionCount: number,
  node: Pick<PathwayTreeNode, 'selectedInstitutionId' | 'customInstitutionName' | 'institutionSkipped' | 'childrenIds'>,
): RootInstitutionState {
  if (!rootAsksInstitution(graphNodeId) || institutionCount === 0) return 'none';
  if (node.selectedInstitutionId || node.customInstitutionName) return 'chosen';
  if (node.institutionSkipped) return 'generic';
  return node.childrenIds.length > 0 ? 'generic' : 'ask';
}
