import { MobileSheet } from './MobileSheet';

const PLUS = (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);
const COPY = (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="8" y="8" width="12" height="12" rx="2" />
    <path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2" />
  </svg>
);

/** "Add a pathway": start clean, or copy the one on show with all its choices. */
export function AddPathwaySheet({
  copyLabel,
  canCopy,
  onNew,
  onCopy,
  onClose,
}: {
  copyLabel: string;
  canCopy: boolean;
  onNew: () => void;
  onCopy: () => void;
  onClose: () => void;
}) {
  return (
    <MobileSheet label="Add a pathway" onClose={onClose}>
      <div className="m-sheet__title">Add a pathway</div>
      <div className="m-sheet__sub">Start clean, or copy a pathway you&apos;ve already built and tweak it.</div>
      <div className="m-sheet__choices">
        <button type="button" className="m-choice m-choice--primary" onClick={onNew}>
          <span className="m-choice__icon">{PLUS}</span>
          <span>
            <span className="m-choice__name">Start a new empty pathway</span>
            <span className="m-choice__note">Build it from your starting point</span>
          </span>
        </button>
        {canCopy && (
          <button type="button" className="m-choice" onClick={onCopy}>
            <span className="m-choice__icon m-choice__icon--soft">{COPY}</span>
            <span>
              <span className="m-choice__name">{copyLabel}</span>
              <span className="m-choice__note">Keep all its choices and change what you like</span>
            </span>
          </button>
        )}
      </div>
    </MobileSheet>
  );
}

/** "Close Pathway N?": a destructive confirm, so the safe answer ("Keep it") is always one tap away. */
export function ClosePathwaySheet({ name, onConfirm, onClose }: { name: string; onConfirm: () => void; onClose: () => void }) {
  return (
    <MobileSheet label="Close this pathway" onClose={onClose}>
      <div className="m-sheet__title">Close {name}?</div>
      <div className="m-sheet__text">It will be removed from your canvas. Pathways you saved are kept in your saved list.</div>
      <button type="button" className="m-btn m-btn--danger" onClick={onConfirm}>
        Close pathway
      </button>
      <button type="button" className="m-btn m-btn--quiet" onClick={onClose}>
        Keep it
      </button>
    </MobileSheet>
  );
}
