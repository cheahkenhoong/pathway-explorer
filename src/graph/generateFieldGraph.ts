/**
 * Generates GraphNode/Edge data for all 32 fields x 26 institutions x 5 levels from
 * src/pathway-data/*.json — replaces the hand-picked institution/field numbers that used to
 * live in data/seed/*.ts. No fee, duration, or course-name value here is hard-coded; every
 * number comes from fees.json via engines/pathways.ts's institutionsOffering().
 */
import type { Edge, GraphNode } from '../types/graph';
import type { Level, PreuProvidersEntry } from '../engines/types';
import { LEVEL_ORDER, institutionsOffering } from '../engines/pathways';
import { entryRules, fees, fields, preuProgrammes, universities } from './pathwayData';

/**
 * Every generic, cross-field pre-U route (Appendix C) not tied to one institution the way
 * Foundation/Diploma/Degree/Master/PhD are (those cost per (field, institution, level) cell in
 * fees.json). Six of these routes — see PREU_PROVIDER_ROUTE_IDS below — DO have real
 * per-institution data in preu_programmes.json's `providers` map, wired into institution edges
 * further down; the `costRange` here is only the fallback used for routes with no such data
 * (STPM/Matrikulasi are government-run, not tied to a private college; UEC likewise has no
 * `providers` entry) or if a provider-backed route somehow ends up with zero parseable entries.
 */
const GENERIC_PREU_ROUTES: { id: string; name: string; description: string; costRange: { minMYR: number; maxMYR: number } }[] = [
  {
    id: 'stpm',
    name: 'STPM',
    description:
      'Sijil Tinggi Persekolahan Malaysia — the government pre-university route, taken at government schools/matriculation colleges rather than a specific private university.',
    costRange: { minMYR: 500, maxMYR: 3000 },
  },
  {
    id: 'a_level',
    name: 'A-Level',
    description: 'Cambridge/UK A-Level, run by private colleges. Fees vary by provider — shown here as an indicative range, not a per-institution breakdown.',
    costRange: { minMYR: 28000, maxMYR: 52000 },
  },
  {
    id: 'ibdp',
    name: 'IBDP',
    description: 'International Baccalaureate Diploma Programme, run by IB World Schools. Scored out of 45 points, not letter grades.',
    costRange: { minMYR: 45000, maxMYR: 75000 },
  },
  {
    id: 'ausmat',
    name: 'AUSMAT',
    description: 'Australian Matriculation, based on the Western Australian Certificate of Education. Scored as an ATAR (0–99.95), not letter grades.',
    costRange: { minMYR: 28000, maxMYR: 46000 },
  },
  {
    id: 'sace',
    name: 'SACE/SAM',
    description: 'South Australian Certificate of Education. Scored as an ATAR (0–99.95), not letter grades.',
    costRange: { minMYR: 35000, maxMYR: 50000 },
  },
  {
    id: 'cimp',
    name: 'CIMP',
    description: 'Canadian International Matriculation Programme (Ontario curriculum). Scored as a percentage average, not letter grades.',
    costRange: { minMYR: 32000, maxMYR: 46000 },
  },
  {
    id: 'mufy',
    name: 'MUFY',
    description: 'Monash University Foundation Year. Scored as a percentage average, not letter grades.',
    costRange: { minMYR: 38000, maxMYR: 42000 },
  },
  {
    id: 'matrikulasi',
    name: 'Matrikulasi (MOE)',
    description: 'Ministry of Education matriculation colleges — a government-run alternative to STPM. Scored as a CGPA out of 4.00.',
    costRange: { minMYR: 500, maxMYR: 3000 },
  },
  {
    id: 'uec',
    name: 'UEC (Senior)',
    description:
      'Unified Examination Certificate, Senior Middle 3 — the pre-university-level qualification taken by students of Chinese independent secondary schools, roughly equivalent to STPM/A-Level for university entry. Scored per-subject on a 9-band scale (A1 best, F9 fail), not the SPM letter scale.',
    costRange: { minMYR: 3000, maxMYR: 9000 },
  },
];

/** The generic pre-U route ids, for consumers that need the list without a field prefix
 * (e.g. eligibility/rules.dataDriven.ts's SPM compulsory-gate rule generation). */
export const GENERIC_PREU_ROUTE_IDS = GENERIC_PREU_ROUTES.map((r) => r.id);

