/**
 * Splits a degree into a local (MY) phase and a foreign (UK) phase, pricing each phase off real
 * per-year rates wherever possible. Shared by two mechanics (see the approved plan): an official,
 * data-flagged twinning arrangement (e.g. Southampton's "2+2 UK") and a student-built custom
 * transfer — the only difference between them is `costStrategy`.
 *
 * `always-real-rate`: both phases priced off each side's own known annual rate
 * (`offeringCostMYR / (offeringDurationMonths/12)`) — used for custom transfers, where both
 * institutions have their own real, independently-quoted figures.
 *
 * `real-rate-then-tenure-fallback`: tries the same real-rate math against the SOURCE's flat total
 * as a fixed package price; falls back to an even tenure-proportional split of that total when the
 * real-rate UK phase would leave the MY share below `minMyShareFraction` of the package (this
 * happens for Southampton specifically — its real UK-campus rate for 2 years already exceeds the
 * whole 4-year package price, since RM260k is a subsidised package figure, not
 * MY-actual + UK-actual). Never treat the fallback split as a per-year rate when rendering it —
 * it's an even division of an un-decomposed package total, not a real quoted figure.
 */

export interface PhaseSplitInput {
  /** The source (MY) institution's own full-programme total cost and duration. */
  sourceOfferingCostMYR: number;
  sourceOfferingDurationMonths: number;
  /** Years the student intends to spend at the target (foreign) institution — the primary input;
   * the local phase is derived as whatever's left of the source programme's own length. */
  yearsAbroad: number;
  /** The target (UK) institution's own full-programme total cost and duration. */
  targetOfferingCostMYR: number;
  targetOfferingDurationMonths: number;
  costStrategy: 'always-real-rate' | 'real-rate-then-tenure-fallback';
  /** Fallback-strategy sanity threshold: the MY share must be at least this fraction of the
   * package total for the real-rate split to be trusted; below that, package pricing clearly
   * isn't `MY-actual + UK-actual` and an even tenure split is used instead. */
  minMyShareFraction?: number;
}

export interface PhaseSplitResult {
  /** Duration actually spent abroad — `yearsAbroad` clamped to the target institution's own full
   * programme length, so a bogus input can never report more abroad time than that programme
   * actually has. */
  remainingUkMonths: number;
  /** Duration spent at the local (MY) institution before transferring — the source programme's
   * own length minus `yearsAbroad`, floored at 0. */
  myPhaseDurationMonths: number;
  ukPhaseCostMYR: number;
  myPhaseCostMYR: number;
  costBasis: 'real-rate' | 'package-fallback';
  /** Set when the split looks unusual — surfaced as a soft notice, never a block. */
  warning?: string;
}

const DEFAULT_MIN_MY_SHARE_FRACTION = 0.2;

export function synthesizePhaseSplit(input: PhaseSplitInput): PhaseSplitResult {
  const {
    sourceOfferingCostMYR,
    sourceOfferingDurationMonths,
    yearsAbroad,
    targetOfferingCostMYR,
    targetOfferingDurationMonths,
    costStrategy,
    minMyShareFraction = DEFAULT_MIN_MY_SHARE_FRACTION,
  } = input;

  const targetDurationYears = targetOfferingDurationMonths / 12;
  const sourceDurationYears = sourceOfferingDurationMonths / 12;
  const abroadYears = Math.min(yearsAbroad, targetDurationYears);
  const remainingUkMonths = Math.round(abroadYears * 12);
  const remainingLocalYears = Math.max(sourceDurationYears - yearsAbroad, 0);
  const myPhaseDurationMonths = Math.round(remainingLocalYears * 12);
  const targetAnnualRateMYR = targetDurationYears > 0 ? targetOfferingCostMYR / targetDurationYears : 0;
  const realRateUkPhaseCost = Math.round(abroadYears * targetAnnualRateMYR);

  let ukPhaseCostMYR: number;
  let myPhaseCostMYR: number;
  let costBasis: PhaseSplitResult['costBasis'];

  if (costStrategy === 'always-real-rate') {
    const sourceAnnualRateMYR = sourceDurationYears > 0 ? sourceOfferingCostMYR / sourceDurationYears : 0;
    ukPhaseCostMYR = realRateUkPhaseCost;
    myPhaseCostMYR = Math.round(remainingLocalYears * sourceAnnualRateMYR);
    costBasis = 'real-rate';
  } else {
    const totalPackageCostMYR = sourceOfferingCostMYR;
    const myShareIfRealRate = totalPackageCostMYR - realRateUkPhaseCost;
    if (realRateUkPhaseCost > 0 && myShareIfRealRate >= totalPackageCostMYR * minMyShareFraction) {
      ukPhaseCostMYR = realRateUkPhaseCost;
      myPhaseCostMYR = myShareIfRealRate;
      costBasis = 'real-rate';
    } else {
      const totalYears = yearsAbroad + remainingLocalYears;
      const ukShare = totalYears > 0 ? yearsAbroad / totalYears : 0;
      ukPhaseCostMYR = Math.round(totalPackageCostMYR * ukShare);
      myPhaseCostMYR = totalPackageCostMYR - ukPhaseCostMYR;
      costBasis = 'package-fallback';
    }
  }

  let warning: string | undefined;
  if (myPhaseDurationMonths <= 6) {
    warning = 'Very little time remains at the local institution before transferring — please verify with a counsellor.';
  } else if (yearsAbroad >= sourceDurationYears) {
    warning = "Years abroad meet or exceed the source institution's own full programme length — this split may not be realistic.";
  }

  return { remainingUkMonths, myPhaseDurationMonths, ukPhaseCostMYR, myPhaseCostMYR, costBasis, warning };
}
