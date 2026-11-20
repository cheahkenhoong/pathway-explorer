/**
 * Generates GraphNode/Edge data for the UK study-destination pathway from
 * src/pathway-data/uk/*.json — mirrors graph/generateFieldGraph.ts's pattern, but the UK model
 * is structurally simpler: entry rules are field-agnostic generic grade bars (see
 * entry_rules.json), and Master's/PhD fees are one product per university rather than per field.
 * Every node/edge here is tagged countryOrigin:'MY', countryDestination:'UK' — these are
 * additional forward edges hung off the SAME shared Malaysian entry-qualification nodes that
 * generateFieldGraph.ts produces, not a parallel graph (see the approved plan's Approach section).
 */
import type { Edge, GraphNode } from '../types/graph';
import { institutionsOffering } from '../engines/pathways';
import { fees as myFees } from './pathwayData';
import { ukEntryRules, ukFees, ukFields, ukFoundation, ukPostgraduate, ukUniversities } from './ukPathwayData';
import { FOUNDATION_TRACK_ROUTE_IDS, SCIENCE_ENGINEERING_HEALTH_FIELD_IDS } from './generateFieldGraph';

/** UK's own recognised direct-degree routes (entry_rules.json.direct_degree keys, mapped back to
 * the shared MY qualification node ids) — a subset of generateFieldGraph.ts's GENERIC_PREU_ROUTE_IDS
 * (CIMP/MUFY/Matrikulasi aren't UK-recognised routes), so kept as its own literal here rather than
 * importing and filtering that list. */
const UK_DIRECT_DEGREE_ROUTE_IDS = ['a_level', 'stpm', 'ibdp', 'uec', 'ausmat', 'sace'];

/** The secondary qualification ids that feed the UK Foundation Year — per entry_rules.json's own
 * foundation_route.from (SPM/IGCSE/IB MYP). Deliberately a fourth independent literal copy of
 * this list (see generateFieldGraph.ts's own ['spm','igcse','ibmyp'] and
 * eligibility/secondaryPrerequisite.ts's SECONDARY_QUALIFICATION_IDS) — house convention keeps
 * graph-generation id lists uncoupled from eligibility-specific ones. */
const UK_FOUNDATION_ENTRY_SECONDARY_IDS = ['spm', 'igcse', 'ibmyp'];

/** Fields where non-Russell-Group UK universities recognise a completed MY Diploma as 2 years'
 * credit (a "Top-Up Programme" — only the final year is studied in the UK), distinct from the
 * generic 12-month credit every field gets at every university below. */
const TOP_UP_ELIGIBLE_FIELD_IDS = new Set([
  'business',
  'compsci',
  'arts',
  'hospitality',
  'culinary',
  'logistics',
  'education',
  'ece',
]);

/** Navitas Pathway Programme partner universities — a lower-bar (3-credit) alternative to the
 * standard 5-credit UK Foundation Year, restricted to this specific whitelist end-to-end (both
 * the Foundation-equivalent stage AND the Bachelor's it progresses to). Six of the ten originally
 * requested universities (Brunel University London, Swansea University, Keele University,
 * University of Plymouth, University of Portsmouth, Manchester Metropolitan University) don't
 * exist anywhere in this dataset, so they're dropped rather than fabricated — confirmed
 * acceptable with the user. */
const UK_NAVITAS_PARTNER_UNIVERSITIES = [
  'Anglia Ruskin University',
  'Birmingham City University',
  'University of Hertfordshire',
  'Robert Gordon University',
];

/** Fields the Navitas Pathway Programme never leads into, regardless of data availability — a
 * deliberate policy exclusion (not a data gate), per the user's explicit instruction. */
const NAVITAS_EXCLUDED_FIELD_IDS = new Set(['medicine', 'vetmed', 'dentistry', 'pharmacy']);

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