/** Foundation in Arts / Foundation in Science — broad, not-field-scoped Foundation options
 * (confirmed with the user), generated alongside the 32 field-specific foundation-{field} nodes
 * inside generateFieldGraph() below (they need the function's own preu_programmes.json provider
 * loop). Exported for eligibility/rules.research.ts + rules.dataDriven.ts's SPM compulsory-gate
 * loop, mirroring GENERIC_PREU_ROUTE_IDS's own export. Ids use a '-track' suffix (not just
 * 'foundation-arts'/'foundation-science') because 'arts' is itself a real field id — 'Arts,
 * Design & Media' — and 'foundation-arts' would silently collide with that field's own
 * foundation-{field} node id. */
export const FOUNDATION_TRACK_ROUTES: { id: string; name: string; description: string }[] = [
  {
    id: 'foundation-arts-track',
    name: 'Foundation (Arts track)',
    description:
      'A broad Foundation programme for students not yet committed to one field — leads on to arts/humanities/business-leaning degrees.',
  },
  {
    id: 'foundation-science-track',
    name: 'Foundation (Science track)',
    description:
      'A broad Foundation programme for students not yet committed to one field — leads on to science/engineering-leaning degrees; typically expects Mathematics plus at least two of Biology/Physics/Chemistry.',
  },
];
export const FOUNDATION_TRACK_ROUTE_IDS = FOUNDATION_TRACK_ROUTES.map((r) => r.id);

/** Fields real Malaysian/UK/AU institutions gate behind a Science-stream Foundation (Foundation
 * in Science / FIST), not accessible from a Foundation in Arts (FIA) — confirmed with the user:
 * Foundation (Arts track) must not connect to any of these fields' degree, while Foundation
 * (Science track) stays open to every field, unrestricted. Classified from fields.json's own
 * `typical_award` (BSc/BEng/MBBS/BDS/BPharm/DVM/BArch-style science/engineering/health awards),
 * hand-checked field by field since the award text isn't consistently formatted enough to pattern
 * -match automatically (e.g. Health Sciences' award lists "Biomed/Nutrition/Physio" rather than
 * literally containing "BSc"). Indicative, like every other classification table in this app.
 * Psychology, Computer Science, Cyber Security, and Data Science are confirmed with the user as
 * reachable from Foundation (Arts track) too — real admissions for these commonly accept an
 * Arts-stream Foundation, unlike the harder science/engineering/health gates below. Actuarial
 * Science and Quantity Surveying remain Science-track-only as the closer-to-the-boundary calls. */
export const SCIENCE_ENGINEERING_HEALTH_FIELD_IDS = new Set([
  // Overseas-only science, engineering and health fields (UK/Australia):
  'zoology',
  'forensic',
  'marine_bio',
  'env_sci',
  'neuroscience',
  'genetics',
  'astrophysics',
  'geology',
  'sports_sci',
  'conservation',
  'aerospace',
  'paramedic',
  'speech_path',
  'mining_eng',
  'agri_sci',
  'medicine',
  'dentistry',
  'health',
  'pharmacy',
  'nursing',
  'engineering',
  'mech_eng',
  'ee_eng',
  'civil_eng',
  'architecture',
  'ai',
  'vetmed',
  'biomed',
  'biotech',
  'mls',
  'physio',
  'actuarial',
  'qs',
]);

/** Routes with real per-institution provider data in preu_programmes.json's `providers` map —
 * everything else (STPM/Matrikulasi/UEC) is government/school-run, not tied to a specific
 * private college, so it keeps GENERIC_PREU_ROUTES' single indicative range with no institution
 * breakdown. `foundation` is also a `PreuProvidersEntry` key but is deliberately excluded here —
 * the field-specific foundation-{field} nodes already source richer, field-accurate data from
 * fees.json; wiring this generic text too would just show a second, less precise figure. */
const PREU_PROVIDER_ROUTE_IDS = new Set(['a_level', 'ausmat', 'sace', 'cimp', 'mufy', 'ibdp']);

/** Typed accessor into PreuProvidersEntry by route id — avoids an unsafe string-index cast,
 * since `route.id` is a plain string while PreuProvidersEntry's keys are a fixed literal set. */
