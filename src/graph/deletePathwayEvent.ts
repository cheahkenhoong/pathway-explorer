/**
 * Compare lists every pathway, so removing one from Compare means deleting the pathway itself. The Compare list is drawn outside the
 * canvas, so it asks the canvas to do it with this window event (the same pattern as graph/counsellorPathways.ts).
 */
export const DELETE_PATHWAY_EVENT = 'pathway-explorer:delete-pathway';

export interface DeletePathwayDetail {
  /** The top card of the pathway to delete (the child of the starting card). */
  pathwayTopId: string;
  workspace: 'student' | 'counsellor';
}

export function requestDeletePathway(detail: DeletePathwayDetail): void {
  window.dispatchEvent(new CustomEvent<DeletePathwayDetail>(DELETE_PATHWAY_EVENT, { detail }));
}
