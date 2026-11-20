/** The "[✓] to add" cue beside every "Add pathways to canvas" button: a miniature ticked checkbox, matching the ones on the pathway rows. */
export function TickToAddNote() {
  return (
    <span className="tick-to-add">
      <span className="tick-to-add__box" aria-hidden="true">
        <svg viewBox="0 0 12 12" width="11" height="11" focusable="false">
          <path d="M2.2 6.4 4.9 9 9.8 3.2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span>
        <span className="sr-only">Tick pathways </span>to add
      </span>
    </span>
  );
}
