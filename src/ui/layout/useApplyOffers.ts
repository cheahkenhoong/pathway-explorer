import { useEffect, useMemo, useState } from 'react';
import { activeOffers } from '../../data/applyOffers';
import type { ApplyOffer } from '../../data/applyOffers';

/** How long each offer stays before the next one slides in. */
export const OFFER_MS = 5500;

/**
 * Which offer the Apply banner is showing: a plain "with Uni Enrol when ready" slide first (`null`), then each valid offer in turn,
 * around and around. Rotation pauses while the pointer or keyboard focus is on the banner (so it never changes under someone's
 * finger) and while the tab is hidden, and does not start at all when there is nothing to rotate.
 */
export function useApplyOffers(): { offer: ApplyOffer | null; position: number; count: number; hold: { onMouseEnter: () => void; onMouseLeave: () => void; onFocus: () => void; onBlur: () => void } } {
  const offers = useMemo(() => activeOffers(new Date()), []);
  const count = offers.length + 1;
  const [position, setPosition] = useState(0);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (offers.length === 0 || held) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setPosition((p) => (p + 1) % count);
    }, OFFER_MS);
    return () => window.clearInterval(timer);
  }, [offers.length, held, count]);

  return {
    offer: position === 0 ? null : (offers[position - 1] ?? null),
    position,
    count,
    hold: { onMouseEnter: () => setHeld(true), onMouseLeave: () => setHeld(false), onFocus: () => setHeld(true), onBlur: () => setHeld(false) },
  };
}
