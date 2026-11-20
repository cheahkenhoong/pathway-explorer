/**
 * The special offers that rotate in the Apply banner at the top of the canvas (and the Apply bar on mobile), like a small ad space.
 * Copy is deliberately short: `headline` is the offer, `detail` says who and until when. An offer with `endsOn` (the last day it is valid,
 * YYYY-MM-DD, end of that day) drops out by itself afterwards, so nothing expired is ever shown. Logos are files in public/partners/ and
 * public/logos/ (no leading slash; the base path is added where they are shown).
 */
export interface ApplyOffer {
  id: string;
  /** Logo files shown side by side, each with its folder, e.g. 'partners/gxbank-logo.png'. */
  logos: { file: string; alt: string }[];
  headline: string;
  detail: string;
  endsOn?: string;
}

export const APPLY_OFFERS: ApplyOffer[] = [
  {
    id: 'gx-bank',
    logos: [
      { file: 'partners/gxbank-logo.png', alt: 'GX Bank' },
      { file: 'partners/unienrol-logo.png', alt: 'Uni Enrol' },
    ],
    headline: 'RM100 GX Bank deposit',
    detail: 'with Uni Enrol',
  },
  {
    id: 'imu',
    logos: [{ file: 'logos/my-imu.png', alt: 'IMU' }],
    headline: 'RM500 IMU waiver',
    detail: 'Application · only via Uni Enrol',
  },
  {
    id: 'apu',
    logos: [{ file: 'logos/my-apu.png', alt: 'APU' }],
    headline: 'Extra 10% off tuition',
    detail: 'APU early bird · by 31 Mar 2027',
    endsOn: '2027-03-31',
  },
  {
    id: 'sri-kdu',
    logos: [{ file: 'partners/sri-kdu-logo.png', alt: 'Sri KDU' }],
    headline: 'A-Level RM100 waiver',
    detail: 'Sri KDU · by 10 Feb 2027',
    endsOn: '2027-02-10',
  },
];

/** The offers still valid at `now`: those with no end date, and those whose last day has not finished yet. */
export function activeOffers(now: Date, offers: readonly ApplyOffer[] = APPLY_OFFERS): ApplyOffer[] {
  return offers.filter((o) => !o.endsOn || now.getTime() <= new Date(`${o.endsOn}T23:59:59.999`).getTime());
}
