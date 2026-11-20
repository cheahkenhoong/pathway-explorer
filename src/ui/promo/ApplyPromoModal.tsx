import { useEffect, useState } from 'react';
import { ASSIGNED_COUNSELLOR, initialsOf } from '../../data/assignedCounsellor';
import { WALL_GARDEN_EXEMPT_ATTR } from '../../hooks/useWallGarden';

const WALL_GARDEN_EXEMPT_PROPS = { [WALL_GARDEN_EXEMPT_ATTR]: 'true' };
const PARTNER_LOGO_BASE = `${import.meta.env.BASE_URL}partners/`;

const FREE_SERVICES = [
  { icon: '🧑‍💼', label: 'Counsellor guidance' },
  { icon: '🏫', label: 'Campus visit booking' },
  { icon: '🛂', label: 'Visa application' },
  { icon: '🏠', label: 'Accommodation assistance' },
  { icon: '📝', label: 'University application' },
];

/** DEMO ONLY: a promotional pop-up for applying through Uni Enrol (GX Bank x Uni Enrol, RM100 deposit, the free
 * all-in-one services). Opened from the round demo button (ApplyPromoDemoButton); the CTA is not connected yet. */
export function ApplyPromoModal({ onClose }: { onClose: () => void }) {
  const [clicked, setClicked] = useState(false);
  const counsellor = ASSIGNED_COUNSELLOR;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-overlay" onClick={onClose} {...WALL_GARDEN_EXEMPT_PROPS}>
      <div className="apply-promo" role="dialog" aria-label="Apply with Uni Enrol" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="apply-promo__close" onClick={onClose} aria-label="Close">
          ✕
        </button>

        <div className="apply-promo__collab">
          <img src={`${PARTNER_LOGO_BASE}gxbank-logo.png`} alt="GXBank" />
          <span className="apply-promo__collab-x" aria-hidden="true">
            ×
          </span>
          <img src={`${PARTNER_LOGO_BASE}unienrol-logo.png`} alt="Uni Enrol" />
        </div>

        <h2 className="apply-promo__title">
          <em>Apply</em> with Uni Enrol
        </h2>
        <p className="apply-promo__deposit">
          Secure your place with just a <strong>RM100 deposit</strong>
        </p>

        <div className="apply-promo__counsellor">
          <span className="apply-promo__avatar">{counsellor.photoUrl ? <img src={counsellor.photoUrl} alt={counsellor.name} /> : initialsOf(counsellor.name)}</span>
          <strong className="apply-promo__counsellor-name">{counsellor.name}</strong>
          <span className="apply-promo__counsellor-role">Your Uni Enrol counsellor</span>
        </div>

        <div className="apply-promo__services">
          <h3 className="apply-promo__services-title">Free all-in-one services when you apply</h3>
          <ul>
            {FREE_SERVICES.map((s) => (
              <li key={s.label}>
                <span className="apply-promo__service-icon" aria-hidden="true">
                  {s.icon}
                </span>
                <span className="apply-promo__service-label">{s.label}</span>
                <span className="apply-promo__free">FREE</span>
              </li>
            ))}
          </ul>
        </div>

        <button type="button" className="apply-promo__cta" onClick={() => setClicked(true)}>
          Apply with Uni Enrol
        </button>
        <p className="apply-promo__fineprint">{clicked ? 'Demo only: the application flow is not connected yet.' : 'RM100 deposit with GXBank'}</p>
      </div>
    </div>
  );
}

/** DEMO ONLY: the round button at the bottom of the canvas that opens the promotion pop-up. */
export function ApplyPromoDemoButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="apply-promo-trigger" onClick={() => setOpen(true)} title="Demo: show the Apply with Uni Enrol promotion" aria-label="Show the Apply with Uni Enrol promotion (demo)">
        🎁
      </button>
      {open && <ApplyPromoModal onClose={() => setOpen(false)} />}
    </>
  );
}
