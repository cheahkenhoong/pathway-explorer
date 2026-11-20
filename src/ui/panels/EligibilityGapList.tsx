import type { EligibilityCheck } from '../../engines/types';
import { plainRuleLabel } from '../../eligibility/ruleWording';

/**
 * Renders a set of eligibility checks as a pass/missing/fail list — the core of "gap analysis":
 * distinguishing a subject that was never entered ("○ not yet entered") from one that was
 * entered but doesn't meet the threshold ("✗ below what's required"), rather than a flat cross
 * for both. Always renders the full checklist, even before any result has been entered (every
 * item just starts "not yet entered") — the point is for a student to see every requirement up
 * front, not have it appear only once they've started filling results in. Shared by the compound
 * secondary-prerequisite widget and the main eligibility badge.
 *
 * Checks carrying a `section` (see rules.research.ts's Degree rule) render as separate labeled
 * groups, in order of first appearance — e.g. a Degree card shows one group per qualification the
 * student actually took ("SPM", "A-Level"), never a flat merged list. Checks with no `section`
 * (every other rule generator) render as one unlabeled list, unchanged from before.
 */
export function EligibilityGapList({ checks }: { checks: EligibilityCheck[] }) {
  if (checks.length === 0) return null;

  const sectionOrder: (string | undefined)[] = [];
  const bySection = new Map<string | undefined, EligibilityCheck[]>();
  for (const check of checks) {
    if (!bySection.has(check.section)) {
      sectionOrder.push(check.section);
      bySection.set(check.section, []);
    }
    bySection.get(check.section)!.push(check);
  }

  return (
    <>
      {sectionOrder.map((section) => (
        <div key={section ?? '_ungrouped'} className="eligibility-gap-list__section">
          {section && <h4 className="eligibility-gap-list__section-title">{section} requirements</h4>}
          <ul className="eligibility-gap-list">
            {bySection.get(section)!.map((c) => {
              const status = c.passed ? 'pass' : c.missing ? 'missing' : 'fail';
              const icon = c.passed ? '✓' : c.missing ? '○' : '✗';
              return (
                <li key={c.rule} className={`eligibility-gap-list__item eligibility-gap-list__item--${status}`}>
                  <span className="eligibility-gap-list__icon" aria-hidden="true">
                    {icon}
                  </span>
                  <span className="eligibility-gap-list__text">
                    {plainRuleLabel(c.rule)}
                    {status === 'missing' && <span className="eligibility-gap-list__detail"> — not yet entered</span>}
                    {status === 'fail' && (
                      <span className="eligibility-gap-list__detail"> — {c.detail ?? "below what's required"}</span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </>
  );
}
