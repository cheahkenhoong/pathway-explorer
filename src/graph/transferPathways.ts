import type { GraphIndex } from './traversal';
import type { Country, Edge, GraphNode } from '../types/graph';
import type { RecommendedDestination } from './recommendedUniversityMap';
import { resolveRecommendedUniversity } from './recommendedUniversityMap';
import { PREU_QUALIFICATION_TO_ROUTE_ID, isGenericProvider, resolveInstitution, resolvePreUInstitution } from './resolveProviderInstitution';
import type { ChainStep } from './resolveProviderInstitution';
import { RECOMMENDED_FIELD_MAP } from './recommendedFieldMap';
import { universities, scholarships as meritScholarshipData } from './pathwayData';
import { computeFeeBreakdown, waiverRangeAcrossTiers } from '../engines/scholarships';
import {
  PTPTN_STUDY_LEVEL_LABEL,
  ptptnAnnualAmount,
  ptptnFundingTier,
  ptptnLoanRowFor,
  ptptnLoanUnavailableReason,
  ptptnProgrammeYears,
  ptptnStudyLevelFor,
} from '../engines/ptptn';
import type { PtptnSettings } from '../engines/ptptn';
import type { PtptnLoanRow } from '../engines/types';
import { specialScholarships as allSpecialScholarships } from '../data/specialScholarships';
import type { SpecialScholarship } from '../types/scholarship';
import transferPathwaysJson from '../pathway-data/transfer/transfer_pathways.json';

/** One row of src/pathway-data/transfer/transfer_pathways.json — see that file's own `meta` for
 * the four route types' real-world meaning. As of dataset version 0.3, `fieldOfStudyId` is the
 * SAME canonical field id Recommended Pathways uses (graph/recommendedFieldMap.ts's
 * RECOMMENDED_FIELD_MAP) — used only to source a real fee ESTIMATE from elsewhere in the app's
 * graph (see estimateTransferRouteCostMYR below), since this dataset carries no fee data of its
 * own. Node generation still mints one small, self-contained set of graph nodes per route (see
 * generateTransferPathwaysGraph) rather than reusing the shared foundation-{field}/degree-{field}
 * nodes — these are still named, specific partnerships, not generic level-based templates. */
export interface TransferRouteRecord {
  id: string;
  category: 'Guaranteed Transfer' | 'Foreign Award' | 'Precedent';
  routeType: 'Articulation' | 'Top-Up' | 'Foreign Award' | 'Precedent';
  fieldOfStudy: string;
  fieldOfStudyId: string;
  homeUniversity: string;
  homeUniversityId: string;
  entryFrom: string;
  preU: { qualification: string; provider: string; years: number } | null;
  /** `description` is a free-text summary of the local stage (e.g. "Taylor's University — Year
   * 1-2", "Tunku Abdul Rahman UMT — Diploma in Business", "Sunway University — full degree
   * delivered locally") — always prefixed with the home university's own name, see
   * localStageShape() in TransferPathwayPicker.tsx for how the display strips that prefix back
   * off. There's no separate short qualification-name field as of dataset version 0.3. */
  localStage: { description: string; provider: string; years: number };
  overseasStage: { university: string; universityId: string; country: 'UK' | 'Australia'; years: number } | null;
  partnerUniversity?: string;
  partnerUniversityId?: string;
  /** Only present on Foreign Award records (no `overseasStage`) — the country whose university is
   * awarding the degree, even though it's delivered entirely in Malaysia. */
  country?: 'UK' | 'Australia';
  split: string;
  awardedBy: string;
  guarantee: string;
  studentsPlaced?: number;
  confidence?: 'High' | 'Medium' | 'Low — small sample' | null;
  creditRecognition?: string;
  progressionRequirement: string;
  totalYears: number;
  lastVerified: string;
  note: string | null;
  verified: boolean;
}

export const transferRoutes = transferPathwaysJson.routes as TransferRouteRecord[];
export const transferPathwaysMeta = transferPathwaysJson.meta;

export type TransferCategoryKey = 'guaranteed' | 'foreign-award' | 'precedent';

