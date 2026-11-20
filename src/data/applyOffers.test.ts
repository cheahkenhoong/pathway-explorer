import { describe, expect, it } from 'vitest';
import { APPLY_OFFERS, activeOffers } from './applyOffers';

// The saved files, found by Vite at build/test time.
const SAVED = new Set(Object.keys(import.meta.glob('../../public/{logos,partners}/*.png')).map((p) => p.replace('../../public/', '')));

describe('activeOffers', () => {
  it('shows everything on a day before any deadline', () => {
    expect(activeOffers(new Date('2026-11-18T09:00:00')).map((o) => o.id)).toEqual(['gx-bank', 'imu', 'apu', 'sri-kdu']);
  });

  it('keeps an offer through the whole of its last day, then drops it', () => {
    expect(activeOffers(new Date('2027-02-10T23:30:00')).some((o) => o.id === 'sri-kdu')).toBe(true);
    expect(activeOffers(new Date('2027-02-11T00:00:00')).some((o) => o.id === 'sri-kdu')).toBe(false);
    expect(activeOffers(new Date('2027-03-31T23:30:00')).some((o) => o.id === 'apu')).toBe(true);
    expect(activeOffers(new Date('2027-04-01T00:00:00')).some((o) => o.id === 'apu')).toBe(false);
  });

  it('offers with no end date never expire', () => {
    expect(activeOffers(new Date('2035-01-01T00:00:00')).map((o) => o.id)).toEqual(['gx-bank', 'imu']);
  });
});

describe('the offers themselves', () => {
  it('have unique ids and short copy that fits the small banner', () => {
    expect(new Set(APPLY_OFFERS.map((o) => o.id)).size).toBe(APPLY_OFFERS.length);
    for (const o of APPLY_OFFERS) {
      expect(o.headline.length, o.id).toBeLessThanOrEqual(28);
      expect(o.detail.length, o.id).toBeLessThanOrEqual(36);
    }
  });

  it('only use logo files that exist', () => {
    for (const o of APPLY_OFFERS) for (const logo of o.logos) expect(SAVED.has(logo.file), logo.file).toBe(true);
  });

  it('put the end date in the copy of every offer that has one', () => {
    for (const o of APPLY_OFFERS.filter((x) => x.endsOn)) expect(o.detail, o.id).toMatch(/\d{1,2} (Feb|Mar) 2027/);
  });
});
