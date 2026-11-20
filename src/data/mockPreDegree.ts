/**
 * MOCK pre-degree data. Only some Malaysian universities have a Diploma fee on file; for a private
 * university with none, the Recommend Pathways tool simulates one, interpolated from the fee
 * workbook's Low / Mid / High assumption (pathway-data/fee_bands.json) and nudged by university
 * prestige. It is prototype data and is flagged as such wherever it is shown.
 */
import { feeBands } from '../engines/feeTiers';

function hash01(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

/** 0 = a modest provider, 1 = a top-ranked university. */
function prestige(qsWorld: number | null): number {
  if (qsWorld === null) return 0;
  if (qsWorld <= 100) return 1;
  if (qsWorld <= 400) return 0.5;
  return 0;
}

/** Piecewise-linear position along Low → Mid → High (t in 0..1). */
function interpolate(low: number, mid: number, high: number, t: number): number {
  return t < 0.5 ? low + (mid - low) * (t / 0.5) : mid + (high - mid) * ((t - 0.5) / 0.5);
}

/** Simulated fee for a Malaysian university's Diploma when none is on file. */
export function mockLocalDiplomaFee(uniName: string, qsWorld: number | null): { costMYR: number; months: number } {
  const a = feeBands.assumptions.MY_DIP;
  const t = Math.min(1, 0.15 + 0.55 * hash01(`MY:diploma:${uniName}`) + 0.3 * prestige(qsWorld));
  return { costMYR: Math.round(interpolate(a.lowMYR, a.midMYR, a.highMYR, t) / 100) * 100, months: 30 };
}