export interface TransferCategoryMeta {
  key: TransferCategoryKey;
  datasetCategory: TransferRouteRecord['category'];
  title: string;
  /** Brief, card-face explanation — shown in smaller font under the category title. */
  description: string;
  /** Shown above the title on the category chooser card. */
  icon: string;
  /** Foreign Award has no "Study Destination" step — the degree is delivered entirely in
   * Malaysia, so there's nothing to pick a destination for. */
  hasDestinationStep: boolean;
}

export const TRANSFER_CATEGORIES: TransferCategoryMeta[] = [
  {
    key: 'guaranteed',
    datasetCategory: 'Guaranteed Transfer',
    title: 'Guaranteed Overseas Transfer Pathways',
    description:
      'Contractual agreement. Study part of your degree in Malaysia, then transfer overseas — the remaining years and final award are guaranteed by the partnership.',
    icon: '✈️',
    hasDestinationStep: true,
  },
  {
    key: 'foreign-award',
    datasetCategory: 'Foreign Award',
    title: 'Foreign University Award Pathways',
    description: "3+0 / 4+0 delivered entirely in Malaysia. Earn a foreign university's own degree — no transfer at all.",
    icon: '🏅',
    hasDestinationStep: true,
  },
  {
    key: 'precedent',
    datasetCategory: 'Precedent',
    title: 'Popular Overseas Uni Transfers',
    description:
      'The overseas universities Malaysian students transfer to most, like Melbourne, Warwick and Manchester. Not guaranteed, but many past successes; assessed case by case.',
    icon: '🌟',
    hasDestinationStep: true,
  },
];

/** Distinct field-of-study values actually present in this category's routes, sorted — no fixed
 * 10-field list, since this dataset's own field vocabulary is much broader than that. */
export function fieldsOfStudyFor(datasetCategory: TransferRouteRecord['category']): string[] {
  const fields = new Set(transferRoutes.filter((r) => r.category === datasetCategory).map((r) => r.fieldOfStudy));
  return [...fields].sort();
}

/** Destinations actually present in this category's routes. Reads `overseasStage.country` when
 * present, else the Foreign-Award-style top-level `country` field (the awarding university's country). */
export function destinationsFor(datasetCategory: TransferRouteRecord['category']): ('UK' | 'Australia')[] {
  const countries = new Set(
    transferRoutes
      .filter((r) => r.category === datasetCategory)
      .map((r) => r.overseasStage?.country ?? r.country)
      .filter((c): c is 'UK' | 'Australia' => Boolean(c)),
  );
  return [...countries].sort();
}

/** The university whose name ends up on the final degree — the overseas partner for Guaranteed
 * Transfer/Precedent, or the foreign awarding partner for Foreign Award (which never leaves
 * Malaysia, but the award is still theirs). Shown per-route as the distinguishing "Awarded by"
 * detail — see groupTransferRoutesByLocalUniversity's own doc comment for why the shortlist
 * itself is no longer grouped by this. */
export function awardingUniversityFor(route: TransferRouteRecord): { name: string; id: string } {
  if (route.overseasStage) return { name: route.overseasStage.university, id: route.overseasStage.universityId };
  return { name: route.awardedBy, id: route.partnerUniversityId ?? route.awardedBy };
}

/** Routes in one category, narrowed by field (null = every field) and destination. */
export function transferRoutesFor(
  datasetCategory: TransferRouteRecord['category'],
  fieldOfStudy: string | null,
  destination?: 'UK' | 'Australia',
): TransferRouteRecord[] {
  return transferRoutes.filter(
    (r) =>
      r.category === datasetCategory &&
      (fieldOfStudy === null || r.fieldOfStudy === fieldOfStudy) &&
      (!destination || (r.overseasStage?.country ?? r.country) === destination),
  );
}

export interface TransferUniversityGroup {
  university: string;
  universityId: string;
  routes: TransferRouteRecord[];
}

/** Groups routes by `homeUniversity` (the local Malaysian university), alphabetically — per
 * explicit user direction: a student browsing this picker wants to know WHICH local university
 * to study at that offers these transfer options, so the local university is the top-level
 * heading and its various overseas transfer pathways are the sub-options underneath (each row
 * still names its own awarding university via `awardingUniversityFor`, see
 * TransferPathwayPicker.tsx). Mirrors recommendedPathways.ts's `pickRecommendedShortlist`
 * grouping shape so the UI can render both with the same list-of-groups pattern. */
