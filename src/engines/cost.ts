/**
 * Cost engine — SPEC.md §6. Pure functions: data in, rendered/net figures out.
 */
import type { Fee, Level, LevelInfo } from './types';
import { waiverLowFraction } from './grades';

export function fmtRM(n: number | null): string {
  return n == null ? '—' : 'RM ' + n.toLocaleString('en-MY');
}

/** SPEC §2.1 / §9 — honest fee rendering. Never invents a number when value_rm is null. */
export function renderFee(f: Fee): string {
  if (f.status === 'na') return 'Not offered';
  if (f.status === 'unknown') return '— (not confirmed)';
  if (f.value_rm == null) return '—';
  const base = fmtRM(f.value_rm) + (f.floor ? '+' : '');
  return f.status === 'subsidised' ? `${base} (subsidised)` : base;
}

export interface NetFeeResult {
  net: number | null;
  note?: string;
}

/** SPEC §6 — net_fee = value_rm × (1 − waiver_low_fraction), only for status ok/subsidised. */
export function netFee(info: LevelInfo, waiver: string): NetFeeResult {
  const f = info.fee;
  if (f.value_rm == null || f.status === 'na' || f.status === 'unknown' || f.status === 'descriptive') {
    return { net: null, note: 'fee unavailable' };
  }
  const frac = waiverLowFraction(waiver);
  const net = Math.round(f.value_rm * (1 - frac));
  return { net, note: frac > 0 ? `from (−${Math.round(frac * 100)}%)` : undefined };
}

export interface PathwayCostStep {
  level: Level;
  info: LevelInfo;
  waiver: string;
}

export interface PathwayCostSummary {
  totalNet: number;
  /** True when at least one step's fee is `unknown` and had to be skipped. */
  isPartial: boolean;
  /** True when at least one summed step is a `floor` value — total is a minimum, "from RM…". */
  isFloor: boolean;
  skippedLevels: Level[];
}

/** SPEC §6 — total across a chosen pathway. Skips na/unknown, never sums descriptive fees. */
export function computePathwayCost(steps: PathwayCostStep[]): PathwayCostSummary {
  let totalNet = 0;
  let isPartial = false;
  let isFloor = false;
  const skippedLevels: Level[] = [];

  for (const step of steps) {
    const { fee } = step.info;
    if (fee.status === 'na') continue; // legitimately not offered — not a data gap
    if (fee.status === 'unknown' || fee.value_rm == null) {
      isPartial = true;
      skippedLevels.push(step.level);
      continue;
    }
    if (fee.status === 'descriptive') continue;
    if (fee.floor) isFloor = true;
    const { net } = netFee(step.info, step.waiver);
    if (net !== null) totalNet += net;
  }

  return { totalNet, isPartial, isFloor, skippedLevels };
}
