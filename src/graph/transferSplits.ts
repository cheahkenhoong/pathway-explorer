/** Selectable "years at home + years at the new university" splits, keyed by programme length in
 * whole years. The order is the order shown to the student. */
const SPLITS_BY_PROGRAMME_YEARS: Record<number, Array<[number, number]>> = {
  2: [[1, 1]],
  3: [[1, 2], [2, 1]],
  4: [[2, 2], [1, 3], [3, 1]],
  5: [[1, 4], [2, 3], [3, 2], [4, 1]],
};

/** Splits on offer for a programme of `durationMonths` — rounded to the nearest whole year and
 * kept within 2–5 years, the range SPLITS_BY_PROGRAMME_YEARS covers. */
export function transferSplitsFor(durationMonths: number): Array<{ label: string; yearsAbroad: number }> {
  const years = Math.min(5, Math.max(2, Math.round(durationMonths / 12)));
  return SPLITS_BY_PROGRAMME_YEARS[years].map(([home, abroad]) => ({ label: `${home}+${abroad}`, yearsAbroad: abroad }));
}
