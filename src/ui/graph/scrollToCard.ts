/** Event name for openEntryRequirementPopup/EntryRequirementButton's own listener — a plain DOM
 * event rather than shared state, since each EntryRequirementButton instance owns its own
 * open/closed popup state locally and there's no store connecting sibling buttons on the same
 * card to reach into one another otherwise. */
export const OPEN_ENTRY_REQUIREMENT_EVENT = 'pathway-explorer:open-entry-requirement';

/** Opens a specific card's "Check Entry Requirements" popup — dispatched by the "fill in your X
 * results" link in the Fees & Scholarships popup (that's a sibling button on the same card, since
 * the prior qualification's results are entered right there in the Entry Requirement popup now,
 * not on a separate ancestor card); `EntryRequirementButton` listens for this on its own
 * `treeNodeId`. */
export function openEntryRequirementPopup(treeNodeId: string): void {
  window.dispatchEvent(new CustomEvent(OPEN_ENTRY_REQUIREMENT_EVENT, { detail: treeNodeId }));
}

/** Same sibling-button pattern as OPEN_ENTRY_REQUIREMENT_EVENT above, for "2. Choose Uni &
 * Course" — dispatched by ProgrammeInfoButton's CTA prompts ("choose a university" / "choose a
 * course") so a click there jumps straight into the picker instead of just naming what to do. */
export const OPEN_UNIVERSITIES_COURSES_EVENT = 'pathway-explorer:open-universities-courses';

export function openUniversitiesCoursesPopup(treeNodeId: string): void {
  window.dispatchEvent(new CustomEvent(OPEN_UNIVERSITIES_COURSES_EVENT, { detail: treeNodeId }));
}

/** Same sibling-button pattern again, for the "i" Programme Info popup — dispatched when the programme card itself is
 * clicked once a university/course has been chosen, so the card opens the same details the "i" icon does. */
export const OPEN_PROGRAMME_INFO_EVENT = 'pathway-explorer:open-programme-info';

export function openProgrammeInfoPopup(treeNodeId: string): void {
  window.dispatchEvent(new CustomEvent(OPEN_PROGRAMME_INFO_EVENT, { detail: treeNodeId }));
}

/** Same sibling-button pattern, for the pop-ups behind "3. See Fees & Scholarships" — dispatched by the links in the Cost
 * Summary so a deduction's name opens the box where it is set: the fees pop-up opens with that line's own box on top
 * (merit scheme, instant waivers, conditional waivers, other scholarships, PTPTN status). */
export const OPEN_FEES_SCHOLARSHIPS_EVENT = 'pathway-explorer:open-fees-scholarships';

export type FeesScholarshipsTarget = 'merit' | 'instantWaivers' | 'feeWaivers' | 'otherScholarships' | 'ptptn';

export function openFeesScholarshipsPopup(treeNodeId: string, target: FeesScholarshipsTarget): void {
  window.dispatchEvent(new CustomEvent(OPEN_FEES_SCHOLARSHIPS_EVENT, { detail: { treeNodeId, target } }));
}

/** What to do once the box a link opened is closed. The Cost Summary sets this just before it opens a card's box, and that
 * box takes it as it opens, so closing the box with Done (or the cross) brings the Cost Summary back. Cleared straight
 * after the dispatch, so a box nobody opened can never fire it later. */
let returnAfterPopup: (() => void) | null = null;

export function setReturnAfterPopup(fn: (() => void) | null): void {
  returnAfterPopup = fn;
}

export function takeReturnAfterPopup(): (() => void) | null {
  const fn = returnAfterPopup;
  returnAfterPopup = null;
  return fn;
}
