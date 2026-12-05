/**
 * Mock course/programme catalog — Degree & Master's level, all 32 fields. Generalizes what used
 * to be graph/specialisations.ts (Business/Computer Science degree-only, 2 variants) to every
 * field and both levels, with 3 named variants plus an always-present "General" fallback.
 *
 * Rather than hand-authoring per-institution entries, each (field, level, institution) triple
 * gets a stable, varied trio drawn from one researched modifier pool per field via a deterministic
 * hash of its graph node id — reproducible across renders/saves, and spread across the pool rather
 * than clustering (same approach specialisations.ts used, extended from pairs to triples and from
 * 2 fields to all 32). Fees/duration are unaffected — this is a display-only refinement on top of
 * the existing institution offering (per explicit user direction: "make the programme options
 * same"), covering Degree and Master's level only.
 *
 * Course names deliberately do NOT parse fields.json's `typical_award` (real but inconsistent —
 * "BSc CS", "Dip/BA Culinary Arts", bare "Psychology"/"Nursing" with no prefix at all) — a
 * `Bachelor of ${field}` / `Master of ${field}` template sidesteps that mess entirely. The
 * "General" entry instead reuses real sourced data (Edge.offeringCourseName) where available.
 */

export type CourseLevel = 'degree' | 'master';

export type CourseSlot = 'general' | 0 | 1 | 2;

export interface CourseOption {
  slot: CourseSlot;
  name: string;
  modifier: string | null;
  entryRequirements: string;
  intro: string;
}

export interface CourseCatalogParams {
  fieldId: string;
  fieldDisplayName: string;
  level: CourseLevel;
  institutionGraphNodeId: string;
  institutionName: string;
  offeringCourseName: string | null;
}

/** Shared across every field, appended to that field's own pool — every field ends up with 10
 * candidates to draw its 3 named variants from. */
const GENERIC_MODIFIERS = ['Data Analytics', 'Sustainability', 'Entrepreneurship', 'Digital Innovation', 'Global Practice'];

/** One 5-entry pool per field, hand-authored to read as plausible real specialisation tracks.
 * Business/Computer Science reuse the exact 8 strings graph/specialisations.ts used (verbatim),
 * split back into a 5+3 shape isn't required — the full 8 is simply used as that field's own pool
 * before GENERIC_MODIFIERS is appended. */
