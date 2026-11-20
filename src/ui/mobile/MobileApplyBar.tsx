import { OfferSlide } from '../layout/ApplyOffersButton';
import { useApplyOffers } from '../layout/useApplyOffers';

/** The floating dark Apply bar at the bottom of the journey (opens the canvas Ready To Apply box). Like the desktop banner it rotates
 * through the valid special offers, one short line each. */
export function MobileApplyBar({ onClick }: { onClick: () => void }) {
  const { offer, hold } = useApplyOffers();
  return (
    <button type="button" className="m-apply-bar" onClick={onClick} aria-label={offer ? `Apply with Uni Enrol. Offer: ${offer.headline}, ${offer.detail}` : 'Apply with Uni Enrol when ready'} {...hold}>
      <span className="m-apply-bar__apply">Apply</span>
      <span className="m-apply-bar__text" aria-hidden="true">
        <OfferSlide key={offer?.id ?? 'base'} offer={offer} compact />
      </span>
    </button>
  );
}