export function groupTransferRoutesByLocalUniversity(routes: TransferRouteRecord[]): TransferUniversityGroup[] {
  const groups = new Map<string, TransferUniversityGroup>();
  for (const route of routes) {
    const id = route.homeUniversityId;
    const existing = groups.get(id);
    if (existing) existing.routes.push(route);
    else groups.set(id, { university: route.homeUniversity, universityId: id, routes: [route] });
  }
  return [...groups.values()].sort((a, b) => a.university.localeCompare(b.university));
}

export interface OverseasUniversityGroup extends TransferUniversityGroup {
  country: 'UK' | 'Australia';
  /** Malaysian students who have made these transfers (Precedent routes only; 0 when not recorded). */
  studentsPlaced: number;
}

/** Groups routes by the overseas university the student transfers to — the "Popular Overseas Uni Transfers"
 * picker leads with where students end up, the Malaysian starting points being the options underneath. Most
 * students placed first, then name. Routes without an overseas stage (Foreign Award) are left out. */
export function groupTransferRoutesByOverseasUniversity(routes: TransferRouteRecord[]): OverseasUniversityGroup[] {
  const groups = new Map<string, OverseasUniversityGroup>();
  for (const route of routes) {
    const stage = route.overseasStage;
    if (!stage) continue;
    const existing = groups.get(stage.universityId);
    const placed = route.studentsPlaced ?? 0;
    if (existing) {
      existing.routes.push(route);
      existing.studentsPlaced += placed;
    } else {
      groups.set(stage.universityId, { university: stage.university, universityId: stage.universityId, country: stage.country, studentsPlaced: placed, routes: [route] });
    }
  }
  for (const g of groups.values()) g.routes.sort((a, b) => (b.studentsPlaced ?? 0) - (a.studentsPlaced ?? 0) || a.homeUniversity.localeCompare(b.homeUniversity));
  return [...groups.values()].sort((a, b) => b.studentsPlaced - a.studentsPlaced || a.university.localeCompare(b.university));
}

const transferNodeIds = {
  preu: (routeId: string) => `transfer-${routeId}-preu`,
  local: (routeId: string) => `transfer-${routeId}-local`,
  award: (routeId: string) => `transfer-${routeId}-award`,
};

function toCountryCode(destination: 'UK' | 'Australia'): Country {
  return destination === 'UK' ? 'UK' : 'AU';
}

/** Strips `localStage.description`'s own "{homeUniversity} — " prefix (confirmed universal across
 * the dataset), leaving just the shape ("Year 1-2", "Diploma in Business", "full degree delivered
 * locally") — the university name is already shown separately everywhere this is used (the group
 * header, the node's own institution tag), so repeating it here would be redundant. Falls back to
 * the whole string if the expected " — " separator isn't found. */
export function localStageShape(route: TransferRouteRecord): string {
  const prefix = `${route.homeUniversity} — `;
  return route.localStage.description.startsWith(prefix) ? route.localStage.description.slice(prefix.length) : route.localStage.description;
}

function exactDuration(years: number): { minMonths: number; maxMonths: number } {
  const months = Math.round(years * 12);
  return { minMonths: months, maxMonths: months };
}

/** When a route's Pre-U stage is one of the 4 well-known qualifications (A-Level/AUSMAT/SACE
 * International/MUFY), it reuses the SAME shared, already-real, already-DIY-reachable route node
 * every other Pre-U pathway in this app uses (graph/generateFieldGraph.ts's GENERIC_PREU_ROUTES)
 * instead of a per-route synthetic node — see resolvePreUNode's own doc comment below for why
 * this matters. Returns null for the "Foundation in X" qualifications, which stay per-route
 * synthetic nodes (there's no shared "generic foundation" node for these free-text variants). */
function genericPreURouteId(route: TransferRouteRecord): string | null {
  return route.preU ? (PREU_QUALIFICATION_TO_ROUTE_ID[route.preU.qualification] ?? null) : null;
}

