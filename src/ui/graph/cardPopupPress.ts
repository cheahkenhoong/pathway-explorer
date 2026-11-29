/** True for a pointer press inside a pop-up opened from a pathway card in "Your pathways" (the save box is drawn over the page),
 * so the summary stays open behind it. */
export function pressedInsideCardPopup(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('.modal-overlay') !== null;
}