function preuProviderValue(entry: PreuProvidersEntry, routeId: string): string | null {
  switch (routeId) {
    case 'a_level':
      return entry.a_level;
    case 'ausmat':
      return entry.ausmat;
    case 'sace':
      return entry.sace;
    case 'cimp':
      return entry.cimp;
    case 'mufy':
      return entry.mufy;
    case 'ibdp':
      return entry.ibdp;
    default:
      return null;
  }
}

/** Parses preu_programmes.json's free-text provider entries, e.g. "RM40k–52k · 1.5–2 yr (KDU
 * heritage)" -> a cost range, a duration range, and a note for the parenthetical — cost and
 * duration are matched independently since either can be present without the other. Some
 * entries are purely descriptive with no extractable figure at all (e.g. "School-level (Taylor's
 * Int'l School)") — those still come back with a note, so the institution shows up in the list
 * rather than being silently dropped, just without a fabricated number. */
function parsePreuProviderEntry(raw: string): {
  costRange?: { minMYR: number; maxMYR: number };
  durationMonths?: { minMonths: number; maxMonths: number };
  note?: string;
} {
  const parenMatch = raw.match(/\(([^)]*)\)/);
  const note = parenMatch ? parenMatch[1] : undefined;
  const cleaned = raw.replace(/\(.*?\)/g, '').trim();

  let costRange: { minMYR: number; maxMYR: number } | undefined;
  const costMatch = cleaned.match(/RM\s*([\d.]+)k(?:\s*[-–]\s*([\d.]+)k)?/i);
  if (costMatch) {
    const min = parseFloat(costMatch[1]) * 1000;
    const max = costMatch[2] ? parseFloat(costMatch[2]) * 1000 : min;
    costRange = { minMYR: Math.round(min), maxMYR: Math.round(max) };
  }

  let durationMonths: { minMonths: number; maxMonths: number } | undefined;
  const durationMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*(?:[-–]\s*(\d+(?:\.\d+)?))?\s*yr/i);
  if (durationMatch) {
    const min = Math.round(parseFloat(durationMatch[1]) * 12);
    const max = durationMatch[2] ? Math.round(parseFloat(durationMatch[2]) * 12) : min;
    durationMonths = { minMonths: min, maxMonths: max };
  }

  return { costRange, durationMonths, note };
}

/** Fields with existing hand-authored professional/career chains (see data/seed/fields/*.ts
 * and data/seed/psychology.ts) — the generator must not duplicate their reg-{field}/career-
 * {field} nodes, only the levels + institution edges those files hang their chain off of. */
const HAND_AUTHORED_CAREER_CHAINS = new Set(['medicine', 'law', 'engineering', 'architecture', 'accounting', 'psychology']);

/** Career titles for the fields that DON'T already have a hand-authored chain. Authored here
 * (not sourced from JSON — fields.json has no career-title field), documented as indicative. */
const CAREER_TITLES: Record<string, { name: string; summary: string }> = {
  dentistry: { name: 'Dentist', summary: 'Diagnoses and treats conditions of the teeth, gums, and mouth.' },
  pharmacy: { name: 'Pharmacist', summary: 'Dispenses medicines and advises patients on safe, effective use.' },
  nursing: { name: 'Registered Nurse', summary: 'Provides direct patient care and coordinates treatment in clinical settings.' },
  health: { name: 'Health Sciences Professional', summary: 'Works across biomedical science, nutrition, or physiotherapy roles.' },
  mech_eng: { name: 'Mechanical Engineer', summary: 'Designs and maintains mechanical systems and machinery.' },
  ee_eng: { name: 'Electrical & Electronic Engineer', summary: 'Designs and maintains electrical and electronic systems.' },
  civil_eng: { name: 'Civil Engineer', summary: 'Designs and oversees construction of infrastructure and buildings.' },
  compsci: { name: 'Software Engineer', summary: 'Designs, builds, and maintains software systems.' },
  cyber: { name: 'Cybersecurity Analyst', summary: 'Protects systems and data from security threats.' },
  ai: { name: 'AI / Machine Learning Engineer', summary: 'Builds and deploys machine learning systems.' },
  business: { name: 'Business Executive', summary: 'Works across management, marketing, or operations roles.' },
  arts: { name: 'Creative Professional', summary: 'Works across design, media, or the creative industries.' },
  hospitality: { name: 'Hospitality Manager', summary: 'Manages operations across hotels, resorts, and hospitality venues.' },
  culinary: { name: 'Chef', summary: 'Plans menus and leads food preparation in professional kitchens.' },
  logistics: { name: 'Logistics & Supply Chain Executive', summary: 'Coordinates the movement, storage, and distribution of goods.' },
  vetmed: { name: 'Veterinarian', summary: 'Diagnoses and treats illness and injury in animals.' },
  biomed: { name: 'Biomedical Scientist', summary: 'Conducts laboratory analysis supporting diagnosis and medical research.' },
  biotech: { name: 'Biotechnologist', summary: 'Applies biological processes to develop products in medicine, agriculture, and industry.' },
  mls: { name: 'Medical Laboratory Scientist', summary: 'Performs diagnostic tests on clinical samples in hospital and pathology labs.' },
  physio: { name: 'Physiotherapist', summary: 'Assesses and treats movement problems arising from injury, illness, or disability.' },
  datasci: { name: 'Data Scientist', summary: 'Analyses data to find patterns and inform business or research decisions.' },
  actuarial: { name: 'Actuary', summary: 'Assesses financial risk using mathematics, statistics, and financial theory.' },
  qs: { name: 'Quantity Surveyor', summary: 'Manages construction costs and contracts from planning through completion.' },
  economics: { name: 'Economist', summary: 'Analyses economic data and trends to inform policy or business decisions.' },
  education: { name: 'Teacher', summary: 'Plans and delivers lessons and assesses student progress in schools.' },
  ece: { name: 'Early Childhood Educator', summary: 'Plans and delivers learning activities for children in their early years.' },
};