/**
 * Resolves one Transfer Pathways route into the chain of graph nodes generated for it below —
 * always succeeds (every route gets its own nodes, no field-matching to fail), so this only ever
 * returns null when the route's own required node is somehow missing from `index` (shouldn't
 * happen once generateTransferPathwaysGraph's output is merged into the base graph).
 */
export function resolveTransferRouteChain(route: TransferRouteRecord, index: GraphIndex): ChainStep[] | null {
  const localId = transferNodeIds.local(route.id);
  if (!index.graph.nodes[localId]) return null;

  const steps: ChainStep[] = [];

  if (route.preU) {
    const genericRouteId = genericPreURouteId(route);
    if (genericRouteId) {
      // Shared node — has real edges to EVERY Malaysian institution that genuinely runs this
      // Pre-U track (7 for A-Level, not just the one this record happens to name), so "1. Choose
      // Uni & Course" always has real options and "3. See Fees & Scholarships" gets the app's
      // real merit-tier/PTPTN engines — not the synthetic-node estimate categories 2-4's other
      // stages fall back to (see EstimatedFeeButton.tsx).
      steps.push({
        graphNodeId: genericRouteId,
        institution: resolvePreUInstitution(route.homeUniversity, route.preU.provider, genericRouteId, index),
      });
    } else {
      const preuId = transferNodeIds.preu(route.id);
      if (index.graph.nodes[preuId]) {
        steps.push({ graphNodeId: preuId, institution: resolveInstitution(route.preU.provider, 'Malaysia', preuId, index) });
      }
    }
  }

  if (route.overseasStage) {
    // Guaranteed Transfer (Articulation/Top-Up) / Precedent — local stage delivered by the home
    // Malaysian university, award stage delivered (and awarded) overseas.
    steps.push({ graphNodeId: localId, institution: resolveInstitution(route.homeUniversity, 'Malaysia', localId, index) });
    const awardId = transferNodeIds.award(route.id);
    if (index.graph.nodes[awardId]) {
      const destination: RecommendedDestination = route.overseasStage.country;
      steps.push({
        graphNodeId: awardId,
        institution: resolveInstitution(route.overseasStage.university, destination, awardId, index),
      });
    }
  } else {
    // Foreign Award — delivered entirely in Malaysia, no transfer. The local stage's institution
    // is deliberately the AWARDING foreign partner (not the home delivery university) — see
    // generateTransferPathwaysGraph's own doc comment for why.
    const destination: RecommendedDestination | undefined = route.country;
    steps.push({
      graphNodeId: localId,
      institution: destination ? resolveInstitution(route.awardedBy, destination, localId, index) : { kind: 'none' },
    });
  }

  return steps;
}

function levelNodeId(appField: string, destination: RecommendedDestination, level: 'foundation' | 'diploma' | 'degree'): string {
  const prefix = destination === 'Malaysia' ? '' : destination === 'UK' ? 'uk-' : 'au-';
  return `${prefix}${level}-${appField}`;
}

/** This dataset carries no fee data of its own (see the module doc comment) — this looks up, for
 * one already-resolved real institution, the REAL fee this same institution charges for a
 * matching level+field elsewhere in the app's own graph (e.g. Coventry University's own real
 * `uk-degree-business` offering), and prorates it to the route's own stage length. This is
 * necessarily an ESTIMATE, not this specific route's own confirmed price — the UI must always
 * label it as such (see TransferPathwayPicker.tsx's "Est." prefix). Returns null wherever no real
 * offering edge exists for that institution+level+field (most Foreign Award home universities
 * aren't in this app's real institution data at all, and some fields have no foundation/diploma
 * node) — never a guessed number. */
function estimateStageCostMYR(nodeId: string, instId: string, years: number, index: GraphIndex): number | null {
  const edge = index.graph.edges.find((e) => e.from === nodeId && e.to === instId);
  if (edge?.offeringCostMYR === undefined || !edge.offeringDurationMonths) return null;
  const annualRateMYR = edge.offeringCostMYR / (edge.offeringDurationMonths / 12);
  return Math.round(annualRateMYR * years);
}

export type TransferStageKind = 'preu' | 'local' | 'award';

