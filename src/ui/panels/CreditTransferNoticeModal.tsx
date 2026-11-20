import { useState } from 'react';
import { createPortal } from 'react-dom';
import { WALL_GARDEN_EXEMPT_ATTR } from '../../hooks/useWallGarden';
import { dismissCreditTransferNotice, useCreditTransferNotice } from '../../hooks/useCreditTransferNotice';

const WALL_GARDEN_EXEMPT_PROPS = { [WALL_GARDEN_EXEMPT_ATTR]: 'true' };

/** The short "credit transfer" heads-up shown when a stage moves to a different university from the one before it. */
export function CreditTransferNoticeModal() {
  const notice = useCreditTransferNotice();
  const [dontShow, setDontShow] = useState(false);
  if (!notice) return null;

  const close = () => {
    dismissCreditTransferNotice(dontShow);
    setDontShow(false);
  };

  return createPortal(
    <div className="modal-overlay" onClick={close} {...WALL_GARDEN_EXEMPT_PROPS}>
      <div className="modal-surface credit-transfer-notice" role="dialog" aria-label="Credit transfer" onClick={(e) => e.stopPropagation()}>
        <div className="modal-surface__header">
          <span className="modal-surface__title">🎓 Credit transfer</span>
          <button type="button" className="modal-surface__close" onClick={close} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="modal-surface__body credit-transfer-notice__body">
          {notice.from && notice.to && (
            <p className="credit-transfer-notice__move">
              <strong>{notice.from}</strong> <span aria-hidden="true">→</span> <strong>{notice.to}</strong>
            </p>
          )}
          <p className="credit-transfer-notice__lead">The new university decides whether to accept your credits, so this is not guaranteed.</p>
          <p className="credit-transfer-notice__ask">Let your Uni Enrol counsellor check it for you.</p>
          <label className="credit-transfer-notice__skip">
            <input type="checkbox" checked={dontShow} onChange={(e) => setDontShow(e.target.checked)} />
            Don't show this again
          </label>
        </div>
        <div className="modal-surface__footer">
          <button type="button" className="credit-transfer-notice__ok" onClick={close}>
            Got it
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
