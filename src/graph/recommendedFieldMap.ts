/**
 * Hand-authored mapping from the Recommended Pathways dataset's 10 field-of-study ids
 * (src/pathway-data/recommended/pathways.json's `fieldOfStudyId`) to this app's own (much larger,
 * 32-field) field taxonomy (src/pathway-data/fields.json). Two dataset fields deliberately combine
 * what this app models as several separate fields — `engineering-mech-elec-civil` maps to the
 * app's single generic 'engineering' field rather than splitting into mech_eng/ee_eng/civil_eng
 * (the dataset doesn't distinguish which discipline a given pathway record is for), and
 * `culinary-arts-and-hospitality` maps to 'culinary' alone (the dataset's own domain notes are
 * culinary-specific — "Diploma is a legitimate terminal qualification", "no foundation stage" —
 * not hospitality's). Every target id is confirmed to exist in src/pathway-data/fields.json.
 */
export const RECOMMENDED_FIELD_MAP: Record<string, string> = {
  'medicine-mbbs': 'medicine',
  'law-llb': 'law',
  'engineering-mech-elec-civil': 'engineering',
  'accounting-and-finance': 'accounting',
  architecture: 'architecture',
  'computer-science-ai': 'compsci',
  pharmacy: 'pharmacy',
  psychology: 'psychology',
  'culinary-arts-and-hospitality': 'culinary',
  'business-management': 'business',
};