/** Everything needed to price and describe ONE stage's real-data source: which institution it
 * resolved to, the real shared-graph node whose offering edge carries the real fee (and, for a
 * UK/AU institution, real scholarship %) to draw from, the level that node represents (for PTPTN
 * purposes), and this stage's own duration. Shared by estimateStageForRoute (just the cost) and
 * computeTransferFeeDetails (the full popup) so neither can drift from the other's idea of "which
 * institution/level this stage actually is". Returns null wherever no real institution match
 * exists for this specific stage — same honest degrade used everywhere else in this feature. */
function resolveStageOffering(
  route: TransferRouteRecord,
  stage: TransferStageKind,
): { instId: string; degreeNodeId: string; level: 'foundation' | 'diploma' | 'degree'; years: number; appField: string } | null {
  const appField = RECOMMENDED_FIELD_MAP[route.fieldOfStudyId];
  if (!appField) return null;

  if (stage === 'preu') {
    if (!route.preU || genericPreURouteId(route)) return null; // generic case uses a real shared node directly, see resolveTransferRouteChain
    if (isGenericProvider(route.preU.provider)) return null;
    const instId = resolveRecommendedUniversity(route.preU.provider, 'Malaysia');
    if (!instId) return null;
    return { instId, degreeNodeId: levelNodeId(appField, 'Malaysia', 'foundation'), level: 'foundation', years: route.preU.years, appField };
  }

  if (stage === 'local') {
    if (route.overseasStage) {
      if (isGenericProvider(route.homeUniversity)) return null;
      const instId = resolveRecommendedUniversity(route.homeUniversity, 'Malaysia');
      if (!instId) return null;
      const level = route.routeType === 'Top-Up' ? 'diploma' : 'degree';
      return { instId, degreeNodeId: levelNodeId(appField, 'Malaysia', level), level, years: route.localStage.years, appField };
    }
    // Foreign Award — this node's institution is the AWARDING partner, not homeUniversity (see
    // resolveTransferRouteChain's own doc comment for why), so it's priced/scholarship-checked
    // the same way an overseas 'award' stage is, just delivered without travel.
    if (!route.country || isGenericProvider(route.awardedBy)) return null;
    const instId = resolveRecommendedUniversity(route.awardedBy, route.country);
    if (!instId) return null;
    return { instId, degreeNodeId: levelNodeId(appField, route.country, 'degree'), level: 'degree', years: route.localStage.years, appField };
  }

  // stage === 'award'
  if (!route.overseasStage || isGenericProvider(route.overseasStage.university)) return null;
  const instId = resolveRecommendedUniversity(route.overseasStage.university, route.overseasStage.country);
  if (!instId) return null;
  return {
    instId,
    degreeNodeId: levelNodeId(appField, route.overseasStage.country, 'degree'),
    level: 'degree',
    years: route.overseasStage.years,
    appField,
  };
}

/** Estimates ONE stage's own cost — shared by estimateTransferRouteCostMYR (sums every stage, for
 * the picker's whole-route figure) and estimateTransferNodeCostMYR (one stage only, for the
 * per-card fees tile once a route is placed on canvas) so the two never drift out of sync. */
export function estimateStageForRoute(route: TransferRouteRecord, stage: TransferStageKind, index: GraphIndex): number | null {
  if (stage === 'preu' && route.preU) {
    const genericRouteId = genericPreURouteId(route);
    if (genericRouteId) {
      // Same resolution priority resolveTransferRouteChain uses, so the picker's estimate always
      // matches whichever institution actually ends up attached once placed.
      const resolved = resolvePreUInstitution(route.homeUniversity, route.preU.provider, genericRouteId, index);
      return resolved.kind === 'real' ? estimateStageCostMYR(genericRouteId, resolved.instId, route.preU.years, index) : null;
    }
  }
  const offering = resolveStageOffering(route, stage);
  return offering ? estimateStageCostMYR(offering.degreeNodeId, offering.instId, offering.years, index) : null;
}

/** Sums an estimated total cost across every stage of a route that has real fee data to source
 * from (see estimateStageCostMYR) — null when NOT ONE stage has any (e.g. the route's field isn't
 * in RECOMMENDED_FIELD_MAP, or none of its institutions are real matches in this app's data).
 * Always an approximation: real per-route fees aren't in this dataset at all. */
