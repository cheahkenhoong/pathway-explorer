/**
 * Plain wording for checklist items. The rules label a credit floor in shorthand ("IGCSE floor: 5C"); students read
 * "5 credits required". Anything else is shown as written.
 */
export function plainRuleLabel(rule: string): string {
  const credits = rule.match(/^[A-Za-z ]+ floor: (\d+)([A-Z][+-]?)$/);
  if (credits) {
    const [, count, grade] = credits;
    return grade === 'C' ? `${count} credits required` : `${count} subjects at grade ${grade} or above required`;
  }
  const myp = rule.match(/^MYP floor: (\d+) subjects at grade (\d)\+$/);
  if (myp) return `${myp[1]} subjects at grade ${myp[2]} or above required`;
  return rule;
}