/** UK fee data carries no duration/text field (unlike MY's "5 yr" strings) — every offered row's
 * total_gbp/annual_gbp ratio is a clean integer number of years (verified across the full
 * dataset), so duration is derived rather than parsed. */
function deriveDurationMonths(totalGbp: number, annualGbp: number): number {
  return Math.round((totalGbp / annualGbp) * 12);
}

function instId(uniName: string): string {
  return `uk-inst-${slugify(uniName)}`;
}

export interface GeneratedUkGraph {
  nodes: GraphNode[];
  edges: Edge[];
}

export function generateUkFieldGraph(): GeneratedUkGraph {
  const nodes: GraphNode[] = [];
  const edges: Edge[] = [];

  for (const uni of ukUniversities) {
    nodes.push({
      id: instId(uni.name),
      type: 'institution',
      name: uni.name,
      description: `${uni.group} — fee tier: ${uni.fee_tier}. ${uni.scholarship_policy}`,
      countryOrigin: 'MY',
      countryDestination: 'UK',
    });
  }

  // UK Foundation Year (IFY) — real fee data is one product per university, not per field or
  // track (foundation.json has no such breakdown), so every Foundation node below — one per
  // field (mirroring MY's foundation-{field}) plus the two generic Arts/Science tracks — reuses
  // this SAME aggregate duration/cost range and institution set. Oxbridge don't run a Foundation
  // Year (entry_rules.json.foundation_route.note), which falls out naturally from foundation.json.
  const foundationOfferingUnis = ukUniversities.filter((u) => ukFoundation[u.name]?.offered);
  let foundationMinMonths = Infinity;
  let foundationMaxMonths = 0;
  let foundationMinCost = Infinity;
  let foundationMaxCost = 0;
  for (const uni of foundationOfferingUnis) {
    const entry = ukFoundation[uni.name];
    if (!entry.total_gbp || !entry.annual_gbp || entry.total_rm == null) continue;
    const months = deriveDurationMonths(entry.total_gbp, entry.annual_gbp);
    foundationMinMonths = Math.min(foundationMinMonths, months);
    foundationMaxMonths = Math.max(foundationMaxMonths, months);
    foundationMinCost = Math.min(foundationMinCost, entry.total_rm);
    foundationMaxCost = Math.max(foundationMaxCost, entry.total_rm);
  }
  const foundationDuration = Number.isFinite(foundationMinMonths)
    ? { minMonths: foundationMinMonths, maxMonths: foundationMaxMonths }
    : undefined;
  const foundationCost = Number.isFinite(foundationMinCost) ? { minMYR: foundationMinCost, maxMYR: foundationMaxCost } : undefined;
  const foundationRoute = ukEntryRules.foundation_route;

  /** Wires one Foundation-tier node (field-specific or the generic Arts/Science tracks below) up
   * to its secondary-qualification entry points and offering institutions, all sharing the one
   * real aggregate fee/duration range computed above — the sourced data has no finer breakdown
   * to draw a real per-field or per-track number from. */
  function wireFoundationNode(nodeId: string): void {
    for (const secondaryId of UK_FOUNDATION_ENTRY_SECONDARY_IDS) {
      edges.push({ id: `e-${secondaryId}-${nodeId}`, from: secondaryId, to: nodeId, kind: 'OPTIONAL', validity: 'VALID' });
    }
    for (const uni of foundationOfferingUnis) {
      const entry = ukFoundation[uni.name];
      if (!entry.total_gbp || !entry.annual_gbp || entry.total_rm == null) continue;
      edges.push({
        id: `e-${nodeId}-${instId(uni.name)}`,
        from: nodeId,
        to: instId(uni.name),
        kind: 'OPTIONAL',
        validity: 'VALID',
        offeringDurationMonths: deriveDurationMonths(entry.total_gbp, entry.annual_gbp),
        offeringCostMYR: entry.total_rm,
        offeringAnnualGBP: entry.annual_gbp,
        offeringCostGBP: entry.total_gbp,
        offeringScholarshipPct: entry.scholarship_pct,
      });
    }
  }

  // Foundation in Arts / Foundation in Science — additional, not-field-scoped options for
  // students who aren't set on a field yet (mirrors generateFieldGraph.ts's identical MY
  // addition). Same reused aggregate fee/duration as every other UK Foundation node. Ids use a
  // '-track' suffix because 'arts' is itself a real UK field id — 'uk-foundation-arts' would
  // silently collide with that field's own uk-foundation-{field} node id.
  const FOUNDATION_TRACK_ROUTES = [
    {
      id: 'uk-foundation-arts-track',
      name: 'UK Foundation (Arts track)',
      description: 'A broad UK Foundation Year for students not yet committed to one field — leads on to arts/humanities/business-leaning degrees.',
    },
    {
      id: 'uk-foundation-science-track',
      name: 'UK Foundation (Science track)',
      description: 'A broad UK Foundation Year for students not yet committed to one field — leads on to science/engineering-leaning degrees; typically expects Mathematics plus at least two of Biology/Physics/Chemistry.',
    },
  ];
  for (const route of FOUNDATION_TRACK_ROUTES) {
    nodes.push({
      id: route.id,
      type: 'qualification',
      name: route.name,
      description: [route.description, foundationRoute.note].filter(Boolean).join(' — '),
      duration: foundationDuration,
      cost: foundationCost,
      institutionCount: foundationOfferingUnis.length,
      countryOrigin: 'MY',
      countryDestination: 'UK',
    });
    wireFoundationNode(route.id);
  }

  // Navitas Pathway Programme — a lower-bar (3-credit) alternative to the 5-credit Foundation
  // Year above, offered directly from SPM/IGCSE/IB MYP just like the Arts/Science tracks, but
  // restricted end-to-end to UK_NAVITAS_PARTNER_UNIVERSITIES. Duration/cost reuse the SAME real
  // ukFoundation figures as every other Foundation node (per the user's "just re-use Foundation
  // fees" instruction), just aggregated over this smaller university subset rather than every
  // Foundation-offering university.
  const navitasOfferingUnis = UK_NAVITAS_PARTNER_UNIVERSITIES.filter((name) => ukFoundation[name]?.offered);
  let navitasMinMonths = Infinity;
  let navitasMaxMonths = 0;
  let navitasMinCost = Infinity;
  let navitasMaxCost = 0;
  for (const uniName of navitasOfferingUnis) {
    const entry = ukFoundation[uniName];
    if (!entry.total_gbp || !entry.annual_gbp || entry.total_rm == null) continue;
    const months = deriveDurationMonths(entry.total_gbp, entry.annual_gbp);
    navitasMinMonths = Math.min(navitasMinMonths, months);
    navitasMaxMonths = Math.max(navitasMaxMonths, months);
    navitasMinCost = Math.min(navitasMinCost, entry.total_rm);
    navitasMaxCost = Math.max(navitasMaxCost, entry.total_rm);
  }
  const navitasFoundationId = 'uk-foundation-navitas';
  nodes.push({
    id: navitasFoundationId,
    type: 'qualification',
    name: 'Navitas Pathway Programme — UK',
    description:
      'A lower-bar alternative to the standard UK Foundation Year, for students with 3+ credits (below the usual 5-credit floor) at SPM/IGCSE, or IB MYP completion. Progresses to a Bachelor\'s only at Navitas partner universities — a smaller set than the regular Foundation route. Not offered for Medicine, Veterinary Medicine, Dentistry, or Pharmacy.',
    duration: Number.isFinite(navitasMinMonths) ? { minMonths: navitasMinMonths, maxMonths: navitasMaxMonths } : undefined,
    cost: Number.isFinite(navitasMinCost) ? { minMYR: navitasMinCost, maxMYR: navitasMaxCost } : undefined,
    institutionCount: navitasOfferingUnis.length,
    countryOrigin: 'MY',
    countryDestination: 'UK',
  });
  for (const secondaryId of UK_FOUNDATION_ENTRY_SECONDARY_IDS) {
    edges.push({ id: `e-${secondaryId}-${navitasFoundationId}`, from: secondaryId, to: navitasFoundationId, kind: 'OPTIONAL', validity: 'VALID' });
  }
  for (const uniName of navitasOfferingUnis) {
    const entry = ukFoundation[uniName];
    if (!entry.total_gbp || !entry.annual_gbp || entry.total_rm == null) continue;
    edges.push({
      id: `e-${navitasFoundationId}-${instId(uniName)}`,
      from: navitasFoundationId,
      to: instId(uniName),
      kind: 'OPTIONAL',
      validity: 'VALID',
      offeringDurationMonths: deriveDurationMonths(entry.total_gbp, entry.annual_gbp),
      offeringCostMYR: entry.total_rm,
      offeringAnnualGBP: entry.annual_gbp,
      offeringCostGBP: entry.total_gbp,
      offeringScholarshipPct: entry.scholarship_pct,
    });
  }

  for (const field of ukFields) {
    const fieldFees = ukFees[field.id];
    if (!fieldFees) continue;
    const offeringUniNames = Object.keys(fieldFees).filter((uniName) => fieldFees[uniName]?.offered);
    if (offeringUniNames.length === 0) continue;

    // Foundation (field track) — reuses the exact same aggregate fee/duration/institution set as
    // every other UK Foundation node above (see wireFoundationNode's doc comment); only the
    // eligibility checklist differs by field (see ukEligibility.ts).
    const foundationId = `uk-foundation-${field.id}`;
    nodes.push({
      id: foundationId,
      type: 'qualification',
      name: `Foundation (${field.name} track)`,
      description: `${field.name} at UK Foundation Year level. Fees don't vary by field in this dataset — same indicative range across every UK Foundation Year track.`,
      duration: foundationDuration,
      cost: foundationCost,
      institutionCount: foundationOfferingUnis.length,
      countryOrigin: 'MY',
      countryDestination: 'UK',
      field: field.id,
    });
    wireFoundationNode(foundationId);

    const degreeId = `uk-degree-${field.id}`;
    let degreeMinMonths = Infinity;
    let degreeMaxMonths = 0;
    let degreeMinCost = Infinity;
    let degreeMaxCost = 0;
    for (const uniName of offeringUniNames) {
      const entry = fieldFees[uniName];
      if (!entry.total_gbp || !entry.annual_gbp || entry.total_rm == null) continue;
      const months = deriveDurationMonths(entry.total_gbp, entry.annual_gbp);
      degreeMinMonths = Math.min(degreeMinMonths, months);
      degreeMaxMonths = Math.max(degreeMaxMonths, months);
      degreeMinCost = Math.min(degreeMinCost, entry.total_rm);
      degreeMaxCost = Math.max(degreeMaxCost, entry.total_rm);
    }
    nodes.push({
      id: degreeId,
      type: 'programme',
      name: `UK Bachelor's — ${field.name}`,
      description: `${field.name} at UK undergraduate level. Course titles and fees vary by institution — pick one below to see its fixed figures.`,
      duration: Number.isFinite(degreeMinMonths) ? { minMonths: degreeMinMonths, maxMonths: degreeMaxMonths } : undefined,
      cost: Number.isFinite(degreeMinCost) ? { minMYR: degreeMinCost, maxMYR: degreeMaxCost } : undefined,
      institutionCount: offeringUniNames.length,
      countryOrigin: 'MY',
      countryDestination: 'UK',
      field: field.id,
    });

    for (const uniName of offeringUniNames) {
      const entry = fieldFees[uniName];
      if (!entry.total_gbp || !entry.annual_gbp || entry.total_rm == null) continue;
      edges.push({
        id: `e-${degreeId}-${instId(uniName)}`,
        from: degreeId,
        to: instId(uniName),
        kind: 'OPTIONAL',
        validity: 'VALID',
        offeringDurationMonths: deriveDurationMonths(entry.total_gbp, entry.annual_gbp),
        offeringCostMYR: entry.total_rm,
        offeringAnnualGBP: entry.annual_gbp,
        offeringCostGBP: entry.total_gbp,
        offeringCourseName: entry.programme,
        offeringScholarshipPct: entry.scholarship_pct,
      });
    }

    // Direct-degree entry from A-Level/STPM/IBDP/UEC/AUSMAT/SACE, and from the UK Foundation Year.
    for (const routeId of UK_DIRECT_DEGREE_ROUTE_IDS) {
      edges.push({ id: `e-${routeId}-${degreeId}`, from: routeId, to: degreeId, kind: 'OPTIONAL', validity: 'VALID' });
    }
    edges.push({ id: `e-${foundationId}-${degreeId}`, from: foundationId, to: degreeId, kind: 'OPTIONAL', validity: 'VALID' });
    for (const route of FOUNDATION_TRACK_ROUTES) {
      // Foundation (Arts track) can't progress into a Science/Engineering/Healthcare degree —
      // Foundation (Science track) has no such restriction.
      if (route.id.endsWith('foundation-arts-track') && SCIENCE_ENGINEERING_HEALTH_FIELD_IDS.has(field.id)) continue;
      edges.push({ id: `e-${route.id}-${degreeId}`, from: route.id, to: degreeId, kind: 'OPTIONAL', validity: 'VALID' });
    }

    // The two broad MY Foundation tracks (Arts / Science) lead straight to a UK degree too, not just the field-specific MY Foundation
    // below, so a student who took one can choose to continue abroad from "+ Add next step". The Arts track keeps its usual restriction.
    for (const trackId of FOUNDATION_TRACK_ROUTE_IDS) {
      if (trackId === 'foundation-arts-track' && SCIENCE_ENGINEERING_HEALTH_FIELD_IDS.has(field.id)) continue;
      edges.push({ id: `e-${trackId}-${degreeId}`, from: trackId, to: degreeId, kind: 'OPTIONAL', validity: 'VALID' });
    }

    // MY Foundation progressing straight to a UK degree — no advanced standing, matching this
    // dataset's own convention that MY Foundation→MY Degree carries none either (only Diploma
    // does). Only wired when that field actually has a generated foundation-{field} node in the
    // MY graph.
    if (institutionsOffering(field.id, 'foundation', myFees).length > 0) {
      edges.push({
        id: `e-foundation-${field.id}-${degreeId}`,
        from: `foundation-${field.id}`,
        to: degreeId,
        kind: 'OPTIONAL',
        validity: 'VALID',
      });
    }

    // Advanced standing from a matching MY Diploma, per the Malaysian_Diploma entry-rule bar —
    // only wired when that field actually has a generated diploma-{field} node in the MY graph.
    if (institutionsOffering(field.id, 'diploma', myFees).length > 0) {
      edges.push({
        id: `e-diploma-${field.id}-${degreeId}`,
        from: `diploma-${field.id}`,
        to: degreeId,
        kind: 'OPTIONAL',
        validity: 'VALID',
        advancedStandingMonths: 12,
      });
    }

    // UK "Top-Up Programme" — non-Russell-Group universities in these fields recognise a MY
    // Diploma as 2 years' credit (not the generic 12-month credit above), so only the final year
    // is studied in the UK. A separate qualification node (not a second edge onto degreeId)
    // because AddNextStepMenu shows one row per distinct target node, and this credit amount
    // differs from the generic route's. Duration/cost below are the RAW full-programme figures —
    // effectiveGraphNode/computeEffectiveOffering already prorate both the indicative range and
    // the fixed per-institution figures from advancedStandingMonths downstream (see
    // graph/effectiveProperties.ts), so no manual 1-year math is needed here. Id uses
    // 'uk-degree-topup-' (not 'uk-topup-degree-') so AddNextStepMenu's typeBucketFor — which
    // strips the 'uk-' prefix and checks unprefixed.startsWith('degree-') — still groups it under
    // the same "United Kingdom — Bachelor's" bucket as the regular route.
    if (TOP_UP_ELIGIBLE_FIELD_IDS.has(field.id) && institutionsOffering(field.id, 'diploma', myFees).length > 0) {
      const topUpUniNames = offeringUniNames.filter((uniName) => {
        const uni = ukUniversities.find((u) => u.name === uniName);
        return uni !== undefined && !uni.russell_group;
      });
      if (topUpUniNames.length > 0) {
        const topUpId = `uk-degree-topup-${field.id}`;
        let topUpMinMonths = Infinity;
        let topUpMaxMonths = 0;
        let topUpMinCost = Infinity;
        let topUpMaxCost = 0;
        for (const uniName of topUpUniNames) {
          const entry = fieldFees[uniName];
          if (!entry.total_gbp || !entry.annual_gbp || entry.total_rm == null) continue;
          const months = deriveDurationMonths(entry.total_gbp, entry.annual_gbp);
          topUpMinMonths = Math.min(topUpMinMonths, months);
          topUpMaxMonths = Math.max(topUpMaxMonths, months);
          topUpMinCost = Math.min(topUpMinCost, entry.total_rm);
          topUpMaxCost = Math.max(topUpMaxCost, entry.total_rm);
        }
        nodes.push({
          id: topUpId,
          type: 'programme',
          name: `UK Bachelor's (Top-Up Programme) — ${field.name}`,
          description: `${field.name} at UK undergraduate level via the Top-Up Programme — non-Russell Group universities recognise a Malaysian Diploma as 2 years' credit, so only the final year is studied in the UK. Modeled here as applying to every non-Russell-Group university in this dataset offering ${field.name}; confirm the specific institution's real top-up policy before relying on it. Course titles and fees vary by institution — pick one below to see its fixed figures.`,
          duration: Number.isFinite(topUpMinMonths) ? { minMonths: topUpMinMonths, maxMonths: topUpMaxMonths } : undefined,
          cost: Number.isFinite(topUpMinCost) ? { minMYR: topUpMinCost, maxMYR: topUpMaxCost } : undefined,
          institutionCount: topUpUniNames.length,
          countryOrigin: 'MY',
          countryDestination: 'UK',
          field: field.id,
        });
        edges.push({
          id: `e-diploma-${field.id}-${topUpId}`,
          from: `diploma-${field.id}`,
          to: topUpId,
          kind: 'OPTIONAL',
          validity: 'VALID',
          advancedStandingMonths: 24,
        });
        for (const uniName of topUpUniNames) {
          const entry = fieldFees[uniName];
          if (!entry.total_gbp || !entry.annual_gbp || entry.total_rm == null) continue;
          edges.push({
            id: `e-${topUpId}-${instId(uniName)}`,
            from: topUpId,
            to: instId(uniName),
            kind: 'OPTIONAL',
            validity: 'VALID',
            offeringDurationMonths: deriveDurationMonths(entry.total_gbp, entry.annual_gbp),
            offeringCostMYR: entry.total_rm,
            offeringAnnualGBP: entry.annual_gbp,
            offeringCostGBP: entry.total_gbp,
            offeringCourseName: entry.programme,
            offeringScholarshipPct: entry.scholarship_pct,
          });
        }
      }
    }

    // Navitas Pathway Programme's Bachelor's stage — a restricted-institution degree node
    // (mirrors the Top-Up block above structurally) reachable only from uk-foundation-navitas,
    // never from the regular Foundation/direct-degree routes. Full duration/cost, no
    // advancedStandingMonths — Navitas doesn't grant credit, it's a normal Foundation → Degree
    // progression just gated to fewer universities.
    if (!NAVITAS_EXCLUDED_FIELD_IDS.has(field.id)) {
      const navitasUniNames = UK_NAVITAS_PARTNER_UNIVERSITIES.filter((name) => fieldFees[name]?.offered);
      if (navitasUniNames.length > 0) {
        const navitasDegreeId = `uk-degree-navitas-${field.id}`;
        let navitasDegMinMonths = Infinity;
        let navitasDegMaxMonths = 0;
        let navitasDegMinCost = Infinity;
        let navitasDegMaxCost = 0;
        for (const uniName of navitasUniNames) {
          const entry = fieldFees[uniName];
          if (!entry.total_gbp || !entry.annual_gbp || entry.total_rm == null) continue;
          const months = deriveDurationMonths(entry.total_gbp, entry.annual_gbp);
          navitasDegMinMonths = Math.min(navitasDegMinMonths, months);
          navitasDegMaxMonths = Math.max(navitasDegMaxMonths, months);
          navitasDegMinCost = Math.min(navitasDegMinCost, entry.total_rm);
          navitasDegMaxCost = Math.max(navitasDegMaxCost, entry.total_rm);
        }
        nodes.push({
          id: navitasDegreeId,
          type: 'programme',
          name: `UK Bachelor's (Navitas Pathway) — ${field.name}`,
          description: `${field.name} at UK undergraduate level via the Navitas Pathway Programme — only offered at Navitas partner universities. Course titles and fees vary by institution — pick one below to see its fixed figures.`,
          duration: Number.isFinite(navitasDegMinMonths) ? { minMonths: navitasDegMinMonths, maxMonths: navitasDegMaxMonths } : undefined,
          cost: Number.isFinite(navitasDegMinCost) ? { minMYR: navitasDegMinCost, maxMYR: navitasDegMaxCost } : undefined,
          institutionCount: navitasUniNames.length,
          countryOrigin: 'MY',
          countryDestination: 'UK',
          field: field.id,
        });
        edges.push({
          id: `e-${navitasFoundationId}-${navitasDegreeId}`,
          from: navitasFoundationId,
          to: navitasDegreeId,
          kind: 'OPTIONAL',
          validity: 'VALID',
        });
        for (const uniName of navitasUniNames) {
          const entry = fieldFees[uniName];
          if (!entry.total_gbp || !entry.annual_gbp || entry.total_rm == null) continue;
          edges.push({
            id: `e-${navitasDegreeId}-${instId(uniName)}`,
            from: navitasDegreeId,
            to: instId(uniName),
            kind: 'OPTIONAL',
            validity: 'VALID',
            offeringDurationMonths: deriveDurationMonths(entry.total_gbp, entry.annual_gbp),
            offeringCostMYR: entry.total_rm,
            offeringAnnualGBP: entry.annual_gbp,
            offeringCostGBP: entry.total_gbp,
            offeringCourseName: entry.programme,
            offeringScholarshipPct: entry.scholarship_pct,
          });
        }
      }
    }

    // Master's/PhD — one fee product per university (not per field), so reuse the same offering
    // university set as the Bachelor's above; postgraduate.json has no per-field "offered" flag.
    const masterId = `uk-master-${field.id}`;
    const phdId = `uk-phd-${field.id}`;
    let masterMinCost = Infinity;
    let masterMaxCost = 0;
    let phdMinMonths = Infinity;
    let phdMaxMonths = 0;
    let phdMinCost = Infinity;
    let phdMaxCost = 0;
    for (const uniName of offeringUniNames) {
      const pg = ukPostgraduate[uniName];
      if (!pg) continue;
      // Gross, not masters_net_rm — every other node/edge cost in this dataset (Foundation,
      // Degree, PhD, and AU's own Master's) is the pre-scholarship gross figure, with the
      // scholarship applied as a visible deduction downstream (see offeringScholarshipPct below
      // and DetailPanel's Tuition scholarship section) rather than baked silently into the total.
      masterMinCost = Math.min(masterMinCost, pg.masters_total_rm);
      masterMaxCost = Math.max(masterMaxCost, pg.masters_total_rm);
      const phdMonths = deriveDurationMonths(pg.phd_total_gbp, pg.phd_annual_gbp);
      phdMinMonths = Math.min(phdMinMonths, phdMonths);
      phdMaxMonths = Math.max(phdMaxMonths, phdMonths);
      phdMinCost = Math.min(phdMinCost, pg.phd_total_rm);
      phdMaxCost = Math.max(phdMaxCost, pg.phd_total_rm);
    }

    nodes.push({
      id: masterId,
      type: 'programme',
      name: `UK Master's — ${field.name}`,
      description: `${field.name} at UK postgraduate taught level (typically 1 year). Fees vary by institution — pick one below to see its fixed figures.`,
      // UK taught Master's programmes are conventionally 1 academic year; postgraduate.json has
      // no total_gbp for Master's to derive this from (unlike PhD's clean total_gbp/annual_gbp).
      duration: { minMonths: 12, maxMonths: 12 },
      cost: Number.isFinite(masterMinCost) ? { minMYR: masterMinCost, maxMYR: masterMaxCost } : undefined,
      institutionCount: offeringUniNames.length,
      countryOrigin: 'MY',
      countryDestination: 'UK',
      field: field.id,
    });
    nodes.push({
      id: phdId,
      type: 'programme',
      name: `UK PhD — ${field.name}`,
      description: `${field.name} at UK doctoral level. Fees vary by institution — pick one below to see its fixed figures.`,
      duration: Number.isFinite(phdMinMonths) ? { minMonths: phdMinMonths, maxMonths: phdMaxMonths } : undefined,
      cost: Number.isFinite(phdMinCost) ? { minMYR: phdMinCost, maxMYR: phdMaxCost } : undefined,
      institutionCount: offeringUniNames.length,
      countryOrigin: 'MY',
      countryDestination: 'UK',
      field: field.id,
    });

    for (const uniName of offeringUniNames) {
      const pg = ukPostgraduate[uniName];
      if (!pg) continue;
      edges.push({
        id: `e-${masterId}-${instId(uniName)}`,
        from: masterId,
        to: instId(uniName),
        kind: 'OPTIONAL',
        validity: 'VALID',
        offeringDurationMonths: 12,
        offeringCostMYR: pg.masters_total_rm,
        offeringAnnualGBP: pg.masters_annual_gbp,
        offeringCostGBP: pg.masters_annual_gbp,
        offeringScholarshipPct: pg.masters_scholarship_pct,
      });
      const phdMonths = deriveDurationMonths(pg.phd_total_gbp, pg.phd_annual_gbp);
      edges.push({
        id: `e-${phdId}-${instId(uniName)}`,
        from: phdId,
        to: instId(uniName),
        kind: 'OPTIONAL',
        validity: 'VALID',
        offeringDurationMonths: phdMonths,
        offeringCostMYR: pg.phd_total_rm,
        offeringAnnualGBP: pg.phd_annual_gbp,
        offeringCostGBP: pg.phd_total_gbp,
      });
    }

    edges.push({ id: `e-${degreeId}-${masterId}`, from: degreeId, to: masterId, kind: 'OPTIONAL', validity: 'VALID' });
    edges.push({ id: `e-${masterId}-${phdId}`, from: masterId, to: phdId, kind: 'OPTIONAL', validity: 'VALID' });

    // A completed MY Bachelor's transferring straight into a UK Master's — only wired when that
    // field actually has a generated degree-{field} node in the MY graph.
    if (institutionsOffering(field.id, 'degree', myFees).length > 0) {
      edges.push({ id: `e-degree-${field.id}-${masterId}`, from: `degree-${field.id}`, to: masterId, kind: 'OPTIONAL', validity: 'VALID' });
    }
  }

  return { nodes, edges };
}