export function estimateTransferRouteCostMYR(route: TransferRouteRecord, index: GraphIndex): number | null {
  const stages: TransferStageKind[] = route.overseasStage ? ['preu', 'local', 'award'] : ['preu', 'local'];
  let total = 0;
  let hasAny = false;
  for (const stage of stages) {
    const estimate = estimateStageForRoute(route, stage, index);
    if (estimate !== null) {
      total += estimate;
      hasAny = true;
    }
  }
  return hasAny ? total : null;
}

/** Same estimate as estimateTransferRouteCostMYR, but for just ONE already-placed node — used by
 * the "3. See Fees & Scholarships" tile on a placed card (see EstimatedFeeButton.tsx), which shows
 * only that stage's own figure, matching how every other node on the canvas shows its own cost
 * rather than the whole pathway's total. Parses the route id + stage back out of the node id
 * (`transfer-{routeId}-preu`/`-local`/`-award`, see transferNodeIds above) — null if the id isn't
 * one of this module's own generated node ids, or the route/stage combination has no real fee
 * data to source from. */
export function estimateTransferNodeCostMYR(graphNodeId: string, index: GraphIndex): number | null {
  const parsed = parseTransferNodeId(graphNodeId);
  if (!parsed) return null;
  return estimateStageForRoute(parsed.route, parsed.stage, index);
}

function parseTransferNodeId(graphNodeId: string): { route: TransferRouteRecord; stage: TransferStageKind } | null {
  const match = graphNodeId.match(/^transfer-(.+)-(preu|local|award)$/);
  if (!match) return null;
  const [, routeId, stage] = match;
  const route = transferRoutes.find((r) => r.id === routeId);
  return route ? { route, stage: stage as TransferStageKind } : null;
}

export interface TransferFeePtptnInfo {
  studyLevelLabel: string;
  /** null when PTPTN doesn't fund this specific level+institution combination at all (see
   * ptptnLoanUnavailableReason) — `unavailableReason` explains why in that case. */
  row: PtptnLoanRow | null;
  unavailableReason: string | null;
  /** Only set once the student's own funding tier is known (see usePtptnSettings) AND a row
   * exists — the same "answer the income question first" gate the real PTPTN section uses. */
  annualMYR: number | null;
  totalMYR: number | null;
  programmeYears: number;
}

export interface TransferFeeDetails {
  institutionName: string;
  /** This stage's own fixed fee — already resolved to one specific real institution, so always a
   * single figure (see estimateStageCostMYR), never a range. */
  grossFeeMYR: number;
  /** Set only for a real UK/AU institution (this stage's award, or a Foreign Award's local stage
   * — see resolveStageOffering's own doc comment) — that institution's own real, fixed tuition
   * scholarship % (graph/generateUkFieldGraph.ts's/generateAuFieldGraph.ts's offeringScholarshipPct),
   * not an estimate. Mirrors how the real DIY flow treats UK/AU scholarships: a known, fixed
   * per-offering rate, never gated on results. */
  definiteScholarshipPercent: number | null;
  definiteNetFeeMYR: number | null;
  /** Set only for a MY institution (never UK/AU) — the range of merit-scholarship outcomes across
   * every tier this institution could waive, since this feature has no real "prior result" to
   * narrow it down to one tier the way the DIY flow's own pending state does. Same shape/labeling
   * as that pending state ("Potential Savings"), just permanently pending rather than resolving
   * once a result is entered. */
  potentialSavingsRangeMYR: { min: number; max: number } | null;
  /** null for a UK/AU institution (PTPTN funds Malaysian institutions only) or when the student's
   * origin isn't Malaysia. */
  ptptn: TransferFeePtptnInfo | null;
  specialScholarships: SpecialScholarship[];
}

/** The full "3. See Fees & Scholarships" popup content for one placed Transfer Pathways node —
 * gross/net fee, a merit-scholarship or UK/AU-scholarship figure, a PTPTN loan estimate, and any
 * special scholarships, all sourced from the SAME real data elsewhere in the app the picker's own
 * "Est." figures already draw from (see resolveStageOffering) — never invented. Returns null when
 * this stage has no real institution match at all to draw any of this from (e.g. an unmatched
 * Foreign Award home university) — same honest degrade as everywhere else in this feature. */
