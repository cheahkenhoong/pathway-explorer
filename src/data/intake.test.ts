import { describe, expect, it } from 'vitest';
import { intakeLabel, monthsIncludeQuarter, quarterOfMonth, rollingQuarters } from './intake';

describe('quarterOfMonth', () => {
  it('maps months 1-12 to quarters 1-4', () => {
    const qs = Array.from({ length: 12 }, (_, i) => quarterOfMonth(i + 1));
    expect(qs).toEqual([1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4]);
  });
});

describe('rollingQuarters', () => {
  it('rolls over the year boundary', () => {
    expect(rollingQuarters(new Date(2026, 10, 15))).toEqual([
      { year: 2026, quarter: 4 },
      { year: 2027, quarter: 1 },
      { year: 2027, quarter: 2 },
      { year: 2027, quarter: 3 },
      { year: 2027, quarter: 4 },
    ]);
  });

  it('starts at the current quarter and honours count', () => {
    expect(rollingQuarters(new Date(2026, 0, 1), 2)).toEqual([
      { year: 2026, quarter: 1 },
      { year: 2026, quarter: 2 },
    ]);
    expect(rollingQuarters(new Date(2026, 5, 30), 1)).toEqual([{ year: 2026, quarter: 2 }]);
  });
});

describe('intakeLabel', () => {
  it('formats quarter range and year', () => {
    expect(intakeLabel({ year: 2027, quarter: 1 })).toBe('Jan–Mar 2027');
    expect(intakeLabel({ year: 2026, quarter: 2 })).toBe('Apr–Jun 2026');
    expect(intakeLabel({ year: 2026, quarter: 3 })).toBe('Jul–Sep 2026');
    expect(intakeLabel({ year: 2026, quarter: 4 })).toBe('Oct–Dec 2026');
  });
});

describe('monthsIncludeQuarter', () => {
  it('is true when any intake month falls in the quarter, ignoring year', () => {
    expect(monthsIncludeQuarter([1, 5, 9], { year: 2030, quarter: 1 })).toBe(true);
    expect(monthsIncludeQuarter([1, 5, 9], { year: 2026, quarter: 2 })).toBe(true);
    expect(monthsIncludeQuarter([1, 5, 9], { year: 2026, quarter: 3 })).toBe(true);
  });

  it('is false when none does', () => {
    expect(monthsIncludeQuarter([9], { year: 2026, quarter: 4 })).toBe(false);
    expect(monthsIncludeQuarter([], { year: 2026, quarter: 1 })).toBe(false);
  });
});
