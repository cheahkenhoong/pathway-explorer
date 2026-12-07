/**
 * Generates GraphNode/Edge data for the Australia study-destination pathway from
 * src/pathway-data/au/*.json — mirrors graph/generateUkFieldGraph.ts's pattern: every node/edge
 * here is tagged countryOrigin:'MY', countryDestination:'AU', hung as additional forward edges
 * off the SAME shared Malaysian entry-qualification nodes generateFieldGraph.ts produces, not a
 * parallel graph.
 */
import type { Edge, GraphNode } from '../types/graph';
import { institutionsOffering } from '../engines/pathways';
import { fees as myFees } from './pathwayData';
import { auEntryRules, auFees, auFields, auFoundation, auPostgraduate, auUniversities } from './auPathwayData';
import { FOUNDATION_TRACK_ROUTE_IDS, SCIENCE_ENGINEERING_HEALTH_FIELD_IDS } from './generateFieldGraph';

/** The qualifications that lead straight into an Australian degree (the shared MY qualification node ids). MUFY (Monash University
 * Foundation Year) is included at the user's direction: it is accepted by Monash and other Australian universities, though not listed in
 * SPEC_Australia.md. CIMP and Matrikulasi are not. */
const AU_DIRECT_DEGREE_ROUTE_IDS = ['a_level', 'stpm', 'ibdp', 'uec', 'ausmat', 'sace', 'mufy'];

/** The secondary qualification ids that feed the AU Foundation Year — same 3-id list as
 * generateUkFieldGraph.ts's identical table (independent literal copy, per house convention of
 * not coupling per-country id lists). */
const AU_FOUNDATION_ENTRY_SECONDARY_IDS = ['spm', 'igcse', 'ibmyp'];

/** AU taught Master's programmes are conventionally 1.5 academic years (SPEC_Australia.md §4);
 * postgraduate.json has no masters_total_aud to derive this from, same gap the UK dataset has
 * for its own fixed-duration Master's. */
const AU_MASTER_DURATION_MONTHS = 18;

/** Navitas Pathway Programme partner universities — a lower-bar (3-credit) alternative to the
 * standard 5-credit AU Foundation Year, restricted to this specific whitelist end-to-end (both
 * the Foundation-equivalent stage AND the Bachelor's it progresses to). All 5 requested
 * universities exist in this dataset with real Foundation fee data (unlike the UK side, which
 * had to drop 6 of 10 missing names) — see generateUkFieldGraph.ts's identical constant for that
 * context. Dataset name is "Edith Cowan University (ECU)", not the plain name. */
const AU_NAVITAS_PARTNER_UNIVERSITIES = [
  'Edith Cowan University (ECU)',
  'Curtin University',
  'Deakin University',
  'La Trobe University',
  'Adelaide University',
];

/** Fields the Navitas Pathway Programme never leads into, regardless of data availability — a
 * deliberate policy exclusion (not a data gate), per the user's explicit instruction. */
const NAVITAS_EXCLUDED_FIELD_IDS = new Set(['medicine', 'vetmed', 'dentistry', 'pharmacy']);

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

/** AU fee data carries no duration/text field — every offered row's total_aud/annual_aud ratio
 * is a clean integer number of years (verified across the full dataset, including PhD's uniform
 * 3.5yr/42mo ratio), so duration is derived rather than parsed — same approach as the UK dataset. */
function deriveDurationMonths(totalAud: number, annualAud: number): number {
  return Math.round((totalAud / annualAud) * 12);
}

function instId(uniName: string): string {
  return `au-inst-${slugify(uniName)}`;
}

export interface GeneratedAuGraph {
  nodes: GraphNode[];
  edges: Edge[];
}