export function computeTransferFeeDetails(graphNodeId: string, index: GraphIndex, ptptnSettings: PtptnSettings): TransferFeeDetails | null {
  const parsed = parseTransferNodeId(graphNodeId);
  if (!parsed) return null;
  const { route, stage } = parsed;

  // The generic Pre-U case (A-Level/AUSMAT/SACE/MUFY) reuses a real shared node and gets the REAL
  // FeesScholarshipsButton via computeMeritTierForNode already — this function is never called
  // for it (see GraphCanvas.tsx's own routing), so resolveStageOffering's own preu branch (which
  // only ever handles the Foundation-style case) is exactly what every stage here needs.
  const offering = resolveStageOffering(route, stage);
  if (!offering) return null;
  const { instId, degreeNodeId, level, appField, years } = offering;
  const institutionName =
    stage === 'preu' ? (route.preU?.provider ?? null) : stage === 'award' && route.overseasStage ? route.overseasStage.university : route.overseasStage ? route.homeUniversity : route.awardedBy;

  const grossFeeMYR = estimateStageCostMYR(degreeNodeId, instId, years, index);
  if (grossFeeMYR === null) return null;

  const isOverseasInstitution = instId.startsWith('uk-inst-') || instId.startsWith('au-inst-');
  const specialScholarships = allSpecialScholarships.filter((s) => s.stages.includes(level));

  if (isOverseasInstitution) {
    const edge = index.graph.edges.find((e) => e.from === degreeNodeId && e.to === instId);
    const pct = edge?.offeringScholarshipPct;
    return {
      institutionName: institutionName ?? instId,
      grossFeeMYR,
      definiteScholarshipPercent: pct ?? null,
      definiteNetFeeMYR: pct !== undefined ? Math.round(grossFeeMYR * (1 - pct / 100)) : null,
      potentialSavingsRangeMYR: null,
      ptptn: null, // PTPTN funds Malaysian institutions only
      specialScholarships,
    };
  }

  const uni = universities.find((u) => `inst-${u.id}` === instId);
  let potentialSavingsRangeMYR: { min: number; max: number } | null = null;
  if (uni) {
    const waiverPct = waiverRangeAcrossTiers(uni, appField, meritScholarshipData, true);
    if (waiverPct) potentialSavingsRangeMYR = computeFeeBreakdown({ min: grossFeeMYR, max: grossFeeMYR }, waiverPct).deductionMYR;
  }

  let ptptn: TransferFeePtptnInfo | null = null;
  if (uni && ptptnSettings.originCountry === 'MY') {
    const studyLevel = ptptnStudyLevelFor(level, appField);
    const row = ptptnLoanRowFor(studyLevel, uni);
    const tier = ptptnFundingTier(ptptnSettings);
    const annualMYR = row && tier ? ptptnAnnualAmount(row, tier) : null;
    const programmeYears = ptptnProgrammeYears(years * 12);
    ptptn = {
      studyLevelLabel: PTPTN_STUDY_LEVEL_LABEL[studyLevel],
      row,
      unavailableReason: row ? null : ptptnLoanUnavailableReason(studyLevel, uni),
      annualMYR,
      totalMYR: annualMYR !== null ? annualMYR * programmeYears : null,
      programmeYears,
    };
  }

  return {
    institutionName: uni?.name ?? institutionName ?? instId,
    grossFeeMYR,
    definiteScholarshipPercent: null,
    definiteNetFeeMYR: null,
    potentialSavingsRangeMYR,
    ptptn,
    specialScholarships,
  };
}

/**
 * Generates one small set of REAL graph nodes/edges per route (2-3 stages each) — analogous to
 * generateFieldGraph()/generateUkFieldGraph()/generateAuFieldGraph(), merged into the same static
 * graph in data/seed/index.ts. Because these become real `index.graph.nodes` entries,
 * `applyRecommendedPathways` (hooks/useGraphState.ts) can place them with zero changes — the same
 * mechanism Category 1's Recommended Pathways already uses.
 *
 * No fee data exists in this dataset, so `cost` is left undefined on every node throughout (shown
 * as "—", never a fabricated figure) — only `duration` is populated, taken directly from the
 * route's own exact `years` fields.
 *
 * Deliberately no edge from spm/igcse/ibmyp into any of these nodes: they're reached only through
 * the Recommended Pathways picker's direct placement, never through the generic "+ Add next step"
 * DIY menu — these are 81 hyper-specific named partnerships, not generic level-based templates
 * (unlike Category 1's foundation-{field}/degree-{field} nodes, which genuinely belong in DIY
 * too).
 */
