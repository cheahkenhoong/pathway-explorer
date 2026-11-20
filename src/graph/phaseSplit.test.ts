import { describe, expect, it } from 'vitest';
import { synthesizePhaseSplit } from './phaseSplit';

describe('synthesizePhaseSplit', () => {
  describe('always-real-rate (custom transfers)', () => {
    it("prices both phases off each side's own real annual rate", () => {
      // Hypothetical: source is RM150,000/3yr (RM50,000/yr), target is RM400,000/3yr
      // (RM133,333/yr) — 2 years intended abroad, 1 year remains locally.
      const result = synthesizePhaseSplit({
        sourceOfferingCostMYR: 150000,
        sourceOfferingDurationMonths: 36,
        yearsAbroad: 2,
        targetOfferingCostMYR: 400000,
        targetOfferingDurationMonths: 36,
        costStrategy: 'always-real-rate',
      });
      expect(result.costBasis).toBe('real-rate');
      expect(result.remainingUkMonths).toBe(24);
      expect(result.myPhaseDurationMonths).toBe(12);
      expect(result.myPhaseCostMYR).toBe(50000); // 1 * 50,000
      expect(result.ukPhaseCostMYR).toBe(266667); // 2 * 133,333.33, rounded
      expect(result.warning).toBeUndefined();
    });

    it('warns when very little time remains locally', () => {
      const result = synthesizePhaseSplit({
        sourceOfferingCostMYR: 150000,
        sourceOfferingDurationMonths: 36,
        yearsAbroad: 2.6,
        targetOfferingCostMYR: 400000,
        targetOfferingDurationMonths: 36,
        costStrategy: 'always-real-rate',
      });
      expect(result.myPhaseDurationMonths).toBeLessThanOrEqual(6);
      expect(result.warning).toBeDefined();
    });
  });

  describe('real-rate-then-tenure-fallback (official twinning, e.g. Southampton 2+2)', () => {
    // Real figures: MY side (src/pathway-data/fees.json) engineering/southampton = RM260,000
    // flat for 4yr (48mo). UK side (src/pathway-data/uk/fees.json) University of Southampton
    // engineering = annual_gbp 29000, total_rm 649600, 4yr (48mo). Southampton's "2+2" is
    // symmetric (2 years local, 2 years abroad), so `yearsAbroad: 2` here happens to produce the
    // same split as the old `yearsCompletedLocally: 2` did — not a coincidence to rely on
    // elsewhere, just true for this specific real arrangement.
    const southamptonInput = {
      sourceOfferingCostMYR: 260000,
      sourceOfferingDurationMonths: 48,
      yearsAbroad: 2,
      targetOfferingCostMYR: 649600,
      targetOfferingDurationMonths: 48,
      costStrategy: 'real-rate-then-tenure-fallback' as const,
    };

    it('falls back to an even tenure split when the real UK rate would exceed the package total', () => {
      // Real rate: 2 abroad years * (649,600/4) = RM324,800 > RM260,000 package total, so the MY
      // share would go negative — must fall back, not report a negative/implausible figure.
      const result = synthesizePhaseSplit(southamptonInput);
      expect(result.costBasis).toBe('package-fallback');
      expect(result.remainingUkMonths).toBe(24);
      expect(result.myPhaseDurationMonths).toBe(24);
      expect(result.ukPhaseCostMYR).toBe(130000); // even 2yr:2yr split of RM260,000
      expect(result.myPhaseCostMYR).toBe(130000);
    });

    it('uses the real-rate split when it leaves a plausible MY share', () => {
      // A hypothetical package total generous enough that the real UK rate doesn't eat it all.
      const result = synthesizePhaseSplit({ ...southamptonInput, sourceOfferingCostMYR: 500000 });
      expect(result.costBasis).toBe('real-rate');
      expect(result.ukPhaseCostMYR).toBe(324800); // 2yr * real annual rate (649600/4)
      expect(result.myPhaseCostMYR).toBe(175200); // 500,000 - 324,800
    });
  });
});