const MODIFIER_POOL: Record<string, string[]> = {
  business: [
    'Marketing',
    'Finance',
    'Human Resource Management',
    'International Business',
    'Accounting',
    'Business Analytics',
    'Entrepreneurship',
    'Digital Marketing',
  ],
  compsci: [
    'Networking',
    'Cloud Computing',
    'Cybersecurity',
    'Artificial Intelligence',
    'Data Science',
    'Software Engineering',
    'Game Development',
    'Human-Computer Interaction',
  ],
  medicine: ['Global Health', 'Surgery Foundations', 'Emergency Medicine', 'Paediatrics', 'Public Health'],
  zoology: ['Wildlife Conservation', 'Marine Zoology', 'Animal Behaviour', 'Primatology', 'Ecology'],
  forensic: ['Forensic Biology', 'Digital Forensics', 'Crime Scene Investigation', 'Forensic Toxicology', 'Forensic Chemistry'],
  marine_bio: ['Oceanography', 'Coral Reef Ecology', 'Marine Conservation', 'Fisheries Science', 'Marine Genomics'],
  env_sci: ['Climate Change', 'Environmental Management', 'Conservation Ecology', 'Sustainable Development', 'Geographic Information Systems'],
  neuroscience: ['Cognitive Neuroscience', 'Molecular Neuroscience', 'Psychology', 'Computational Neuroscience', 'Neuropharmacology'],
  genetics: ['Genomics', 'Bioinformatics', 'Molecular Biology', 'Genetic Counselling', 'Evolutionary Genetics'],
  astrophysics: ['Cosmology', 'Planetary Science', 'Space Instrumentation', 'Data Science', 'Theoretical Physics'],
  geology: ['Geophysics', 'Petroleum Geology', 'Environmental Geoscience', 'Volcanology', 'Palaeontology'],
  sports_sci: ['Sports Coaching', 'Strength and Conditioning', 'Sports Nutrition', 'Biomechanics', 'Exercise Physiology'],
  conservation: ['Zoology', 'Ecology', 'Wildlife Management', 'Marine Conservation', 'Animal Behaviour'],
  criminology: ['Forensic Psychology', 'Policing', 'Cybercrime', 'Criminal Justice', 'Sociology'],
  aerospace: ['Space Systems', 'Avionics', 'Aerodynamics', 'Propulsion', 'Unmanned Aerial Systems'],
  paramedic: ['Critical Care', 'Emergency Response', 'Community Health', 'Clinical Practice', 'Disaster Management'],
  speech_path: ['Paediatric Speech', 'Audiology', 'Neurological Rehabilitation', 'Linguistics', 'Swallowing Disorders'],
  mining_eng: ['Mineral Processing', 'Mine Geotechnics', 'Resources Management', 'Mine Ventilation', 'Sustainable Mining'],
  agri_sci: ['Crop Science', 'Animal Production', 'Agribusiness', 'Soil Science', 'Sustainable Farming'],
  dentistry: ['Oral Surgery', 'Orthodontics', 'Paediatric Dentistry', 'Periodontics', 'Dental Public Health'],
  health: ['Nutrition & Dietetics', 'Public Health', 'Exercise Science', 'Occupational Therapy', 'Health Promotion'],
  psychology: [
    'Clinical Psychology',
    'Counselling Psychology',
    'Organisational Psychology',
    'Developmental Psychology',
    'Forensic Psychology',
  ],
  pharmacy: ['Clinical Pharmacy', 'Pharmaceutical Chemistry', 'Industrial Pharmacy', 'Pharmacology', 'Community Pharmacy Practice'],
  nursing: ['Critical Care Nursing', 'Community Health Nursing', 'Paediatric Nursing', 'Mental Health Nursing', 'Midwifery'],
  law: ['Corporate Law', 'Criminal Law', 'International Law', 'Intellectual Property Law', 'Human Rights Law'],
  engineering: ['Robotics', 'Sustainable Engineering', 'Manufacturing Systems', 'Systems Engineering', 'Renewable Energy'],
  mech_eng: ['Automotive Engineering', 'Aerospace Systems', 'Thermofluids', 'Robotics & Automation', 'Manufacturing Engineering'],
  ee_eng: ['Power Systems', 'Telecommunications', 'Embedded Systems', 'Control Systems', 'Renewable Energy Systems'],
  civil_eng: [
    'Structural Engineering',
    'Transportation Engineering',
    'Geotechnical Engineering',
    'Water Resources Engineering',
    'Construction Management',
  ],
  architecture: ['Urban Design', 'Sustainable Architecture', 'Interior Architecture', 'Landscape Architecture', 'Heritage Conservation'],
  accounting: ['Forensic Accounting', 'Taxation', 'Auditing & Assurance', 'Corporate Finance', 'Management Accounting'],
  cyber: ['Network Security', 'Digital Forensics', 'Penetration Testing', 'Cloud Security', 'Security Operations'],
  ai: ['Machine Learning', 'Robotics & Automation', 'Computer Vision', 'Natural Language Processing', 'Data Engineering'],
  arts: ['Graphic Design', 'Film & Animation', 'Fine Art', 'Fashion Design', 'Creative Writing'],
  hospitality: ['Hotel Operations', 'Event Management', 'Tourism Management', 'Culinary Management', 'Resort Management'],
  culinary: ['Pastry & Baking', 'International Cuisine', 'Culinary Innovation', 'Food & Beverage Management', 'Culinary Nutrition'],
  logistics: ['Supply Chain Analytics', 'Procurement Management', 'Maritime Logistics', 'Warehousing & Distribution', 'Operations Management'],
  vetmed: [
    'Small Animal Practice',
    'Large Animal Practice',
    'Veterinary Surgery',
    'Wildlife Conservation Medicine',
    'Animal Nutrition',
  ],
  biomed: ['Molecular Biomedicine', 'Immunology', 'Genetics', 'Physiology', 'Cancer Biology'],
  biotech: ['Industrial Biotechnology', 'Genetic Engineering', 'Bioinformatics', 'Agricultural Biotechnology', 'Pharmaceutical Biotechnology'],
  mls: ['Clinical Microbiology', 'Haematology', 'Clinical Biochemistry', 'Immunohaematology', 'Molecular Diagnostics'],
  physio: [
    'Sports Physiotherapy',
    'Neurological Rehabilitation',
    'Musculoskeletal Physiotherapy',
    'Paediatric Physiotherapy',
    'Cardiopulmonary Rehabilitation',
  ],
  datasci: ['Big Data Analytics', 'Machine Learning', 'Business Intelligence', 'Statistical Modelling', 'Data Engineering'],
  actuarial: ['Risk Management', 'Life Insurance Modelling', 'Investment Analysis', 'General Insurance', 'Pension Modelling'],
  qs: ['Cost Management', 'Construction Economics', 'Contract Administration', 'Project Management', 'Sustainability Assessment'],
  economics: ['Financial Economics', 'Development Economics', 'International Trade', 'Behavioural Economics', 'Econometrics'],
  education: ['Primary Education', 'Secondary Education', 'Special Needs Education', 'Educational Leadership', 'Curriculum Design'],
  ece: ['Special Needs Provision', 'Play-Based Learning', 'Early Literacy', 'Child Development', 'Preschool Leadership'],
};

