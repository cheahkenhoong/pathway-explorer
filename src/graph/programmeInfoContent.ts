/**
 * Mock "rich programme/university info" content for ProgrammeInfoButton.tsx's popup — invented,
 * best-effort placeholder detail (registration/ancillary fees, intake periods, campus, modules,
 * university USPs) since none of this is sourced anywhere in this dataset, per explicit user
 * direction ("make up the information... best effort basis"). Deterministic per seed (same hash
 * approach as graph/courses.ts's own hashString/pickDistinctIndices — independent copy per this
 * codebase's "independent literal copies over coupling" convention) so the same course/university
 * always shows the same made-up figures instead of reshuffling on every popup open.
 */

/** Small stable string hash (djb2-ish) — see graph/courses.ts's identical copy for the same
 * rationale (deterministic, not cryptographic, just needs to spread seeds across a pool). */
function hashString(value: string): number {
  let hash = 5381;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 33 + value.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function pick<T>(seed: string, pool: T[]): T {
  return pool[hashString(seed) % pool.length];
}

/** Walks forward re-hashing a `${seed}#${attempt}` suffix until `count` distinct pool indices are
 * collected — same approach as graph/courses.ts's pickDistinctIndices. */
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

const REGISTRATION_FEE_POOL_MYR = [300, 500, 750, 1000, 1200];
const ANCILLARY_FEE_POOL_MYR = [1500, 2200, 3000, 3800, 4500];
const FALLBACK_GROSS_FEE_POOL_MYR = [28000, 35000, 42000, 55000, 68000];
/* Plain "and" rather than "&" — this string flows into ProgrammeInfoButton.tsx's mock full-page
 * builder as raw (unescaped) HTML alongside real markup tags, so a literal ampersand here would
 * need its own escaping; simplest to just not use one in authored content we control. */
const INTAKE_PERIOD_POOL = [
  'February and September',
  'January, May and September',
  'March and August',
  'February, July and October',
  'January and July',
];

const MODULE_TEMPLATES = [
  'Introduction to {field}',
  'Research Methods in {field}',
  '{field} in Practice',
  'Industry Project in {field}',
  'Professional Ethics in {field}',
  'Advanced Topics in {field}',
  'Fundamentals of {field}',
  'Contemporary Issues in {field}',
  'Applied {field} Techniques',
  'Capstone Project — {field}',
];

export interface ProgrammeInfoDetails {
  grossFeeMYR: number;
  registrationFeeMYR: number;
  ancillaryFeeMYR: number;
  intakePeriods: string;
  campusLabel: string;
  modules: string[];
}

/** `seed` should uniquely identify the (programme, institution[, course]) combination being
 * described — e.g. a selectedCourseId when one exists, else `${graphNodeId}:${institutionId}` —
 * so the same card always regenerates the same figures. `grossFeeMYR` is passed in from the
 * REAL offering data already computed elsewhere when available; only falls back to an invented
 * figure when nothing real exists (e.g. a custom/unlisted institution). */
export function fakeProgrammeDetails(seed: string, fieldDisplayName: string, campuses: string[], grossFeeMYR: number | null): ProgrammeInfoDetails {
  const moduleIndices = pickDistinctIndices(`${seed}:modules`, MODULE_TEMPLATES.length, 5);
  return {
    grossFeeMYR: grossFeeMYR ?? pick(`${seed}:fee`, FALLBACK_GROSS_FEE_POOL_MYR),
    registrationFeeMYR: pick(`${seed}:reg`, REGISTRATION_FEE_POOL_MYR),
    ancillaryFeeMYR: pick(`${seed}:anc`, ANCILLARY_FEE_POOL_MYR),
    intakePeriods: pick(`${seed}:intake`, INTAKE_PERIOD_POOL),
    campusLabel: campuses.length > 0 ? pick(`${seed}:campus`, campuses) : 'Main Campus',
    modules: moduleIndices.map((i) => MODULE_TEMPLATES[i].replace(/\{field\}/g, fieldDisplayName)),
  };
}

const USP_TEMPLATES = [
  'Small class sizes with a strong student-to-lecturer ratio',
  'State-of-the-art labs and learning facilities',
  'Strong industry partnerships and internship placements',
  'Active student clubs, societies and campus life',
  'Dedicated career services and job placement support',
  'Modern library and 24-hour study spaces',
  'International student exchange programmes',
  'Scholarships and financial aid options for eligible students',
];

export interface UniversityProfileContent {
  description: string;
  usps: string[];
}

export interface UniversityProfileFacts {
  qsRank: number | null;
  isPublic: boolean;
  isGo8: boolean;
  isRussellGroup: boolean;
  isResearchUniversity: boolean;
}

/** Blends real facts (ranking, public/private, Go8/Russell Group, research-university status —
 * see graph/institutionInfo.ts's resolveInstitutionInfo) into a generated description, so only
 * the qualitative marketing copy is invented, not the underlying facts themselves. */
export function fakeUniversityProfile(seed: string, institutionName: string, facts: UniversityProfileFacts): UniversityProfileContent {
  const rankClause = facts.qsRank ? ` and is ranked #${facts.qsRank} in the QS World University Rankings 2026` : '';
  const typeClause = facts.isPublic
    ? 'a public university'
    : facts.isGo8
      ? "a member of Australia's Go8 research-intensive universities"
      : facts.isRussellGroup
        ? "a member of the UK's Russell Group"
        : facts.isResearchUniversity
          ? 'a recognised research university'
          : 'a well-established private university';
  const description = `${institutionName} is ${typeClause}${rankClause}, known for its vibrant campus community and strong graduate outcomes.`;
  const uspIndices = pickDistinctIndices(`${seed}:usps`, USP_TEMPLATES.length, 4);
  return { description, usps: uspIndices.map((i) => USP_TEMPLATES[i]) };
}
