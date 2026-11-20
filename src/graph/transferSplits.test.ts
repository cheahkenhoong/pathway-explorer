import { describe, expect, it } from 'vitest';
import { transferSplitsFor } from './transferSplits';

const labels = (months: number) => transferSplitsFor(months).map((s) => s.label);

describe('transferSplitsFor', () => {
  it('offers 1+2 and 2+1 for a 3-year programme', () => {
    expect(labels(36)).toEqual(['1+2', '2+1']);
  });
  it('offers 2+2, 1+3, 3+1 for a 4-year programme', () => {
    expect(labels(48)).toEqual(['2+2', '1+3', '3+1']);
  });
  it('offers 1+4, 2+3, 3+2, 4+1 for a 5-year programme', () => {
    expect(labels(60)).toEqual(['1+4', '2+3', '3+2', '4+1']);
  });
  it('maps the second number to years at the new university', () => {
    expect(transferSplitsFor(48).map((s) => s.yearsAbroad)).toEqual([2, 3, 1]);
  });
  it('clamps unusual lengths into the 2–5 year range', () => {
    expect(labels(84)).toEqual(labels(60));
    expect(labels(12)).toEqual(['1+1']);
  });
});
