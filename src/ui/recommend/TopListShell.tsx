import type { ReactNode } from 'react';
import { WALL_GARDEN_EXEMPT_ATTR } from '../../hooks/useWallGarden';
import { ModalDoneFooter } from '../layout/ModalDoneFooter';

const WALL_GARDEN_EXEMPT_PROPS = { [WALL_GARDEN_EXEMPT_ATTR]: 'true' };

interface Props {
  title: string;
  onBack: () => void;
  onClose: () => void;
  children: ReactNode;
}

/** The modal frame shared by the listicle screens. */
export function TopListShell({ title, onBack, onClose, children }: Props) {
  return (
    <div className="modal-overlay" onClick={onClose} {...WALL_GARDEN_EXEMPT_PROPS}>
      <div className="modal-surface recommend-dashboard" onClick={(e) => e.stopPropagation()}>
        <div className="modal-surface__header">
          <span className="modal-surface__title">{title}</span>
          <button type="button" className="modal-surface__close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="modal-surface__body recommend-dashboard__body">
          <div className="recommend-dashboard__toolbar">
            <button type="button" className="entry-point-selector__back" onClick={onBack}>
              ← Back
            </button>
          </div>
          {children}
        </div>
      <ModalDoneFooter onClose={onClose} />
</div>
    </div>
  );
}
