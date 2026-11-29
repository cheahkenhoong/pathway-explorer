import type { AcademicResult, AggregateResult } from '../types/eligibility';
import { subjectGradeKindFor, subjectGradeOptionsFor } from '../eligibility/resultInputKind';

/** One overall score, the way students say it: "CGPA 3.50", "ATAR 95", "IB 38 points", "85% average", "MYP 48/56". */
function aggregateText(result: AggregateResult): string {
  const v = result.value;
  switch (result.kind) {
    case 'cgpa':
      return `CGPA ${v.toFixed(2)}`;
    case 'atar':
      return `ATAR ${v}`;
    case 'points':
      return `IB ${v} points`;
    case 'percent':
      return `${v}% average`;
    case 'myp_points':
      return `MYP ${v}/56`;
  }
}

/**
 * Subject grades counted best first, the way students say them: "5A 2B", "2A* 2B", "3A+ 4A 2B+". Numeric grades (IB 1-7)
 * read "3×7 2×6" so a count is never mistaken for a grade; percentage subjects (CIMP, MUFY) give their average.
 */
function gradesText(levelId: string, results: AcademicResult[]): string | null {
  if (results.length === 0) return null;
  if (subjectGradeKindFor(levelId) === 'percent') {
    const nums = results.map((r) => Number(r.grade)).filter((n) => Number.isFinite(n));
    if (nums.length === 0) return null;
    return `${Math.round(nums.reduce((a, b) => a + b, 0) / nums.length)}% average`;
  }
  const order = subjectGradeOptionsFor(levelId);
  const counts = new Map<string, number>();
  for (const r of results) counts.set(r.grade, (counts.get(r.grade) ?? 0) + 1);
  const rankOf = (grade: string) => {
    const i = order.indexOf(grade);
    return i === -1 ? order.length : i;
  };
  const numeric = [...counts.keys()].every((g) => /^\d+$/.test(g));
  return [...counts.entries()]
    .sort((a, b) => (numeric ? Number(b[0]) - Number(a[0]) : rankOf(a[0]) - rankOf(b[0])))
    .map(([grade, n]) => (numeric ? `${n}×${grade}` : `${n}${grade}`))
    .join(' ');
}

/** A one-line summary of a qualification's saved results ("5A 2B", "CGPA 3.50", "CGPA 3.50 · 5A 2B"), or null when nothing is saved. */
export function summarizeResults(levelId: string, subjects: AcademicResult[] | undefined, aggregate: AggregateResult | undefined): string | null {
  const parts = [aggregate ? aggregateText(aggregate) : null, gradesText(levelId, subjects ?? [])].filter((p): p is string => Boolean(p));
  return parts.length > 0 ? parts.join(' · ') : null;
}
