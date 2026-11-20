import type { CostRange, DurationRange } from '../types/graph';

function formatMonths(months: number): string {
  if (months < 12) return `${months}mo`;
  if (months % 12 === 0) return `${months / 12}y`;
  return `${Math.floor(months / 12)}y ${months % 12}mo`;
}

export function formatDuration(duration?: DurationRange): string {
  if (!duration) return '—';
  const { minMonths, maxMonths } = duration;
  if (minMonths === maxMonths) return `~${formatMonths(minMonths)}`;
  return `~${formatMonths(minMonths)}–${formatMonths(maxMonths)}`;
}

/** A single, precise duration — used once a specific institution is selected, deliberately
 * without the "~" approximation marker so it reads as fixed rather than a range. */
export function formatExactDuration(months: number): string {
  return formatMonths(months);
}

export function formatMYR(amount: number): string {
  return `RM${Math.round(amount / 1000)}k`;
}

export function formatCost(cost?: CostRange): string {
  if (!cost) return '—';
  if (cost.minMYR === cost.maxMYR) return formatMYR(cost.minMYR);
  return `${formatMYR(cost.minMYR)}–${formatMYR(cost.maxMYR)}`;
}

/** A small amount in full ringgit ("RM700", "RM1,200"): for waivers of a few hundred, where formatMYR's "RM1k" or "RM0k" would mislead. */
export function formatSmallMYR(amount: number): string {
  return `RM${Math.round(amount).toLocaleString('en-US')}`;
}

/** A single, precise cost — used once a specific institution is selected. */
export function formatExactCost(amountMYR: number): string {
  return formatMYR(amountMYR);
}

/** "25%" for a fixed percentage, "25–40%" for a range (min===max collapses to the single form). */
export function formatPercentRange(range: { min: number; max: number }): string {
  return range.min === range.max ? `${range.min}%` : `${range.min}–${range.max}%`;
}

/** UK offerings only — a supplementary GBP figure shown alongside the primary RM total (never
 * in place of it), e.g. "£29,000/yr". */
export function formatGBP(amount: number): string {
  return `£${Math.round(amount).toLocaleString('en-GB')}`;
}

/** AU offerings only — same role as formatGBP, in AUD, e.g. "A$50,000/yr". */
export function formatAUD(amount: number): string {
  return `A$${Math.round(amount).toLocaleString('en-AU')}`;
}