function modifierPoolFor(fieldId: string): string[] {
  return [...(MODIFIER_POOL[fieldId] ?? []), ...GENERIC_MODIFIERS];
}

/** Small stable string hash (djb2-ish) — deterministic across runs/machines, not cryptographic,
 * just needs to spread (field, level, institution) triples across the pool without repeating. */
function hashString(value: string): number {
  let hash = 5381;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 33 + value.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/** Walks forward re-hashing a `${seed}#${attempt}` suffix until `count` distinct pool indices are
 * collected — simpler to extend to any count than arithmetic pair-picking, and just as stable. */
function pickDistinctIndices(seed: string, poolSize: number, count: number): number[] {
  const indices: number[] = [];
  let attempt = 0;
  while (indices.length < count && indices.length < poolSize) {
    const idx = hashString(`${seed}#${attempt}`) % poolSize;
    if (!indices.includes(idx)) indices.push(idx);
    attempt++;
  }
  return indices;
}

const LEVEL_LABEL: Record<CourseLevel, string> = { degree: 'Bachelor', master: 'Master' };

function courseName(fieldDisplayName: string, level: CourseLevel, modifier: string | null): string {
  const base = `${LEVEL_LABEL[level]} of ${fieldDisplayName}`;
  return modifier ? `${base} with ${modifier}` : base;
}

function entryRequirementsFor(level: CourseLevel, institutionName: string): string {
  const base =
    level === 'degree'
      ? 'Minimum SPM/STPM (or equivalent) with a credit in Mathematics'
      : "a relevant Bachelor's degree (CGPA 2.75+)";
  return `${base}, plus standard English proficiency requirements for ${institutionName}.`;
}

function introFor(name: string, institutionName: string, fieldDisplayName: string, modifier: string | null): string {
  if (!modifier) {
    return `${name} at ${institutionName} covers the standard ${fieldDisplayName} curriculum, giving graduates a broad foundation across the field.`;
  }
  return `${name} at ${institutionName} blends the core ${fieldDisplayName} curriculum with a focused track in ${modifier}, preparing graduates for roles across the ${fieldDisplayName.toLowerCase()} sector.`;
}

/** Degree/Master's ids only — MY ids are bare ('degree-business', 'master-business'), UK/AU are
 * country-prefixed ('uk-degree-business', 'au-master-business'). Foundation/Diploma/Certificate/
 * PhD are out of scope (confirmed with the user) and always return false. */
export function isCourseLevelGraphNodeId(graphNodeId: string): boolean {
  return courseLevelFromGraphNodeId(graphNodeId) !== null;
}

function courseLevelFromGraphNodeId(graphNodeId: string): CourseLevel | null {
  if (graphNodeId.startsWith('degree-') || graphNodeId.startsWith('uk-degree-') || graphNodeId.startsWith('au-degree-')) {
    return 'degree';
  }
  if (graphNodeId.startsWith('master-') || graphNodeId.startsWith('uk-master-') || graphNodeId.startsWith('au-master-')) {
    return 'master';
  }
  return null;
}

/** Always 4 entries: a 'general' fallback (using the institution's real offeringCourseName when
 * known) plus 3 distinct named variants stable for this exact (field, level, institution) triple. */
export function coursesFor(params: CourseCatalogParams): CourseOption[] {
  const { fieldId, fieldDisplayName, level, institutionGraphNodeId, institutionName, offeringCourseName } = params;
  const pool = modifierPoolFor(fieldId);
  const generalName = offeringCourseName ?? courseName(fieldDisplayName, level, null);
  const general: CourseOption = {
    slot: 'general',
    name: generalName,
    modifier: null,
    entryRequirements: entryRequirementsFor(level, institutionName),
    intro: introFor(generalName, institutionName, fieldDisplayName, null),
  };

  const seed = `${fieldId}:${level}:${institutionGraphNodeId}`;
  const indices = pickDistinctIndices(seed, pool.length, 3);
  const named: CourseOption[] = indices.map((poolIndex, slotIndex) => {
    const modifier = pool[poolIndex];
    const name = courseName(fieldDisplayName, level, modifier);
    return {
      slot: slotIndex as 0 | 1 | 2,
      name,
      modifier,
      entryRequirements: entryRequirementsFor(level, institutionName),
      intro: introFor(name, institutionName, fieldDisplayName, modifier),
    };
  });

  return [general, ...named];
}

/** Composite id round-tripping a course selection through session-scoped persistence — nothing
 * but this string needs to be stored, since resolveSelectedCourse re-derives the full CourseOption
 * via coursesFor. Assumes graph node ids and institution graph node ids never themselves contain
 * ':' (true throughout this dataset — ids use hyphens). */
export function buildCourseId(graphNodeId: string, institutionGraphNodeId: string, slot: CourseSlot): string {
  return `${graphNodeId}:${institutionGraphNodeId}:${slot}`;
}

interface ParsedCourseId {
  graphNodeId: string;
  institutionGraphNodeId: string;
  slot: CourseSlot;
}

function parseCourseId(courseId: string): ParsedCourseId | null {
  const parts = courseId.split(':');
  if (parts.length !== 3) return null;
  const [graphNodeId, institutionGraphNodeId, rawSlot] = parts;
  if (!graphNodeId || !institutionGraphNodeId) return null;
  if (rawSlot === 'general') return { graphNodeId, institutionGraphNodeId, slot: 'general' };
  if (rawSlot === '0' || rawSlot === '1' || rawSlot === '2') {
    return { graphNodeId, institutionGraphNodeId, slot: Number(rawSlot) as 0 | 1 | 2 };
  }
  return null;
}

/** Re-derives the full CourseOption a stored `selectedCourseId` refers to — returns null for a
 * malformed id, or one whose embedded graphNodeId/institutionGraphNodeId no longer match the
 * current node/institution (defensive staleness guard, e.g. after an institution change that
 * should have cleared the selection but didn't for some reason). `level` is parsed from the
 * embedded graphNodeId rather than passed in, since it's fully determined by it. */
export function resolveSelectedCourse(
  selectedCourseId: string,
  params: Omit<CourseCatalogParams, 'level'> & { graphNodeId: string },
): CourseOption | null {
  const parsed = parseCourseId(selectedCourseId);
  if (!parsed) return null;
  if (parsed.graphNodeId !== params.graphNodeId || parsed.institutionGraphNodeId !== params.institutionGraphNodeId) return null;
  const level = courseLevelFromGraphNodeId(parsed.graphNodeId);
  if (!level) return null;
  const courses = coursesFor({ ...params, level });
  return courses.find((c) => c.slot === parsed.slot) ?? null;
}
