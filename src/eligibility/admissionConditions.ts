/**
 * entry_rules.json's `extra` field is mostly informational (post-grad accreditation notes,
 * "value from certs", professional-paper exemptions) — not an admission gate. Only a handful of
 * fields carry genuine non-academic conditions that block admission regardless of grades
 * (interview, portfolio, health screening, entrance test, age). Hand-curated from entry_rules.json
 * (src/pathway-data/entry_rules.json)'s existing `extra` text — not new facts, just a
 * classification of which of those notes actually gate admission. Used to downgrade an
 * otherwise-ELIGIBLE degree verdict to CONDITIONALLY_ELIGIBLE, since this app can't evaluate any
 * of these itself.
 */
export const ADMISSION_BLOCKING_CONDITIONS: Record<string, string[]> = {
  medicine: ['Entrance test (MSAT/ISAT/BMAT/UCAT, varies by university)', 'Interview (MMI)', 'Age ≥18'],
  dentistry: ['Interview'],
  nursing: ['Health screening', 'Interview'],
  architecture: ['Portfolio may be required'],
  arts: ['Portfolio and/or interview'],
  vetmed: ['Interview', 'Work/animal-handling experience valued'],
};
