import { describe, expect, it } from 'vitest';
import { scholarships, universities } from '../graph/pathwayData';
import { computeFeeBreakdown, parseWaiverPercent, tierLadder, waiverRangeAcrossProfiles } from './scholarships';

const premiumUni = universities.find((u) => u.scholarship_profile === 'PREMIUM')!;
const valueUni = universities.find((u) => u.scholarship_profile === 'VALUE')!;

describe('parseWaiverPercent', () => {
  it('parses a single fixed percentage to a zero-width range', () => {
    expect(parseWaiverPercent('25%')).toEqual({ min: 25, max: 25 });
  });

  it('parses an en-dash range', () => {
    expect(parseWaiverPercent('75–100%')).toEqual({ min: 75, max: 100 });
  });

  it('parses a plain-hyphen range', () => {
    expect(parseWaiverPercent('75-100%')).toEqual({ min: 75, max: 100 });
  });

  it('parses a percentage embedded in a longer sentence', () => {
    expect(parseWaiverPercent('CGPA 3.0+ ≈ 15–20% waiver for one year (credit-transfer entrants).')).toEqual({
      min: 15,
      max: 20,
    });
  });

  it('returns null for "—" (no waiver)', () => {
    expect(parseWaiverPercent('—')).toBeNull();
  });

  it('returns null when there is no percentage in the string at all', () => {
    expect(parseWaiverPercent('Apply via university scheme.')).toBeNull();
  });
});

describe('waiverRangeAcrossProfiles', () => {
  it('spans PREMIUM and VALUE tables for a tier that is a fixed % on both', () => {
    // PREMIUM T3 = 25%, VALUE T3 = 40%
    expect(waiverRangeAcrossProfiles('T3', undefined, scholarships)).toEqual({ min: 25, max: 40 });
  });

  it('spans the widest bounds when a tier is itself a range on one or both profiles', () => {
    // PREMIUM T1 = 75-100%, VALUE T1 = 80-100%
    expect(waiverRangeAcrossProfiles('T1', undefined, scholarships)).toEqual({ min: 75, max: 100 });
  });

  it('returns null for Medicine regardless of tier', () => {
    expect(waiverRangeAcrossProfiles('T2', 'medicine', scholarships)).toBeNull();
  });

  it('returns null for Dentistry regardless of tier', () => {
    expect(waiverRangeAcrossProfiles('T2', 'dentistry', scholarships)).toBeNull();
  });

  it('handles a "below" tier that is excluded (—) on PREMIUM but has a real value on VALUE', () => {
    // PREMIUM below = "—", VALUE below = "10%" — only VALUE contributes
    expect(waiverRangeAcrossProfiles('below', undefined, scholarships)).toEqual({ min: 10, max: 10 });
  });
});

describe('computeFeeBreakdown', () => {
  it('collapses to a single fixed net figure when both gross and waiver are fixed', () => {
    const result = computeFeeBreakdown({ min: 100000, max: 100000 }, { min: 25, max: 25 });
    expect(result.netMYR).toEqual({ min: 75000, max: 75000 });
    expect(result.deductionMYR).toEqual({ min: 25000, max: 25000 });
  });

  it('pairs lowest gross with highest waiver% for the best-case (lowest) net', () => {
    const result = computeFeeBreakdown({ min: 80000, max: 120000 }, { min: 25, max: 50 });
    // best case: 80000 * (1 - 0.50) = 40000
    // worst case: 120000 * (1 - 0.25) = 90000
    expect(result.netMYR).toEqual({ min: 40000, max: 90000 });
  });

  it('derives each deduction endpoint from the same gross/waiver pairing as the matching net endpoint', () => {
    const result = computeFeeBreakdown({ min: 80000, max: 120000 }, { min: 25, max: 50 });
    // best-case net used (gross.min=80000, waiver.max=50%) -> that pairing's deduction = 80000-40000
    // worst-case net used (gross.max=120000, waiver.min=25%) -> that pairing's deduction = 120000-90000
    expect(result.deductionMYR).toEqual({ min: 30000, max: 40000 });
  });

  it('never produces a negative deduction even with both a wide gross range and a wide waiver range', () => {
    // Regression test: cross-pairing gross.min against netMax (rather than netMin, which used the
    // same gross.min) used to send deductionMYR.min negative here — e.g. SPM Tier 4's real
    // cross-profile "15-20%" waiver over a "RM14k-RM40k" gross range.
    const result = computeFeeBreakdown({ min: 14000, max: 40000 }, { min: 15, max: 20 });
    expect(result.deductionMYR.min).toBeGreaterThanOrEqual(0);
    expect(result.deductionMYR.max).toBeGreaterThanOrEqual(result.deductionMYR.min);
  });

  it('never produces a negative net fee even at a 100% waiver', () => {
    const result = computeFeeBreakdown({ min: 50000, max: 50000 }, { min: 100, max: 100 });
    expect(result.netMYR).toEqual({ min: 0, max: 0 });
  });

  it('rounds to whole ringgit', () => {
    const result = computeFeeBreakdown({ min: 33333, max: 33333 }, { min: 15, max: 15 });
    expect(Number.isInteger(result.netMYR.min)).toBe(true);
    expect(Number.isInteger(result.netMYR.max)).toBe(true);
  });
});

describe('tierLadder', () => {
  it('returns all 5 rungs (T1-T4 + below) with SPM thresholds and cross-profile waiver ranges when no institution is selected', () => {
    const rows = tierLadder('SPM', undefined, undefined, scholarships);
    expect(rows.map((r) => r.tier)).toEqual(['T1', 'T2', 'T3', 'T4', 'below']);
    const t3 = rows.find((r) => r.tier === 'T3')!;
    expect(t3.threshold).toBe('6–7A');
    expect(t3.waiverPercent).toEqual({ min: 25, max: 40 });
    const below = rows.find((r) => r.tier === 'below')!;
    expect(below.threshold).toBeNull();
    expect(below.waiverPercent).toEqual({ min: 10, max: 10 });
  });

  it('collapses each rung to a fixed waiver once an institution is selected', () => {
    const rows = tierLadder('SPM', undefined, premiumUni, scholarships);
    const t1 = rows.find((r) => r.tier === 'T1')!;
    // PREMIUM T1 = "75-100%" -> collapses to the guaranteed-minimum lower bound
    expect(t1.waiverPercent).toEqual({ min: 75, max: 75 });
  });

  it('a PREMIUM institution shows null waiver at "below" (PREMIUM below is "—"), a VALUE one shows its flat baseline', () => {
    const premiumRows = tierLadder('SPM', undefined, premiumUni, scholarships);
    expect(premiumRows.find((r) => r.tier === 'below')!.waiverPercent).toBeNull();
    const valueRows = tierLadder('SPM', undefined, valueUni, scholarships);
    expect(valueRows.find((r) => r.tier === 'below')!.waiverPercent).toEqual({ min: 10, max: 10 });
  });

  it('returns [] for a qualification with no ladder in the source data', () => {
    expect(tierLadder('Not A Real Qualification', undefined, undefined, scholarships)).toEqual([]);
  });

  it('returns null waiverPercent at every tier for Medicine (excluded field), even with an institution selected', () => {
    const rows = tierLadder('SPM', 'medicine', premiumUni, scholarships);
    expect(rows.every((r) => r.waiverPercent === null)).toBe(true);
  });
});
