/**
 * Typed re-exports of src/pathway-data/research/*.json — mirrors graph/ukPathwayData.ts's
 * pattern. Import as-is, never mutate.
 */
import masterRulesJson from '../pathway-data/research/master_rules.json';
import secondaryPathwayGatesJson from '../pathway-data/research/secondary_pathway_gates.json';
import qualificationScoringJson from '../pathway-data/research/qualification_scoring.json';
import type { MasterRuleRow, SecondaryPathwayGateRow, QualificationScoringRow } from '../engines/researchTypes';

export const masterRules = masterRulesJson as unknown as MasterRuleRow[];
export const secondaryPathwayGates = secondaryPathwayGatesJson as unknown as SecondaryPathwayGateRow[];
export const qualificationScoring = qualificationScoringJson as unknown as QualificationScoringRow[];

/**
 * App field id -> the workbook's field name, for the 31 of this app's 32 fields that have an
 * exact name match in the research workbook (hand-verified, not fuzzy-matched, so a mismatch
 * fails loudly instead of silently). `education` is deliberately absent — the workbook splits
 * it into "Education (Maths)"/"Education (Science)" with no generic "Education" row, so it
 * keeps using entry_rules.json via rules.dataDriven.ts instead (see rules.research.ts).
 *
 * The workbook's other 12 fields (Chemical/Computer Engineering, Building Surveying, Geomatics,
 * Occupational Therapy, Radiography, Environmental Science, Pure Biology/Chemistry/Physics,
 * Statistics) have no match here because this app's graph has no fee/institution data for them
 * at all — generateFieldGraph.ts never creates nodes for a field with no fees.json entry, so
 * there would be nothing to attach a rule to.
 */
export const RESEARCH_FIELD_NAME_BY_ID: Record<string, string> = {
  medicine: 'Medicine',
  dentistry: 'Dentistry',
  health: 'Health Sciences',
  psychology: 'Psychology',
  pharmacy: 'Pharmacy',
  nursing: 'Nursing',
  law: 'Law',
  engineering: 'Engineering',
  mech_eng: 'Mechanical Engineering',
  ee_eng: 'Electrical & Electronics Engineering',
  civil_eng: 'Civil Engineering',
  architecture: 'Architecture',
  accounting: 'Accounting',
  compsci: 'Computer Science',
  cyber: 'Cyber Security',
  ai: 'Artificial Intelligence',
  business: 'Business',
  arts: 'Arts, Design and Media',
  hospitality: 'Hospitality',
  culinary: 'Culinary Arts',
  logistics: 'Logistics and Supply Chain Management',
  vetmed: 'Veterinary Medicine',
  biomed: 'Biomedical Science',
  biotech: 'Biotechnology',
  mls: 'Medical Laboratory Science',
  physio: 'Physiotherapy',
  datasci: 'Data Science',
  actuarial: 'Actuarial Science',
  qs: 'Quantity Surveying',
  economics: 'Economics',
  ece: 'Early Childhood Education',
  // Fields taught only overseas borrow the closest workbook row for their subject and grade bars:
  env_sci: 'Environmental Science',
  zoology: 'Pure Biology',
  marine_bio: 'Pure Biology',
  genetics: 'Pure Biology',
  neuroscience: 'Pure Biology',
  conservation: 'Pure Biology',
  astrophysics: 'Pure Physics',
  forensic: 'Pure Chemistry',
};

/** All master_rules.json rows for one app field id, or [] if this field isn't in the research
 * workbook (see RESEARCH_FIELD_NAME_BY_ID's doc comment for why 'education' and others aren't). */
export function masterRulesForField(fieldId: string): MasterRuleRow[] {
  const researchName = RESEARCH_FIELD_NAME_BY_ID[fieldId];
  if (!researchName) return [];
  return masterRules.filter((r) => r.field === researchName);
}

/** The one row for (field, qualifying programme), or undefined if this field/programme
 * combination isn't in the research workbook. */
export function masterRuleFor(fieldId: string, programme: string): MasterRuleRow | undefined {
  return masterRulesForField(fieldId).find((r) => r.programme === programme);
}

export function secondaryPathwayGateFor(fieldId: string): SecondaryPathwayGateRow | undefined {
  const researchName = RESEARCH_FIELD_NAME_BY_ID[fieldId];
  if (!researchName) return undefined;
  return secondaryPathwayGates.find((r) => r.field === researchName);
}
