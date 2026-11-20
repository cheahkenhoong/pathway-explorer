import type { Pathway } from '../types/pathway';
import type { ChainStep } from './resolveProviderInstitution';
import { getAncestorChain } from './summary';

/** The steps of the pathway ending at `leafTreeNodeId`, from the first card after the starting card down, in the shape
 * `addPathwayFromChain` places. A transfer card is not a step of its own: it belongs to the card before it, as that step's
 * `transfer`. The student's choices (university, custom university, course) travel with each step. */
export function chainStepsForLeaf(pathway: Pathway, leafTreeNodeId: string): ChainStep[] {
  const steps: ChainStep[] = [];
  for (const node of getAncestorChain(pathway, leafTreeNodeId)) {
    if (node.parentId === null) continue;
    if (node.transfer) {
      const previous = steps[steps.length - 1];
      if (previous) {
        previous.transfer = {
          targetInstitutionId: node.transfer.targetInstitutionId,
          targetCountry: node.transfer.targetCountry,
          yearsAbroad: node.transfer.yearsAbroad,
        };
      }
      continue;
    }
    steps.push({
      graphNodeId: node.graphNodeId,
      institution: node.customInstitutionName
        ? { kind: 'custom', name: node.customInstitutionName }
        : node.selectedInstitutionId
          ? { kind: 'real', instId: node.selectedInstitutionId }
          : { kind: 'none' },
      ...(node.selectedCourseId ? { courseId: node.selectedCourseId } : {}),
    });
  }
  return steps;
}

/** Event the counsellor canvas's "+ For Student" button sends to the student's canvas — a plain DOM CustomEvent, like
 * scrollToCard.ts's, since the two workspaces keep separate pathways and neither can reach the other's state directly. The
 * listener (App.tsx's student PathwayExplorer) fills in `result` before dispatchEvent returns. */
export const ADD_COUNSELLOR_PATHWAY_EVENT = 'pathway-explorer:add-counsellor-pathway';

export interface AddCounsellorPathwayDetail {
  chain: ChainStep[];
  /** The graph node the counsellor's canvas starts from; the student's canvas must start from the same one. */
  rootGraphNodeId: string;
  result: { ok: boolean; reason?: string };
}

/** Sends a counsellor pathway to the student's canvas. Returns whether the student's canvas took it, and why not if it did not. */
export function sendPathwayToStudent(chain: ChainStep[], rootGraphNodeId: string): { ok: boolean; reason?: string } {
  const detail: AddCounsellorPathwayDetail = { chain, rootGraphNodeId, result: { ok: false, reason: "The student's canvas is not available." } };
  window.dispatchEvent(new CustomEvent<AddCounsellorPathwayDetail>(ADD_COUNSELLOR_PATHWAY_EVENT, { detail }));
  return detail.result;
}
