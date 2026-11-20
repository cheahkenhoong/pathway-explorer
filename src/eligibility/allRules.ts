import type { EligibilityRule } from '../types/eligibility';
import { generateDataDrivenEligibilityRules } from './rules.dataDriven';
import { generateResearchEligibilityRules } from './rules.research';
import { generateUkEligibilityRules } from './ukEligibility';
import { generateAuEligibilityRules } from './auEligibility';
import { fieldIds } from '../data/seed';

// Research-sourced rules (rules.research.ts) take priority for every field the workbook covers —
// findRule() returns the first nodeId match, so generateDataDrivenEligibilityRules' output for
// those same fields is present but unreachable, kept only as the fallback for 'education' (the
// one field with no matching workbook entry — see RESEARCH_FIELD_NAME_BY_ID's doc comment).
export const allEligibilityRules: EligibilityRule[] = [
  ...generateResearchEligibilityRules(fieldIds),
  ...generateDataDrivenEligibilityRules(fieldIds),
];
export const allUkEligibilityRules: EligibilityRule[] = generateUkEligibilityRules();
export const allAuEligibilityRules: EligibilityRule[] = generateAuEligibilityRules();
