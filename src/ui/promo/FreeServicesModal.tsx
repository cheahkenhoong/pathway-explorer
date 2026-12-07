import { useEffect, useState } from 'react';
import { ModalDoneFooter } from '../layout/ModalDoneFooter';
import { whatsappLink } from '../../graph/counsellorContact';
import { ASSIGNED_COUNSELLOR } from '../../data/assignedCounsellor';
import { WALL_GARDEN_EXEMPT_ATTR } from '../../hooks/useWallGarden';
import { FREE_SERVICES, PHASES } from './freeServicesJourney';

const WALL_GARDEN_EXEMPT_PROPS = { [WALL_GARDEN_EXEMPT_ATTR]: 'true' };

/** "How Our Services Work", the pop-up opened by "See Our Free Services" in the Ask Counsellor box: one plain list of the free services,
 * each opening to a short description and how it works. */
export function FreeServicesModal({ onClose }: { onClose: () => void }) {
  /** The service opened to read how it works (one at a time). */
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-overlay" onClick={onClose} {...WALL_GARDEN_EXEMPT_PROPS}>
      <div className="modal-surface free-services" role="dialog" aria-label="How our services work" onClick={(e) => e.stopPropagation()}>
        <div className="free-services__hero">
          <button type="button" className="free-services__close" onClick={onClose} aria-label="Close">
            ✕
          </button>
          <span className="free-services__gift" aria-hidden="true">🎁</span>
          <h2 className="free-services__headline">How Our Services Work</h2>
          <span className="free-services__pill">100% FREE for students</span>
        </div>

        <div className="modal-surface__body free-services__body">
          <p className="free-services__intro">From choosing a course to your first day, we help at every step. Tap a service to see how it works.</p>
          <ol className="free-services__flow">
            {PHASES.map((phase) => (
              <li key={phase.id} className={`free-services__stage free-services__stage--${phase.id}`}>
                <div className="free-services__stage-head">
                  <span className="free-services__stage-number" aria-hidden="true">{phase.number}</span>
                  <span className="free-services__stage-name">
                    <strong>{phase.title}</strong>
                    <span>{phase.blurb}</span>
                  </span>
                </div>
                <ul className="free-services__list">
                  {FREE_SERVICES.filter((s) => s.phase === phase.id).map((service) => {
                    const isOpen = open === service.title;
                    return (
                      <li key={service.title} className={`free-services__item${isOpen ? ' free-services__item--open' : ''}`}>
                        <button type="button" className="free-services__item-button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : service.title)}>
                          <span className="free-services__item-icon" aria-hidden="true">{service.icon}</span>
                          <span className="free-services__item-title">{service.title}</span>
                          <span className="free-services__item-chevron" aria-hidden="true">▾</span>
                        </button>
                        {isOpen && (
                          <div className="free-services__item-body">
                            <p className="free-services__how-detail">{service.detail}</p>
                            <ul className="free-services__how-list">
                              {service.how.map((point) => (
                                <li key={point}>{point}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ol>
          <img
            className="free-services__photo"
            src={`${import.meta.env.BASE_URL}promo/free-services-counselling.webp`}
            alt="A Uni Enrol counsellor going through options on a laptop with a student"
            width={773}
            height={479}
            loading="lazy"
          />
        </div>

        <ModalDoneFooter onClose={onClose} className="free-services__footer">
          <a
            className="free-services__cta"
            href={whatsappLink('Hi, I saw how your free services work and would like to speak with a counsellor.', ASSIGNED_COUNSELLOR.whatsappNumber)}
            target="_blank"
            rel="noopener noreferrer"
          >
            💬 Start with a free chat
          </a>
        </ModalDoneFooter>
      </div>
    </div>
  );
}
