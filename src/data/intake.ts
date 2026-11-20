import type { IntakeChoice } from '../engines/recommendTypes';

export function quarterOfMonth(month: number): 1 | 2 | 3 | 4 {
  return (Math.floor((month - 1) / 3) + 1) as 1 | 2 | 3 | 4;
}

/** The current calendar quarter plus the next `count - 1`, rolling over year boundaries. */
export function rollingQuarters(now: Date, count = 5): IntakeChoice[] {
  let year = now.getFullYear();
  let quarter = quarterOfMonth(now.getMonth() + 1);
  const out: IntakeChoice[] = [];
  for (let i = 0; i < count; i++) {
    out.push({ year, quarter });
    if (quarter === 4) {
      quarter = 1;
      year += 1;
    } else {
      quarter = (quarter + 1) as 1 | 2 | 3 | 4;
    }
  }
  return out;
}

const QUARTER_LABELS: Record<1 | 2 | 3 | 4, string> = {
  1: 'Jan–Mar',
  2: 'Apr–Jun',
  3: 'Jul–Sep',
  4: 'Oct–Dec',
};

export function intakeLabel(c: IntakeChoice): string {
  return `${QUARTER_LABELS[c.quarter]} ${c.year}`;
}

/** Year-agnostic: intakes recur annually, so only the quarter matters. */
export function monthsIncludeQuarter(months: number[], q: IntakeChoice): boolean {
  return months.some((m) => quarterOfMonth(m) === q.quarter);
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Feb, Jul, Oct" for a list of 1-12 month numbers. */
export function intakeMonthsLabel(months: readonly number[]): string {
  return [...months]
    .sort((a, b) => a - b)
    .map((m) => MONTH_SHORT[m - 1])
    .filter(Boolean)
    .join(', ');
}