/** Parses fees.json duration strings ("1 yr", "2-3 yr", "3 yr (Pt1)") into months. Strips
 * parenthetical notes rather than trying to parse them. */
function parseDurationMonths(raw: string): { minMonths: number; maxMonths: number } | undefined {
  const cleaned = raw.replace(/\(.*?\)/g, '').trim();
  if (!cleaned || cleaned === '—') return undefined;
  const range = cleaned.match(/(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*yr/);
  if (range) return { minMonths: Math.round(parseFloat(range[1]) * 12), maxMonths: Math.round(parseFloat(range[2]) * 12) };
  const single = cleaned.match(/(\d+(?:\.\d+)?)\s*yr/);
  if (single) {
    const months = Math.round(parseFloat(single[1]) * 12);
    return { minMonths: months, maxMonths: months };
  }
  return undefined;
}

function levelDisplayName(level: Level, field: { name: string; typical_award: string }): string {
  switch (level) {
    case 'foundation':
      return `Foundation (${field.name} track)`;
    case 'diploma':
      return `Diploma in ${field.name}`;
    case 'degree':
      return `Bachelor's — ${field.name} (${field.typical_award})`;
    case 'master':
      return `Master's — ${field.name}`;
    case 'phd':
      return `PhD — ${field.name}`;
  }
}

export interface GeneratedGraph {
  nodes: GraphNode[];
  edges: Edge[];
  /** Every foundation-{field}/diploma-{field}/stpm/a_level node id reachable directly from a
   * secondary qualification — consumed by eligibility/rules.secondary.ts so the SPM
   * compulsory-subject gate applies generically across every generated field, not just three
   * hard-coded ids. */
  secondaryEntryNodeIds: string[];
  fieldIds: string[];
}

export function generateFieldGraph(): GeneratedGraph {
  const nodes: GraphNode[] = [];
  const edges: Edge[] = [];
  const secondaryEntryNodeIds = new Set<string>(GENERIC_PREU_ROUTES.map((r) => r.id));

  for (const uni of universities) {
    nodes.push({
      id: `inst-${uni.id}`,
      type: 'institution',
      name: uni.name,
      description: `${uni.sector} — merit schemes: ${uni.schemes}`,
      countryOrigin: 'MY',
      countryDestination: 'MY',
    });
  }

  for (const route of GENERIC_PREU_ROUTES) {
    const catalogEntry = preuProgrammes.catalog.find((c) => c.id === route.id);
    const catalogDuration = catalogEntry ? parseDurationMonths(catalogEntry.duration) : undefined;

    let duration = catalogDuration ?? { minMonths: 12, maxMonths: 24 };
    let cost = route.costRange;
    let institutionCount: number | undefined;
    const providerEdges: Edge[] = [];

    if (PREU_PROVIDER_ROUTE_IDS.has(route.id)) {
      let minMonths = Infinity;
      let maxMonths = 0;
      let minCost = Infinity;
      let maxCost = 0;
      let offeringCount = 0;

      for (const [uniId, providerEntry] of Object.entries(preuProgrammes.providers)) {
        const raw = preuProviderValue(providerEntry, route.id);
        if (!raw) continue;
        offeringCount++;
        const parsed = parsePreuProviderEntry(raw);

        if (parsed.durationMonths) {
          minMonths = Math.min(minMonths, parsed.durationMonths.minMonths);
          maxMonths = Math.max(maxMonths, parsed.durationMonths.maxMonths);
        }
        if (parsed.costRange) {
          minCost = Math.min(minCost, parsed.costRange.minMYR);
          maxCost = Math.max(maxCost, parsed.costRange.maxMYR);
        }
        const midpointCostMYR = parsed.costRange
          ? Math.round((parsed.costRange.minMYR + parsed.costRange.maxMYR) / 2)
          : undefined;

        providerEdges.push({
          id: `e-${route.id}-inst-${uniId}`,
          from: route.id,
          to: `inst-${uniId}`,
          kind: 'OPTIONAL',
          validity: 'VALID',
          offeringDurationMonths: parsed.durationMonths?.minMonths,
          offeringCostMYR: midpointCostMYR,
          offeringCourseName: parsed.note,
        });
      }

      if (offeringCount > 0) institutionCount = offeringCount;
      if (Number.isFinite(minMonths)) duration = { minMonths, maxMonths };
      if (Number.isFinite(minCost)) cost = { minMYR: minCost, maxMYR: maxCost };
    }

    nodes.push({
      id: route.id,
      type: 'qualification',
      name: route.name,
      description: route.description,
      duration,
      cost,
      institutionCount,
      countryOrigin: 'MY',
      countryDestination: 'MY',
    });
    edges.push(...providerEdges);

    for (const secondaryId of ['spm', 'igcse', 'ibmyp']) {
      edges.push({ id: `e-${secondaryId}-${route.id}`, from: secondaryId, to: route.id, kind: 'OPTIONAL', validity: 'VALID' });
    }
  }

  // Foundation in Arts / Foundation in Science — additional, not-field-scoped Foundation options
  // for students who aren't committed to one field yet (confirmed with the user), alongside the
  // 32 field-specific foundation-{field} tracks below. Sourced from preu_programmes.json's own
  // generic 'foundation' provider entries (e.g. Sunway's "RM17k–30k · 1 yr (FIA/FIST)") — real
  // per-institution data that's otherwise unused, since field-specific foundation-{field} nodes
  // take priority when they exist (see PREU_PROVIDER_ROUTE_IDS's doc comment above). The two
  // tracks share this same institution/fee data (it isn't split by track in the source), so only
  // the eligibility checklist differs between them (see rules.research.ts/rules.dataDriven.ts).
  for (const route of FOUNDATION_TRACK_ROUTES) {
    let minMonths = Infinity;
    let maxMonths = 0;
    let minCost = Infinity;
    let maxCost = 0;
    let offeringCount = 0;
    const providerEdges: Edge[] = [];

    for (const [uniId, providerEntry] of Object.entries(preuProgrammes.providers)) {
      const raw = providerEntry.foundation;
      if (!raw) continue;
      offeringCount++;
      const parsed = parsePreuProviderEntry(raw);

      if (parsed.durationMonths) {
        minMonths = Math.min(minMonths, parsed.durationMonths.minMonths);
        maxMonths = Math.max(maxMonths, parsed.durationMonths.maxMonths);
      }
      if (parsed.costRange) {
        minCost = Math.min(minCost, parsed.costRange.minMYR);
        maxCost = Math.max(maxCost, parsed.costRange.maxMYR);
      }
      const midpointCostMYR = parsed.costRange ? Math.round((parsed.costRange.minMYR + parsed.costRange.maxMYR) / 2) : undefined;

      providerEdges.push({
        id: `e-${route.id}-inst-${uniId}`,
        from: route.id,
        to: `inst-${uniId}`,
        kind: 'OPTIONAL',
        validity: 'VALID',
        offeringDurationMonths: parsed.durationMonths?.minMonths,
        offeringCostMYR: midpointCostMYR,
        offeringCourseName: parsed.note,
      });
    }

    nodes.push({
      id: route.id,
      type: 'qualification',
      name: route.name,
      description: route.description,
      duration: Number.isFinite(minMonths) ? { minMonths, maxMonths } : undefined,
      cost: Number.isFinite(minCost) ? { minMYR: minCost, maxMYR: maxCost } : undefined,
      institutionCount: offeringCount > 0 ? offeringCount : undefined,
      countryOrigin: 'MY',
      countryDestination: 'MY',
    });
    edges.push(...providerEdges);

    for (const secondaryId of ['spm', 'igcse', 'ibmyp']) {
      edges.push({ id: `e-${secondaryId}-${route.id}`, from: secondaryId, to: route.id, kind: 'OPTIONAL', validity: 'VALID' });
    }
    secondaryEntryNodeIds.add(route.id);
  }

  for (const field of fields) {
    const fieldFees = fees[field.id];
    if (!fieldFees) continue;
    const entryRule = entryRules[field.id];

    const levelNodeIds: Partial<Record<Level, string>> = {};

    for (const level of LEVEL_ORDER) {
      const offeringUniIds = institutionsOffering(field.id, level, fees);
      if (offeringUniIds.length === 0) continue;

      const nodeId = `${level}-${field.id}`;
      levelNodeIds[level] = nodeId;

      let minMonths = Infinity;
      let maxMonths = 0;
      let minCost = Infinity;
      let maxCost = 0;
      for (const uniId of offeringUniIds) {
        const info = fieldFees[uniId][level];
        const parsed = parseDurationMonths(info.duration);
        if (parsed) {
          minMonths = Math.min(minMonths, parsed.minMonths);
          maxMonths = Math.max(maxMonths, parsed.maxMonths);
        }
        if (info.fee.value_rm != null) {
          minCost = Math.min(minCost, info.fee.value_rm);
          maxCost = Math.max(maxCost, info.fee.value_rm);
        }
      }
      const scholarshipEligibleCount = offeringUniIds.filter(
        (id) => universities.find((u) => u.id === id)?.scholarship_profile !== 'PUBLIC',
      ).length;

      nodes.push({
        id: nodeId,
        type: level === 'foundation' || level === 'diploma' ? 'qualification' : 'programme',
        name: levelDisplayName(level, field),
        description: `${field.name} at ${level} level. Course names and fees vary by institution — pick one below to see its fixed figures.`,
        duration: Number.isFinite(minMonths) ? { minMonths, maxMonths } : undefined,
        cost: Number.isFinite(minCost) ? { minMYR: minCost, maxMYR: maxCost } : undefined,
        institutionCount: offeringUniIds.length,
        scholarshipCount: field.id === 'medicine' || field.id === 'dentistry' ? 0 : scholarshipEligibleCount,
        countryOrigin: 'MY',
        countryDestination: 'MY',
        field: field.id,
      });

      for (const uniId of offeringUniIds) {
        const info = fieldFees[uniId][level];
        const parsed = parseDurationMonths(info.duration);
        edges.push({
          id: `e-${nodeId}-inst-${uniId}`,
          from: nodeId,
          to: `inst-${uniId}`,
          kind: 'OPTIONAL',
          validity: 'VALID',
          offeringDurationMonths: parsed?.minMonths,
          offeringCostMYR: info.fee.value_rm ?? undefined,
          offeringCourseName: info.course_name,
        });
      }
    }

    // Secondary → Foundation/Diploma (SPM/IGCSE/IB-MYP all feed these generically).
    for (const secondaryId of ['spm', 'igcse', 'ibmyp']) {
      if (levelNodeIds.foundation) {
        edges.push({
          id: `e-${secondaryId}-${levelNodeIds.foundation}`,
          from: secondaryId,
          to: levelNodeIds.foundation,
          kind: 'OPTIONAL',
          validity: 'VALID',
        });
      }
      if (levelNodeIds.diploma) {
        edges.push({
          id: `e-${secondaryId}-${levelNodeIds.diploma}`,
          from: secondaryId,
          to: levelNodeIds.diploma,
          kind: 'OPTIONAL',
          validity: 'VALID',
        });
      }
    }
    if (levelNodeIds.foundation) secondaryEntryNodeIds.add(levelNodeIds.foundation);
    if (levelNodeIds.diploma) secondaryEntryNodeIds.add(levelNodeIds.diploma);

    // Foundation/Diploma/STPM/A-Level → Degree. Only Diploma carries credit transfer.
    if (levelNodeIds.degree) {
      if (levelNodeIds.foundation) {
        edges.push({
          id: `e-${levelNodeIds.foundation}-${levelNodeIds.degree}`,
          from: levelNodeIds.foundation,
          to: levelNodeIds.degree,
          kind: 'OPTIONAL',
          validity: 'VALID',
        });
      }
      if (levelNodeIds.diploma) {
        edges.push({
          id: `e-${levelNodeIds.diploma}-${levelNodeIds.degree}`,
          from: levelNodeIds.diploma,
          to: levelNodeIds.degree,
          kind: 'OPTIONAL',
          validity: 'VALID',
          advancedStandingMonths: 12,
        });
      }
      for (const route of GENERIC_PREU_ROUTES) {
        edges.push({
          id: `e-${route.id}-${levelNodeIds.degree}`,
          from: route.id,
          to: levelNodeIds.degree,
          kind: 'OPTIONAL',
          validity: 'VALID',
        });
      }
      for (const route of FOUNDATION_TRACK_ROUTES) {
        // Foundation (Arts track) can't progress into a Science/Engineering/Healthcare degree —
        // Foundation (Science track) has no such restriction.
        if (route.id === 'foundation-arts-track' && SCIENCE_ENGINEERING_HEALTH_FIELD_IDS.has(field.id)) continue;
        edges.push({
          id: `e-${route.id}-${levelNodeIds.degree}`,
          from: route.id,
          to: levelNodeIds.degree,
          kind: 'OPTIONAL',
          validity: 'VALID',
        });
      }
    }

    // Degree → Master → PhD.
    if (levelNodeIds.degree && levelNodeIds.master) {
      edges.push({
        id: `e-${levelNodeIds.degree}-${levelNodeIds.master}`,
        from: levelNodeIds.degree,
        to: levelNodeIds.master,
        kind: 'OPTIONAL',
        validity: 'VALID',
      });
    }
    if (levelNodeIds.master && levelNodeIds.phd) {
      edges.push({
        id: `e-${levelNodeIds.master}-${levelNodeIds.phd}`,
        from: levelNodeIds.master,
        to: levelNodeIds.phd,
        kind: 'OPTIONAL',
        validity: 'VALID',
      });
    }

    // Degree → career, with a professional_requirement in between for regulated fields
    // (SPEC §3 — modelled as a post-degree step, not an entry rule). Skipped for fields that
    // already have a richer hand-authored chain (see HAND_AUTHORED_CAREER_CHAINS above).
    if (levelNodeIds.degree && !HAND_AUTHORED_CAREER_CHAINS.has(field.id)) {
      const careerId = `career-${field.id}`;
      const title = CAREER_TITLES[field.id] ?? { name: field.name, summary: `Works in ${field.name}.` };
      nodes.push({
        id: careerId,
        type: 'career',
        name: title.name,
        careerSummary: title.summary,
        postgraduateRequired: false,
        countryOrigin: 'MY',
        countryDestination: 'MY',
        field: field.id,
      });

      if (field.regulated && entryRule) {
        const regId = `reg-${field.id}`;
        nodes.push({
          id: regId,
          type: 'professional_requirement',
          name: `${entryRule.regulator} Registration`,
          description: entryRule.extra?.length ? entryRule.extra.join('; ') : `Professional registration with ${entryRule.regulator}.`,
          registrationBody: entryRule.regulator,
          countryOrigin: 'MY',
          countryDestination: 'MY',
          field: field.id,
        });
        edges.push({ id: `e-${levelNodeIds.degree}-${regId}`, from: levelNodeIds.degree, to: regId, kind: 'REQUIRED', validity: 'VALID' });
        edges.push({ id: `e-${regId}-${careerId}`, from: regId, to: careerId, kind: 'REQUIRED', validity: 'VALID' });
      } else {
        edges.push({ id: `e-${levelNodeIds.degree}-${careerId}`, from: levelNodeIds.degree, to: careerId, kind: 'OPTIONAL', validity: 'VALID' });
      }
    }
  }

  return {
    nodes,
    edges,
    secondaryEntryNodeIds: Array.from(secondaryEntryNodeIds),
    fieldIds: fields.map((f) => f.id),
  };
}