export function generateTransferPathwaysGraph(): { nodes: GraphNode[]; edges: Edge[] } {
  const nodes: GraphNode[] = [];
  const edges: Edge[] = [];

  const addInstitutionOfferingEdge = (stageNodeId: string, provider: string, destination: RecommendedDestination) => {
    if (isGenericProvider(provider)) return;
    const instId = resolveRecommendedUniversity(provider, destination);
    if (!instId) return;
    edges.push({ id: `e-${stageNodeId}-${instId}`, from: stageNodeId, to: instId, kind: 'OPTIONAL', validity: 'VALID' });
  };

  for (const route of transferRoutes) {
    const localId = transferNodeIds.local(route.id);
    // Generic Pre-U qualifications (A-Level/AUSMAT/SACE International/MUFY) reuse the shared
    // route node generateFieldGraph() already generates — no per-route node/edge to mint, and
    // deliberately no progression edge to `localId` either (that would surface this one
    // hyper-specific local stage as a "+ Add next step" option on every ordinary DIY A-Level
    // card, the exact DIY-menu pollution this module's own doc comment above rules out). See
    // resolveTransferRouteChain's matching branch for how placement reaches it instead.
    const preuId: string | null = route.preU && !genericPreURouteId(route) ? transferNodeIds.preu(route.id) : null;

    if (preuId && route.preU) {
      nodes.push({
        id: preuId,
        type: 'qualification',
        name: route.preU.qualification,
        duration: exactDuration(route.preU.years),
        countryOrigin: 'MY',
        countryDestination: 'MY',
      });
      addInstitutionOfferingEdge(preuId, route.preU.provider, 'Malaysia');
    }

    if (route.overseasStage) {
      nodes.push({
        id: localId,
        type: 'qualification',
        name: localStageShape(route),
        duration: exactDuration(route.localStage.years),
        countryOrigin: 'MY',
        countryDestination: 'MY',
      });
      addInstitutionOfferingEdge(localId, route.homeUniversity, 'Malaysia');

      const awardId = transferNodeIds.award(route.id);
      nodes.push({
        id: awardId,
        type: 'qualification',
        name: `${route.fieldOfStudy} (Final Year${route.overseasStage.years > 1 ? 's' : ''})`,
        duration: exactDuration(route.overseasStage.years),
        countryOrigin: 'MY',
        countryDestination: toCountryCode(route.overseasStage.country),
      });
      addInstitutionOfferingEdge(awardId, route.overseasStage.university, route.overseasStage.country);

      if (preuId) edges.push({ id: `e-${preuId}-${localId}`, from: preuId, to: localId, kind: 'OPTIONAL', validity: 'VALID' });
      edges.push({ id: `e-${localId}-${awardId}`, from: localId, to: awardId, kind: 'OPTIONAL', validity: 'VALID' });
    } else {
      // Foreign Award: one combined node for the whole locally-delivered degree, no separate
      // award node since there's no physical transfer — see resolveTransferRouteChain's own
      // doc comment for why its attached institution is the awarding partner, not homeUniversity.
      nodes.push({
        id: localId,
        type: 'qualification',
        name: `${route.fieldOfStudy} — Foreign Award, studied at ${route.homeUniversity} (no transfer)`,
        duration: exactDuration(route.localStage.years),
        countryOrigin: 'MY',
        countryDestination: 'MY',
      });
      if (route.country) addInstitutionOfferingEdge(localId, route.awardedBy, route.country);

      if (preuId) edges.push({ id: `e-${preuId}-${localId}`, from: preuId, to: localId, kind: 'OPTIONAL', validity: 'VALID' });
    }
  }

  return { nodes, edges };
}
