import { createPortal } from 'react-dom';
import type { ReactNode } from 'react';

/**
 * A bottom sheet in the mobile mock-up's style: a scrim (tap to close), a white sheet with a grab handle, and the content.
 * Portalled to <body> so a sticky or scrolling parent can never clip it. Used by the small confirm/choice sheets on the
 * journey screen (Add a pathway, Close a pathway); the larger pop-ups keep their own markup and are restyled in mobile.css.
 */
export function MobileSheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  return createPortal(
    <div className="m-sheet-overlay">
      <button type="button" className="m-sheet-overlay__scrim" aria-label="Close" onClick={onClose} />
      <div className="m-sheet" role="dialog" aria-label={label}>
        <div className="m-sheet__grab" aria-hidden="true" />
        {children}
      </div>
    </div>,
    document.body,
  );
}