export function generateAuFieldGraph(): GeneratedAuGraph {
  const nodes: GraphNode[] = [];
  const edges: Edge[] = [];

  for (const uni of auUniversities) {
    nodes.push({
      id: instId(uni.name),
      type: 'institution',
      name: uni.name,
      description: `${uni.sector} · ${uni.group} — fee tier: ${uni.fee_tier}. ${uni.scholarship_policy}`,
      countryOrigin: 'MY',
      countryDestination: 'AU',
    });
  }

  // AU Foundation Year — real fee data is one product per university, not per field or track
  // (foundation.json has no such breakdown), so every Foundation node below — one per field
  // (mirroring MY's foundation-{field}) plus the two generic Arts/Science tracks — reuses this
  // SAME aggregate duration/cost range and institution set. Specialist unis (Divinity, Avondale,
  // Batchelor) don't run one, which falls out naturally from foundation.json.
  const foundationOfferingUnis = auUniversities.filter((u) => auFoundation[u.name]?.offered);
  let foundationMinMonths = Infinity;
  let foundationMaxMonths = 0;
  let foundationMinCost = Infinity;
  let foundationMaxCost = 0;
  for (const uni of foundationOfferingUnis) {
    const entry = auFoundation[uni.name];
    if (!entry.total_aud || !entry.annual_aud || entry.total_rm == null) continue;
    const months = deriveDurationMonths(entry.total_aud, entry.annual_aud);
    foundationMinMonths = Math.min(foundationMinMonths, months);
    foundationMaxMonths = Math.max(foundationMaxMonths, months);
    foundationMinCost = Math.min(foundationMinCost, entry.total_rm);
    foundationMaxCost = Math.max(foundationMaxCost, entry.total_rm);
  }
  const foundationDuration = Number.isFinite(foundationMinMonths)
    ? { minMonths: foundationMinMonths, maxMonths: foundationMaxMonths }
    : undefined;
  const foundationCost = Number.isFinite(foundationMinCost) ? { minMYR: foundationMinCost, maxMYR: foundationMaxCost } : undefined;
  const foundationRoute = auEntryRules.foundation_route;

  /** Wires one Foundation-tier node (field-specific or the generic Arts/Science tracks below) up
   * to its secondary-qualification entry points and offering institutions, all sharing the one
   * real aggregate fee/duration range computed above — the sourced data has no finer breakdown
   * to draw a real per-field or per-track number from. */
  function wireFoundationNode(nodeId: string): void {
    for (const secondaryId of AU_FOUNDATION_ENTRY_SECONDARY_IDS) {
      edges.push({ id: `e-${secondaryId}-${nodeId}`, from: secondaryId, to: nodeId, kind: 'OPTIONAL', validity: 'VALID' });
    }
    for (const uni of foundationOfferingUnis) {
      const entry = auFoundation[uni.name];
      if (!entry.total_aud || !entry.annual_aud || entry.total_rm == null) continue;
      edges.push({
        id: `e-${nodeId}-${instId(uni.name)}`,
        from: nodeId,
        to: instId(uni.name),
        kind: 'OPTIONAL',
        validity: 'VALID',
        offeringDurationMonths: deriveDurationMonths(entry.total_aud, entry.annual_aud),
        offeringCostMYR: entry.total_rm,
        offeringAnnualAUD: entry.annual_aud,
        offeringCostAUD: entry.total_aud,
        offeringScholarshipPct: entry.scholarship_pct,
      });
    }
  }

  // Foundation in Arts / Foundation in Science — additional, not-field-scoped options for
  // students who aren't set on a field yet (mirrors generateFieldGraph.ts's identical MY
  // addition). Same reused aggregate fee/duration as every other AU Foundation node. Ids use a
  // '-track' suffix because 'arts' is itself a real AU field id — 'au-foundation-arts' would
  // silently collide with that field's own au-foundation-{field} node id.
  const FOUNDATION_TRACK_ROUTES = [
    {
      id: 'au-foundation-arts-track',
      name: 'AU Foundation (Arts track)',
      description: 'A broad AU Foundation Year for students not yet committed to one field — leads on to arts/humanities/business-leaning degrees.',
    },
    {
      id: 'au-foundation-science-track',
      name: 'AU Foundation (Science track)',
      description: 'A broad AU Foundation Year for students not yet committed to one field — leads on to science/engineering-leaning degrees; typically expects Mathematics plus at least two of Biology/Physics/Chemistry.',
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
      countryDestination: 'AU',
    });
    wireFoundationNode(route.id);
  }

  // Navitas Pathway Programme — a lower-bar (3-credit) alternative to the 5-credit Foundation
  // Year above, offered directly from SPM/IGCSE/IB MYP just like the Arts/Science tracks, but
  // restricted end-to-end to AU_NAVITAS_PARTNER_UNIVERSITIES. Duration/cost reuse the SAME real
  // auFoundation figures as every other Foundation node (per the user's "just re-use Foundation
  // fees" instruction), just aggregated over this smaller university subset rather than every
  // Foundation-offering university.
  const navitasOfferingUnis = AU_NAVITAS_PARTNER_UNIVERSITIES.filter((name) => auFoundation[name]?.offered);
  let navitasMinMonths = Infinity;
  let navitasMaxMonths = 0;
  let navitasMinCost = Infinity;
  let navitasMaxCost = 0;
  for (const uniName of navitasOfferingUnis) {
    const entry = auFoundation[uniName];
    if (!entry.total_aud || !entry.annual_aud || entry.total_rm == null) continue;
    const months = deriveDurationMonths(entry.total_aud, entry.annual_aud);
    navitasMinMonths = Math.min(navitasMinMonths, months);
    navitasMaxMonths = Math.max(navitasMaxMonths, months);
    navitasMinCost = Math.min(navitasMinCost, entry.total_rm);
    navitasMaxCost = Math.max(navitasMaxCost, entry.total_rm);
  }
  const navitasFoundationId = 'au-foundation-navitas';
  nodes.push({
    id: navitasFoundationId,
    type: 'qualification',
    name: 'Navitas Pathway Programme — Australia',
    description:
      'A lower-bar alternative to the standard AU Foundation Year, for students with 3+ credits (below the usual 5-credit floor) at SPM/IGCSE, or IB MYP completion. Progresses to a Bachelor\'s only at Navitas partner universities — a smaller set than the regular Foundation route. Not offered for Medicine, Veterinary Medicine, Dentistry, or Pharmacy.',
    duration: Number.isFinite(navitasMinMonths) ? { minMonths: navitasMinMonths, maxMonths: navitasMaxMonths } : undefined,
    cost: Number.isFinite(navitasMinCost) ? { minMYR: navitasMinCost, maxMYR: navitasMaxCost } : undefined,
    institutionCount: navitasOfferingUnis.length,
    countryOrigin: 'MY',
    countryDestination: 'AU',
  });
  for (const secondaryId of AU_FOUNDATION_ENTRY_SECONDARY_IDS) {
    edges.push({ id: `e-${secondaryId}-${navitasFoundationId}`, from: secondaryId, to: navitasFoundationId, kind: 'OPTIONAL', validity: 'VALID' });
  }
  for (const uniName of navitasOfferingUnis) {
    const entry = auFoundation[uniName];
    if (!entry.total_aud || !entry.annual_aud || entry.total_rm == null) continue;
    edges.push({
      id: `e-${navitasFoundationId}-${instId(uniName)}`,
      from: navitasFoundationId,
      to: instId(uniName),
      kind: 'OPTIONAL',
      validity: 'VALID',
      offeringDurationMonths: deriveDurationMonths(entry.total_aud, entry.annual_aud),
      offeringCostMYR: entry.total_rm,
      offeringAnnualAUD: entry.annual_aud,
      offeringCostAUD: entry.total_aud,
      offeringScholarshipPct: entry.scholarship_pct,
    });
  }

  for (const field of auFields) {
    const fieldFees = auFees[field.id];
    if (!fieldFees) continue;
    const offeringUniNames = Object.keys(fieldFees).filter((uniName) => fieldFees[uniName]?.offered);
    if (offeringUniNames.length === 0) continue;

    // Foundation (field track) — reuses the exact same aggregate fee/duration/institution set as
    // every other AU Foundation node above (see wireFoundationNode's doc comment); only the
    // eligibility checklist differs by field (see auEligibility.ts).
    const foundationId = `au-foundation-${field.id}`;
    nodes.push({
      id: foundationId,
      type: 'qualification',
      name: `Foundation (${field.name} track)`,
      description: `${field.name} at AU Foundation Year level. Fees don't vary by field in this dataset — same indicative range across every AU Foundation Year track.`,
      duration: foundationDuration,
      cost: foundationCost,
      institutionCount: foundationOfferingUnis.length,
      countryOrigin: 'MY',
      countryDestination: 'AU',
      field: field.id,
    });
    wireFoundationNode(foundationId);

    const degreeId = `au-degree-${field.id}`;
    let degreeMinMonths = Infinity;
    let degreeMaxMonths = 0;
    let degreeMinCost = Infinity;
    let degreeMaxCost = 0;
    for (const uniName of offeringUniNames) {
      const entry = fieldFees[uniName];
      if (!entry.total_aud || !entry.annual_aud || entry.total_rm == null) continue;
      const months = deriveDurationMonths(entry.total_aud, entry.annual_aud);
      degreeMinMonths = Math.min(degreeMinMonths, months);
      degreeMaxMonths = Math.max(degreeMaxMonths, months);
      degreeMinCost = Math.min(degreeMinCost, entry.total_rm);
      degreeMaxCost = Math.max(degreeMaxCost, entry.total_rm);
    }
    nodes.push({
      id: degreeId,
      type: 'programme',
      name: `AU Bachelor's — ${field.name}`,
      description: `${field.name} at AU undergraduate level. Course titles and fees vary by institution — pick one below to see its fixed figures.`,
      duration: Number.isFinite(degreeMinMonths) ? { minMonths: degreeMinMonths, maxMonths: degreeMaxMonths } : undefined,
      cost: Number.isFinite(degreeMinCost) ? { minMYR: degreeMinCost, maxMYR: degreeMaxCost } : undefined,
      institutionCount: offeringUniNames.length,
      countryOrigin: 'MY',
      countryDestination: 'AU',
      field: field.id,
    });

    for (const uniName of offeringUniNames) {
      const entry = fieldFees[uniName];
      if (!entry.total_aud || !entry.annual_aud || entry.total_rm == null) continue;
      edges.push({
        id: `e-${degreeId}-${instId(uniName)}`,
        from: degreeId,
        to: instId(uniName),
        kind: 'OPTIONAL',
        validity: 'VALID',
        offeringDurationMonths: deriveDurationMonths(entry.total_aud, entry.annual_aud),
        offeringCostMYR: entry.total_rm,
        offeringAnnualAUD: entry.annual_aud,
        offeringCostAUD: entry.total_aud,
        offeringCourseName: entry.programme,
        offeringScholarshipPct: entry.scholarship_pct,
      });
    }

    // Direct-degree entry from A-Level/STPM/IBDP/UEC/AUSMAT/SACE/MUFY, and from the AU Foundation Year.
    for (const routeId of AU_DIRECT_DEGREE_ROUTE_IDS) {
      edges.push({ id: `e-${routeId}-${degreeId}`, from: routeId, to: degreeId, kind: 'OPTIONAL', validity: 'VALID' });
    }
    edges.push({ id: `e-${foundationId}-${degreeId}`, from: foundationId, to: degreeId, kind: 'OPTIONAL', validity: 'VALID' });
    for (const route of FOUNDATION_TRACK_ROUTES) {
      // Foundation (Arts track) can't progress into a Science/Engineering/Healthcare degree —
      // Foundation (Science track) has no such restriction.
      if (route.id.endsWith('foundation-arts-track') && SCIENCE_ENGINEERING_HEALTH_FIELD_IDS.has(field.id)) continue;
      edges.push({ id: `e-${route.id}-${degreeId}`, from: route.id, to: degreeId, kind: 'OPTIONAL', validity: 'VALID' });
    }

    // The two broad MY Foundation tracks (Arts / Science) lead straight to a AU degree too, not just the field-specific MY Foundation
    // below, so a student who took one can choose to continue abroad from "+ Add next step". The Arts track keeps its usual restriction.
    for (const trackId of FOUNDATION_TRACK_ROUTE_IDS) {
      if (trackId === 'foundation-arts-track' && SCIENCE_ENGINEERING_HEALTH_FIELD_IDS.has(field.id)) continue;
      edges.push({ id: `e-${trackId}-${degreeId}`, from: trackId, to: degreeId, kind: 'OPTIONAL', validity: 'VALID' });
    }

    // MY Foundation progressing straight to an AU degree — no advanced standing, matching this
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

    // Advanced standing from a matching MY Diploma, per the Malaysian_Diploma entry-rule bar
    // ("credit transfer to Year 2") — only wired when that field actually has a generated
    // diploma-{field} node in the MY graph.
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

    // Navitas Pathway Programme's Bachelor's stage — a restricted-institution degree node
    // reachable only from au-foundation-navitas, never from the regular Foundation/direct-degree
    // routes. Full duration/cost, no advancedStandingMonths — Navitas doesn't grant credit, it's
    // a normal Foundation → Degree progression just gated to fewer universities.
    if (!NAVITAS_EXCLUDED_FIELD_IDS.has(field.id)) {
      const navitasUniNames = AU_NAVITAS_PARTNER_UNIVERSITIES.filter((name) => fieldFees[name]?.offered);
      if (navitasUniNames.length > 0) {
        const navitasDegreeId = `au-degree-navitas-${field.id}`;
        let navitasDegMinMonths = Infinity;
        let navitasDegMaxMonths = 0;
        let navitasDegMinCost = Infinity;
        let navitasDegMaxCost = 0;
        for (const uniName of navitasUniNames) {
          const entry = fieldFees[uniName];
          if (!entry.total_aud || !entry.annual_aud || entry.total_rm == null) continue;
          const months = deriveDurationMonths(entry.total_aud, entry.annual_aud);
          navitasDegMinMonths = Math.min(navitasDegMinMonths, months);
          navitasDegMaxMonths = Math.max(navitasDegMaxMonths, months);
          navitasDegMinCost = Math.min(navitasDegMinCost, entry.total_rm);
          navitasDegMaxCost = Math.max(navitasDegMaxCost, entry.total_rm);
        }
        nodes.push({
          id: navitasDegreeId,
          type: 'programme',
          name: `AU Bachelor's (Navitas Pathway) — ${field.name}`,
          description: `${field.name} at AU undergraduate level via the Navitas Pathway Programme — only offered at Navitas partner universities. Course titles and fees vary by institution — pick one below to see its fixed figures.`,
          duration: Number.isFinite(navitasDegMinMonths) ? { minMonths: navitasDegMinMonths, maxMonths: navitasDegMaxMonths } : undefined,
          cost: Number.isFinite(navitasDegMinCost) ? { minMYR: navitasDegMinCost, maxMYR: navitasDegMaxCost } : undefined,
          institutionCount: navitasUniNames.length,
          countryOrigin: 'MY',
          countryDestination: 'AU',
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
          if (!entry.total_aud || !entry.annual_aud || entry.total_rm == null) continue;
          edges.push({
            id: `e-${navitasDegreeId}-${instId(uniName)}`,
            from: navitasDegreeId,
            to: instId(uniName),
            kind: 'OPTIONAL',
            validity: 'VALID',
            offeringDurationMonths: deriveDurationMonths(entry.total_aud, entry.annual_aud),
            offeringCostMYR: entry.total_rm,
            offeringAnnualAUD: entry.annual_aud,
            offeringCostAUD: entry.total_aud,
            offeringCourseName: entry.programme,
            offeringScholarshipPct: entry.scholarship_pct,
          });
        }
      }
    }

    // Master's/PhD — one fee product per university (not per field), so reuse the same offering
    // university set as the Bachelor's above; postgraduate.json has no per-field "offered" flag.
    const masterId = `au-master-${field.id}`;
    const phdId = `au-phd-${field.id}`;
    let masterMinCost = Infinity;
    let masterMaxCost = 0;
    let phdMinMonths = Infinity;
    let phdMaxMonths = 0;
    let phdMinCost = Infinity;
    let phdMaxCost = 0;
    for (const uniName of offeringUniNames) {
      const pg = auPostgraduate[uniName];
      if (!pg) continue;
      masterMinCost = Math.min(masterMinCost, pg.masters_total_rm);
      masterMaxCost = Math.max(masterMaxCost, pg.masters_total_rm);
      const phdMonths = deriveDurationMonths(pg.phd_total_aud, pg.phd_annual_aud);
      phdMinMonths = Math.min(phdMinMonths, phdMonths);
      phdMaxMonths = Math.max(phdMaxMonths, phdMonths);
      phdMinCost = Math.min(phdMinCost, pg.phd_total_rm);
      phdMaxCost = Math.max(phdMaxCost, pg.phd_total_rm);
    }

    nodes.push({
      id: masterId,
      type: 'programme',
      name: `AU Master's — ${field.name}`,
      description: `${field.name} at AU postgraduate coursework level (typically 1.5 years). Fees vary by institution — pick one below to see its fixed figures.`,
      duration: { minMonths: AU_MASTER_DURATION_MONTHS, maxMonths: AU_MASTER_DURATION_MONTHS },
      cost: Number.isFinite(masterMinCost) ? { minMYR: masterMinCost, maxMYR: masterMaxCost } : undefined,
      institutionCount: offeringUniNames.length,
      countryOrigin: 'MY',
      countryDestination: 'AU',
      field: field.id,
    });
    nodes.push({
      id: phdId,
      type: 'programme',
      name: `AU PhD — ${field.name}`,
      description: `${field.name} at AU doctoral level (~3.5 years). Many PhDs are funded via RTP (fees offset + stipend) — the figures below are a self-funded upper bound. Fees vary by institution — pick one below to see its fixed figures.`,
      duration: Number.isFinite(phdMinMonths) ? { minMonths: phdMinMonths, maxMonths: phdMaxMonths } : undefined,
      cost: Number.isFinite(phdMinCost) ? { minMYR: phdMinCost, maxMYR: phdMaxCost } : undefined,
      institutionCount: offeringUniNames.length,
      countryOrigin: 'MY',
      countryDestination: 'AU',
      field: field.id,
    });

    for (const uniName of offeringUniNames) {
      const pg = auPostgraduate[uniName];
      if (!pg) continue;
      edges.push({
        id: `e-${masterId}-${instId(uniName)}`,
        from: masterId,
        to: instId(uniName),
        kind: 'OPTIONAL',
        validity: 'VALID',
        offeringDurationMonths: AU_MASTER_DURATION_MONTHS,
        offeringCostMYR: pg.masters_total_rm,
        offeringAnnualAUD: pg.masters_annual_aud,
        offeringCostAUD: pg.masters_annual_aud,
        offeringScholarshipPct: pg.masters_scholarship_pct,
      });
      const phdMonths = deriveDurationMonths(pg.phd_total_aud, pg.phd_annual_aud);
      edges.push({
        id: `e-${phdId}-${instId(uniName)}`,
        from: phdId,
        to: instId(uniName),
        kind: 'OPTIONAL',
        validity: 'VALID',
        offeringDurationMonths: phdMonths,
        offeringCostMYR: pg.phd_total_rm,
        offeringAnnualAUD: pg.phd_annual_aud,
        offeringCostAUD: pg.phd_total_aud,
      });
    }

    edges.push({ id: `e-${degreeId}-${masterId}`, from: degreeId, to: masterId, kind: 'OPTIONAL', validity: 'VALID' });
    edges.push({ id: `e-${masterId}-${phdId}`, from: masterId, to: phdId, kind: 'OPTIONAL', validity: 'VALID' });

    // A completed MY Bachelor's transferring straight into an AU Master's — only wired when that
    // field actually has a generated degree-{field} node in the MY graph.
    if (institutionsOffering(field.id, 'degree', myFees).length > 0) {
      edges.push({ id: `e-degree-${field.id}-${masterId}`, from: `degree-${field.id}`, to: masterId, kind: 'OPTIONAL', validity: 'VALID' });
    }
  }

  return { nodes, edges };
}
