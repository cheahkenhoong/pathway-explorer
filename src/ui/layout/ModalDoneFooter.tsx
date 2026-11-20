import type { ReactNode } from 'react';

/**
 * The footer every pop-up ends with: a Done button at the bottom right. It sits outside the scrolling body of the box, so
 * it stays in view however far the content is scrolled. Anything a box already had in its footer (a confirm button, a
 * note) goes in as children and stays to the left of Done.
 */
export function ModalDoneFooter({ onClose, className = '', children }: { onClose: () => void; className?: string; children?: ReactNode }) {
  return (
    <div className={`modal-surface__footer modal-done-footer${className ? ` ${className}` : ''}`}>
      {children && <div className="modal-done-footer__extra">{children}</div>}
      <button type="button" className="modal-done-footer__button" onClick={onClose}>
        Done
      </button>
    </div>
  );
}
