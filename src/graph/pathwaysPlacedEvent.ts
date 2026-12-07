/** Sent when ticked pathways have just been added to the canvas, so any open "Add next stage" menu closes and the canvas is left clean. */
export const PATHWAYS_PLACED_EVENT = 'pathway-explorer:pathways-placed';

export function announcePathwaysPlaced(): void {
  window.dispatchEvent(new Event(PATHWAYS_PLACED_EVENT));
}
