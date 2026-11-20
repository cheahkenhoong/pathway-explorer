import type { ApplyOffer } from '../../data/applyOffers';
import { useApplyOffers } from './useApplyOffers';

const BASE = import.meta.env.BASE_URL;

/** One slide (give it `key={offer?.id}` so each new offer animates in): the offer's logos on a small white tile, then its short headline and detail. `null` is the original "with Uni Enrol when ready" slide. */
export function OfferSlide({ offer, compact }: { offer: ApplyOffer | null; compact?: boolean }) {
  // Logos are for the desktop banner only; the small mobile bar shows the words alone.
  const logos = compact || !offer ? [] : offer.logos;
  return (
    <span className={`apply-offer${compact ? ' apply-offer--compact' : ''}${offer ? '' : ' apply-offer--plain'}`}>
      {logos.length > 0 && (
        <span className={`apply-offer__logos${logos.length > 1 ? ' apply-offer__logos--pair' : ''}`}>
          {logos.map((logo, i) => (
            <span key={logo.file} className="apply-offer__logo-wrap">
              {i > 0 && (
                <span className="apply-offer__x" aria-hidden="true">
                  ×
                </span>
              )}
              <img className="apply-offer__logo" src={`${BASE}${logo.file}`} alt={logo.alt} />
            </span>
          ))}
        </span>
      )}
      <span className="apply-offer__copy">
        {/* The original wording: the Apply pill beside it reads "Apply with Uni Enrol when ready". */}
        <span className="apply-offer__headline">{offer ? offer.headline : 'with Uni Enrol when ready'}</span>
        {offer && <span className="apply-offer__detail">{offer.detail}</span>}
      </span>
    </span>
  );
}

/** The Apply banner at the top of the canvas: the red Apply pill, then rotating special offers, like a small ad space. The whole banner is
 * the button (it opens Ready To Apply); the dots only show how many offers there are. */
export function ApplyOffersButton({ onClick }: { onClick: () => void }) {
  const { offer, position, count, hold } = useApplyOffers();
  return (
    <button
      type="button"
      className="app-main__apply-case apply-offers"
      onClick={onClick}
      aria-label={offer ? `Apply with Uni Enrol. Offer: ${offer.headline}, ${offer.detail}` : 'Apply with Uni Enrol when ready'}
      {...hold}
    >
      <span className="app-main__apply-link">Apply</span>
      <span className="apply-offers__stage" aria-hidden="true">
        <OfferSlide key={offer?.id ?? 'base'} offer={offer} />
      </span>
      {count > 1 && (
        <span className="apply-offers__dots" aria-hidden="true">
          {Array.from({ length: count }, (_, i) => (
            <span key={i} className={`apply-offers__dot${i === position ? ' apply-offers__dot--on' : ''}`} />
          ))}
        </span>
      )}
    </button>
  );
}
