/**
 * Graph-side adapter for the Recommend Pathways engine: enumerates every concrete route (one
 * graduating university × pathway × local partner) for one field and one student, from the
 * GraphIndex edges (which already merge fees.json, the UK/AU fee files and preu_programmes.json),
 * and prices, tiers and entry-gates each one. The pure ranking engine (engines/recommendRanking.ts)
 * only ever sees the flat RecommendCandidate[] this produces.
 *
 * Scope notes: all-abroad Foundation + Degree is real data; all-abroad Pre-U and pathway-Diploma
 * routes use MOCK providers/fees (the graph has no such data); Malaysian Diploma routes exist only
 * where a numeric diploma fee is on file; transfer routes need partner evidence (a branch relationship or a transfer-pathways record)
 * and can't be placed on the canvas yet (no real graph node represents an arbitrary split).
 */
import type { Edge } from '../types/graph';
import type { LeveledAggregateResults, LeveledResults } from '../types/eligibility';
import type { University } from '../engines/types';
import type { GraphIndex } from './traversal';
import type {
  BudgetTier,
  CampusInfo,
  Dest,
  EntryEvaluation,
  PathwayKind,
  RecommendCandidate,
  RouteChainStep,
  RouteIntent,
  RouteStage,
  UniInfo,
} from '../engines/recommendTypes';
import { bandRowFor, classifyTier, degreeTypeFor } from '../engines/feeTiers';
import { computeEffectiveOffering } from './effectiveProperties';
import { synthesizePhaseSplit } from './phaseSplit';
import { GENERIC_PREU_ROUTE_IDS } from './generateFieldGraph';
import { RECOMMENDED_FIELD_MAP } from './recommendedFieldMap';
import { resolveRecommendedUniversity } from './recommendedUniversityMap';
import { isTwinningPair, splitsForPair, TWINNING_PARTNERS } from './twinningArrangements';
import { ABROAD_UPGRADES, MY_UPGRADES, NO_UPGRADE_FIELDS } from './transferNetwork';
import { auUniversities } from './auPathwayData';
import { ukUniversities } from './ukPathwayData';
import { scholarships as meritScholarships, universities } from './pathwayData';
import { SECONDARY_LADDER_NAME, secondaryResultRawFor } from './meritTier';
import { mockLocalDiplomaFee } from '../data/mockPreDegree';
import { transferRoutes } from './transferPathways';
import { meritTier, parseWaiverPercent, waiverFor } from '../engines/scholarships';
import { SECONDARY_QUALIFICATION_IDS } from '../eligibility/secondaryPrerequisite';
import { allAuEligibilityRules, allEligibilityRules, allUkEligibilityRules } from '../eligibility/allRules';
import { evaluateEntryGate } from '../eligibility/entryGate';
import {
  CITY_COORDS,
  PUBLIC_UNI_CAMPUSES,
  campusTypeFor,
  intakeMonthsFor,
  onCampusHousingFor,
  subjectQsFor,
} from '../data/recommendPlaceholders';

export type RootKind = 'secondary' | 'preu' | 'foundation' | 'diploma';

export function rootKindOf(rootNodeId: string): RootKind | null {
  if (SECONDARY_QUALIFICATION_IDS.includes(rootNodeId)) return 'secondary';
  if (GENERIC_PREU_ROUTE_IDS.includes(rootNodeId)) return 'preu';
  if (/^(uk-|au-)?foundation-/.test(rootNodeId)) return 'foundation';
  if (rootNodeId.startsWith('diploma-')) return 'diploma';
  return null;
}

export interface BuildInput {
  /** Also build the "move up a tier" transfers (graph/transferNetwork.ts). Only Find and Pick and Choose ask for them; the curated
   * recommendation screens stay as they were. They also list a Malaysian Diploma + the degree at the same university. */
  includeUpgrades?: boolean;
  /** The Template builder: keep every partner (no 3-partner cap) and also list a Malaysian Diploma followed by the degree at the same university. */
  forTemplate?: boolean;
  /** The Template builder: a general Foundation (Arts or Science track) in place of the field's own Foundation. Malaysian providers only. */
  trackNodeId?: string;
  /** The Template builder: one specific Pre-University programme (A-Level, IB, …) instead of the cheapest at each college. */
  preuNodeId?: string;
  /** A university the student is looking at: routes that leave from it are all kept (the 3-partner cap does not apply to them). */
  focusInstId?: string;
  /** Where the student already studies their starting programme (a graph institution id: Foundation at APU, A-Level at Taylor's). Routes that
   * begin a degree in Malaysia and then move on (twinning, transfer) leave from this university only, never from some other one. Ignored for
   * a secondary-school start, and when the student kept the start generic. */
  rootInstId?: string | null;
  index: GraphIndex;
  fieldId: string;
  /** The student's highest qualification node (spm, igcse, ibmyp, a_level, stpm, foundation-*, …). */
  rootNodeId: string;
  resultsByLevel: LeveledResults;
  aggregateResultsByLevel: LeveledAggregateResults;
}

export interface CandidateIndex {
  fieldId: string;
  rootNodeId: string;
  candidates: RecommendCandidate[];
  /** Info for every university that appears in a candidate, keyed by graph institution node id. */
  uni: Record<string, UniInfo>;
}

const DEST_CFG: Record<Dest, { pfx: string; instPrefix: string }> = {
  MY: { pfx: '', instPrefix: 'inst-' },
  UK: { pfx: 'uk-', instPrefix: 'uk-inst-' },
  AU: { pfx: 'au-', instPrefix: 'au-inst-' },
};

/** Transfer splits (local degree years + overseas degree years) by degree length — same ones the
 * fee workbook prices (General 1+2/2+1, Engineering 2+2, Medicine 2.5+2.5). */
const TRANSFER_SPLITS: Record<'GEN' | 'ENG' | 'MED', [number, number][]> = {
  GEN: [[1, 2], [2, 1]],
  ENG: [[2, 2]],
  MED: [[2.5, 2.5]],
};

const MAX_PARTNERS_PER_TIER = 3;
/** Months of advanced standing assumed for a student who already holds a Diploma. */
const DIPLOMA_ADVANCED_STANDING_MONTHS = 12;

interface Offering {
  edge: Edge;
  costMYR: number;
  months: number;
}

function offeringFor(index: GraphIndex, fromNode: string, toInst: string): Offering | null {
  const edge = (index.outgoing[fromNode] ?? []).find((e) => e.to === toInst);
  if (!edge || edge.offeringCostMYR === undefined || edge.offeringDurationMonths === undefined) return null;
  return { edge, costMYR: edge.offeringCostMYR, months: edge.offeringDurationMonths };
}

function instOfferings(index: GraphIndex, fromNode: string, dest: Dest): { instId: string; offering: Offering }[] {
  const out: { instId: string; offering: Offering }[] = [];
  for (const edge of index.outgoing[fromNode] ?? []) {
    if (!edge.to.startsWith(DEST_CFG[dest].instPrefix)) continue;
    const offering = offeringFor(index, fromNode, edge.to);
    if (offering) out.push({ instId: edge.to, offering });
  }
  return out;
}

/** Every university in one destination with a record in the data, keyed by graph institution id. */
export function universitiesFor(index: GraphIndex, dest: Dest): UniInfo[] {
  return Object.keys(index.graph.nodes)
    .filter((id) => id.startsWith(DEST_CFG[dest].instPrefix))
    .map((id) => buildUniInfo(index, id, dest))
    .filter((u): u is UniInfo => u !== null);
}

/** Graph institution ids of the universities in one destination offering a degree in this field. */
export function degreeProvidersFor(index: GraphIndex, dest: Dest, fieldId: string): string[] {
  return instOfferings(index, `${DEST_CFG[dest].pfx}degree-${fieldId}`, dest).map((o) => o.instId);
}

/** One candidate index covering several fields at once (the "All fields" views). `fieldId` is left empty because the
 * candidates carry their own field. Candidate ids are unique across fields, so ticks never collide. */
export function mergeCandidateIndexes(rootNodeId: string, parts: readonly CandidateIndex[]): CandidateIndex {
  const uni: Record<string, UniInfo> = {};
  const candidates: RecommendCandidate[] = [];
  for (const part of parts) {
    Object.assign(uni, part.uni);
    candidates.push(...part.candidates);
  }
  return { fieldId: '', rootNodeId, candidates, uni };
}

/** Every field that has at least one degree offering, in the order the field-of-study areas list them. */
export function allOfferedFieldIds(index: GraphIndex, orderedFieldIds: readonly string[]): string[] {
  return orderedFieldIds.filter((id) => fieldHasOfferings(index, id));
}

/** Whether any destination offers a degree in this field — fields without one (e.g. ACCA, which
 * has no fee data) would only ever produce an empty report, so the picker hides them. */
export function fieldHasOfferings(index: GraphIndex, fieldId: string): boolean {
  return (['MY', 'UK', 'AU'] as const).some((d) => instOfferings(index, `${DEST_CFG[d].pfx}degree-${fieldId}`, d).length > 0);
}

function edgeBetween(index: GraphIndex, from: string, to: string): Edge | undefined {
  return (index.outgoing[from] ?? []).find((e) => e.to === to);
}

// ---------------------------------------------------------------------------------------------
// University info
// ---------------------------------------------------------------------------------------------

export function buildUniInfo(index: GraphIndex, instId: string, dest: Dest): UniInfo | null {
  const node = index.graph.nodes[instId];
  if (!node) return null;
  if (dest === 'MY') {
    const rec = universities.find((u) => `inst-${u.id}` === instId);
    if (!rec) return null;
    const sector = rec.scholarship_profile === 'PUBLIC' ? 'public' : 'private';
    const raw = rec.campuses && rec.campuses.length > 0 ? rec.campuses : (PUBLIC_UNI_CAMPUSES[rec.id] ?? []);
    return {
      id: instId,
      name: node.name,
      dest,
      sector,
      campuses: raw.map((cp) => campusInfo('MY', rec.id, cp.city, cp.state)),
      qsWorld: rec.rankings?.qsWorld2026 ?? null,
      qsSubject: subjectQsFor('MY', rec.id),
      qsSubjectQuality: 'simulated',
      intakeMonths: intakeMonthsFor('MY', rec.id, sector),
      intakeQuality: 'placeholder',
    };
  }
  const list = dest === 'UK' ? ukUniversities : auUniversities;
  const rec = list.find((u) => u.name === node.name);
  if (!rec) return null;
  // The UK source has no sector field, but every one of its 44 universities is publicly funded.
  const sector: 'public' | 'private' =
    dest === 'AU' && 'sector' in rec && String((rec as { sector?: string }).sector).toLowerCase() === 'private' ? 'private' : 'public';
  return {
    id: instId,
    name: node.name,
    dest,
    sector,
    campuses: (rec.campuses ?? []).map((cp) => campusInfo(dest, rec.name, cp.city, cp.state)),
    qsWorld: rec.rankings?.qsWorld2026 ?? null,
    qsSubject: subjectQsFor(dest, rec.name),
    qsSubjectQuality: 'simulated',
    intakeMonths: intakeMonthsFor(dest, rec.name, sector),
    intakeQuality: 'placeholder',
  };
}

function campusInfo(dest: Dest, uniKey: string, city: string, state: string): CampusInfo {
  const coord = CITY_COORDS[`${city}|${state}`];
  return {
    city,
    state,
    type: campusTypeFor(dest, uniKey, city),
    onCampusHousing: onCampusHousingFor(dest, uniKey),
    lat: coord?.lat ?? null,
    lng: coord?.lng ?? null,
    quality: 'placeholder',
  };
}

// ---------------------------------------------------------------------------------------------
// Partner credibility (Malaysian pre-degree/local partner for an overseas degree)
// ---------------------------------------------------------------------------------------------

const NAME_STOPWORDS = new Set(['university', 'of', 'the', 'malaysia', 'campus', 'college', 'and', 'for']);

function nameTokens(name: string): Set<string> {
  return new Set(
    name
      .toLowerCase()
      .replace(/[^a-z\s-]/g, ' ')
      .replace(/-/g, '')
      .split(/\s+/)
      .filter((t) => t && !NAME_STOPWORDS.has(t)),
  );
}

function isBranchOf(myName: string, abroadName: string): boolean {
  const a = nameTokens(myName);
  const b = nameTokens(abroadName);
  if (a.size === 0 || b.size === 0) return false;
  const subset = (x: Set<string>, y: Set<string>) => [...x].every((t) => y.has(t));
  return subset(a, b) || subset(b, a);
}

interface TransferEvidence {
  sameField: Set<string>;
  anyField: Set<string>;
}

function buildTransferEvidence(fieldId: string): TransferEvidence {
  const evidence: TransferEvidence = { sameField: new Set(), anyField: new Set() };
  for (const route of transferRoutes) {
    if (!route.overseasStage) continue;
    const home = resolveRecommendedUniversity(route.homeUniversity, 'Malaysia');
    const abroad = resolveRecommendedUniversity(route.overseasStage.university, route.overseasStage.country);
    if (!home || !abroad) continue;
    const key = `${home}|${abroad}`;
    evidence.anyField.add(key);
    if (RECOMMENDED_FIELD_MAP[route.fieldOfStudyId] === fieldId) evidence.sameField.add(key);
  }
  return evidence;
}

function partnerScore(
  partner: { instId: string; name: string; branch: boolean },
  abroad: { instId: string; name: string },
  evidence: TransferEvidence,
): { score: number; note: string } {
  if (partner.branch && isBranchOf(partner.name, abroad.name)) {
    return { score: 4, note: `Malaysian branch campus of ${abroad.name}` };
  }
  // A listed twinning partner (illustrative data, see graph/twinningArrangements.ts): the same partnership the course box offers.
  if (isTwinningPair(partner.instId, abroad.instId)) return { score: 3, note: 'Twinning partner' };
  const key = `${partner.instId}|${abroad.instId}`;
  if (evidence.sameField.has(key)) return { score: 3, note: 'Transfer on record for this field' };
  if (evidence.anyField.has(key)) return { score: 1, note: 'Transfer on record for another field' };
  return { score: 0, note: 'No transfer on record' };
}

// ---------------------------------------------------------------------------------------------
// Pricing, tiers, merit
// ---------------------------------------------------------------------------------------------

const round = (n: number) => Math.round(n);

function stageOf(
  kind: RouteStage['kind'],
  location: Dest,
  providerId: string,
  graphNodeId: string,
  months: number,
  costMYR: number,
  index: GraphIndex,
): RouteStage {
  return {
    kind,
    location,
    providerId,
    providerName: index.graph.nodes[providerId]?.name ?? providerId,
    graphNodeId,
    years: months / 12,
    costMYR: round(costMYR),
    // Pre-U names are not field-specific (and some are free-text notes), so only the others carry one.
    courseName: kind === 'preu' ? null : (edgeBetween(index, graphNodeId, providerId)?.offeringCourseName ?? null),
  };
}

function tierFor(
  fieldId: string,
  pathway: PathwayKind,
  intent: RouteIntent,
  country: Dest,
  split: { local: number; abroad: number } | undefined,
  degreeYears: number,
  grossMYR: number,
): { tier: BudgetTier | null; flags: string[] } {
  const found = bandRowFor({
    pathway,
    degreeType: degreeTypeFor(fieldId, degreeYears),
    intent,
    country,
    split: split ? `${split.local}+${split.abroad}` : null,
  });
  if (!found) return { tier: null, flags: ['Budget tier unknown (no fee band)'] };
  return {
    tier: classifyTier(grossMYR, found.row),
    flags: [],
  };
}

/** First-stage merit waiver (MY private universities, secondary-qualification students only —
 * Pre-U/degree-stage progression waivers need results the student doesn't have yet). */
function firstStageWaiverPct(input: BuildInput, firstStage: RouteStage, uni: University | undefined): number | null {
  if (!uni || firstStage.location !== 'MY' || (firstStage.kind !== 'foundation' && firstStage.kind !== 'diploma')) return null;
  const ladderName = SECONDARY_LADDER_NAME[input.rootNodeId];
  if (!ladderName) return null;
  const raw = secondaryResultRawFor(
    input.rootNodeId,
    input.resultsByLevel[input.rootNodeId] ?? [],
    input.aggregateResultsByLevel[input.rootNodeId],
  );
  if (!raw) return null;
  const tier = meritTier(ladderName, raw, meritScholarships, 'foundation');
  const result = waiverFor(uni, tier, input.fieldId, meritScholarships, firstStage.kind === 'foundation' ? false : true);
  if (result.excluded) return null;
  const range = parseWaiverPercent(result.waiver);
  return range ? range.min : null;
}

// ---------------------------------------------------------------------------------------------
// Entry gate (memoised — eligibility is per field × qualification gate, not per university)
// ---------------------------------------------------------------------------------------------

function makeGateEvaluator(input: BuildInput) {
  const memo = new Map<string, EntryEvaluation>();
  const rootKind = rootKindOf(input.rootNodeId);
  return (location: Dest, nodeId: string): EntryEvaluation => {
    const key = `${location}:${nodeId}`;
    const hit = memo.get(key);
    if (hit) return hit;
    const rules = location === 'MY' ? allEligibilityRules : location === 'UK' ? allUkEligibilityRules : allAuEligibilityRules;
    const evaluation = evaluateEntryGate(
      nodeId,
      {
        resultsByLevel: input.resultsByLevel,
        parentLevelResults: input.resultsByLevel[input.rootNodeId] ?? [],
        parentNodeId: input.rootNodeId,
        parentAggregateResult: input.aggregateResultsByLevel[input.rootNodeId],
        nearestSecondaryAncestorId: rootKind === 'secondary' ? input.rootNodeId : null,
      },
      rules,
      { qualificationId: input.rootNodeId },
    );
    memo.set(key, evaluation);
    return evaluation;
  };
}

// ---------------------------------------------------------------------------------------------
// Enumeration
// ---------------------------------------------------------------------------------------------

interface PreOption {
  kind: 'foundation' | 'preu' | 'diploma';
  nodeId: string;
  instId: string;
  costMYR: number;
  months: number;
  /** Fee is simulated (no figure on file for this university). */
  simulated?: boolean;
}

/** Every MY pre-degree stage a provider offers for this field (one per kind; the cheapest
 * Pre-U qualification stands in for the Pre-U kind; MUFY is not listed a second time as a Foundation). A Diploma is listed only when asked for
 * (`withDiploma`), and only where a fee is on file. */
function preOptionsAt(index: GraphIndex, fieldId: string, instId: string, withDiploma: boolean, trackNodeId?: string, preuNodeId?: string): PreOption[] {
  const out: PreOption[] = [];
  const foundationNode = trackNodeId ?? `foundation-${fieldId}`;
  // Monash Malaysia's only pre-degree year is MUFY: the fee data also files it as the field
  // foundation (same fee and length), which would list one programme twice, once as "Foundation".
  const mufy = offeringFor(index, 'mufy', instId);
  const rawFoundation = offeringFor(index, foundationNode, instId);
  const foundation = rawFoundation && mufy && rawFoundation.costMYR === mufy.costMYR && rawFoundation.months === mufy.months ? null : rawFoundation;
  if (foundation) out.push({ kind: 'foundation', nodeId: foundationNode, instId, costMYR: foundation.costMYR, months: foundation.months });
  let cheapest: PreOption | null = null;
  for (const route of preuNodeId ? [preuNodeId] : GENERIC_PREU_ROUTE_IDS) {
    const o = offeringFor(index, route, instId);
    if (o && (!cheapest || o.costMYR < cheapest.costMYR)) {
      cheapest = { kind: 'preu', nodeId: route, instId, costMYR: o.costMYR, months: o.months };
    }
  }
  if (cheapest) out.push(cheapest);
  const diplomaNode = `diploma-${fieldId}`;
  const diploma = withDiploma ? offeringFor(index, diplomaNode, instId) : null;
  if (diploma) out.push({ kind: 'diploma', nodeId: diplomaNode, instId, costMYR: diploma.costMYR, months: diploma.months });
  return out;
}

const PATHWAY_OF: Record<PreOption['kind'], PathwayKind> = {
  foundation: 'Foundation + Degree',
  preu: 'International Pre-U + Degree',
  diploma: 'Diploma + Degree',
};

interface Draft {
  candidate: RecommendCandidate;
  partnerQs: number | null;
}

export function buildCandidateIndex(input: BuildInput): CandidateIndex {
  const { index, fieldId, rootNodeId } = input;
  const rootKind = rootKindOf(rootNodeId);
  const uniMap: Record<string, UniInfo> = {};
  if (!rootKind) return { fieldId, rootNodeId, candidates: [], uni: uniMap };

  const gate = makeGateEvaluator(input);
  const evidence = buildTransferEvidence(fieldId);
  const myDegreeNode = `degree-${fieldId}`;
  const drafts: Draft[] = [];

  const ensureUni = (instId: string, dest: Dest): UniInfo | null => {
    if (uniMap[instId]) return uniMap[instId];
    const info = buildUniInfo(index, instId, dest);
    if (info) uniMap[instId] = info;
    return info;
  };
  const myRecord = (instId: string): University | undefined => universities.find((u) => `inst-${u.id}` === instId);

  // Degree-stage cost/years at a provider, after any advanced standing granted by `adv` months.
  const degreeStage = (location: Dest, instId: string, nodeId: string, o: Offering, advMonths: number): RouteStage => {
    const eff = computeEffectiveOffering(o.months, o.costMYR, advMonths);
    return stageOf('degree', location, instId, nodeId, eff.durationMonths, eff.costMYR, index);
  };

  /** After a Diploma, its credit shortens the local degree and only what is left can be split: the years left, and the splits that keep at least a year in each place. */
  const afterDiploma = (pre: PreOption | null, source: Offering, targetMonths: number): { source: Offering; splits: [number, number][] } | null => {
    if (pre?.kind !== 'diploma') return null;
    const adv = edgeBetween(index, pre.nodeId, myDegreeNode)?.advancedStandingMonths ?? 0;
    const eff = computeEffectiveOffering(source.months, source.costMYR, adv);
    const left = eff.durationMonths / 12;
    const splits = ([1, 2] as const).filter((a) => a <= targetMonths / 12 && left - a >= 1).map((a): [number, number] => [left - a, a]);
    return { source: { ...source, months: eff.durationMonths, costMYR: eff.costMYR }, splits };
  };

  const finish = (c: Omit<RecommendCandidate, 'grossMYR' | 'netMYR' | 'waiverPct' | 'totalYears' | 'chain' | 'tier' | 'dataFlags' | 'entry' | 'id'> & { idParts: string[]; degreeYears: number; flags?: string[]; gateOverride?: { location: Dest; nodeId: string } }, partnerQs: number | null) => {
    const grossMYR = c.stages.reduce((s, st) => s + st.costMYR, 0);
    const totalYears = c.stages.reduce((s, st) => s + st.years, 0);
    const first = c.stages[0];
    const split = c.split ? { local: c.split.localYears, abroad: c.split.abroadYears } : undefined;
    const country: Dest = c.dest;
    const { tier, flags } = tierFor(fieldId, c.pathway, c.intent, country, split, c.degreeYears, grossMYR);

    // Net = gross − first-stage merit waiver (MY) − each overseas stage's flat tuition scholarship %. Each is also noted on its own stage.
    let netMYR = grossMYR;
    let anyWaiver = false;
    const stages = c.stages.map((st): RouteStage => ({ ...st }));
    const take = (st: RouteStage, label: string, pct: number) => {
      const amountMYR = (st.costMYR * pct) / 100;
      netMYR -= amountMYR;
      anyWaiver = true;
      st.scholarship = { label: `${label} ${pct}%`, amountMYR: round(amountMYR) };
    };
    const meritPct = firstStageWaiverPct(input, first, myRecord(first.providerId));
    if (meritPct) take(stages[0], 'Merit scholarship', meritPct);
    for (const st of stages) {
      if (st.location === 'MY') continue;
      const edge = edgeBetween(index, st.graphNodeId, st.providerId);
      if (edge?.offeringScholarshipPct) take(st, 'Tuition scholarship', edge.offeringScholarshipPct);
    }
    const chain: RouteChainStep[] = c.stages.map((st) => ({
      graphNodeId: st.graphNodeId,
      institution: { kind: 'real' as const, instId: st.providerId },
    }));
    if (c.split) {
      // The overseas leg is not its own card: it hangs off the local degree as a transfer node.
      const overseas = chain.pop()!;
      const target = overseas.institution.kind === 'real' ? overseas.institution.instId : '';
      chain[chain.length - 1].transfer = { targetInstitutionId: target, targetCountry: c.dest as 'UK' | 'AU', yearsAbroad: c.split!.abroadYears };
    }
    const dataFlags = [...(c.flags ?? []), ...flags];
    drafts.push({
      partnerQs,
      candidate: {
        // The field leads the id so routes from different fields never share one (the "All fields" lists mix them).
        id: [c.fieldId, ...c.idParts].join('|'),
        fieldId: c.fieldId,
        dest: c.dest,
        groupKey: c.groupKey,
        finalUniId: c.finalUniId,
        finalUniName: c.finalUniName,
        pathway: c.pathway,
        label: c.label,
        topUp: c.topUp,
        intent: c.intent,
        split: c.split,
        stages,
        grossMYR,
        netMYR: anyWaiver ? round(netMYR) : null,
        waiverPct: anyWaiver && grossMYR > 0 ? Math.round(((grossMYR - netMYR) / grossMYR) * 100) : null,
        tier,
        entry: c.gateOverride ? gate(c.gateOverride.location, c.gateOverride.nodeId) : gate(first.location, first.graphNodeId),
        totalYears,
        chain,
        dataFlags,
        partnerScore: c.partnerScore,
        partnerNote: c.partnerNote,
      },
    });
  };

  const stageEdgeOk = (from: string, toDegreeNode: string) => Boolean(edgeBetween(index, from, toDegreeNode));
  const startInstId = rootKind !== 'secondary' ? (input.rootInstId ?? null) : null;
  const rootAdv = rootKind === 'diploma' ? DIPLOMA_ADVANCED_STANDING_MONTHS : 0;

  // ---- Malaysia: every route ends at the same university it starts at --------------------------
  const myDegrees = instOfferings(index, myDegreeNode, 'MY');
  for (const { instId, offering: deg } of myDegrees) {
    const info = ensureUni(instId, 'MY');
    if (!info) continue;
    const degreeYears = deg.months / 12;
    const base = { fieldId, dest: 'MY' as const, groupKey: `MY:${instId}`, finalUniId: instId, finalUniName: info.name, intent: 'local' as RouteIntent, degreeYears };
    if (rootKind === 'secondary') {
      // Find and Pick and Choose also list a Diploma followed by the degree at the same university (its credit shortens the degree).
      for (const pre of preOptionsAt(index, fieldId, instId, input.forTemplate === true || input.includeUpgrades === true, input.trackNodeId, input.preuNodeId)) {
        if (!stageEdgeOk(pre.nodeId, myDegreeNode)) continue;
        const adv = edgeBetween(index, pre.nodeId, myDegreeNode)?.advancedStandingMonths ?? 0;
        finish(
          {
            ...base,
            pathway: PATHWAY_OF[pre.kind],
            stages: [stageOf(pre.kind, 'MY', instId, pre.nodeId, pre.months, pre.costMYR, index), degreeStage('MY', instId, myDegreeNode, deg, adv)],
            idParts: ['MY', instId, pre.kind, pre.nodeId],
          },
          null,
        );
      }
    } else if (stageEdgeOk(rootNodeId, myDegreeNode)) {
      const adv = edgeBetween(index, rootNodeId, myDegreeNode)?.advancedStandingMonths ?? rootAdv;
      finish(
        { ...base, pathway: 'Degree only', stages: [degreeStage('MY', instId, myDegreeNode, deg, adv)], idParts: ['MY', instId, 'degree-only'] },
        null,
      );
    }
  }

  // The Template builder also pairs a Malaysian Foundation / Pre-U / Diploma with a degree at a different Malaysian university.
  if (input.forTemplate && rootKind === 'secondary') {
    const preProviders = new Set([`foundation-${fieldId}`, `diploma-${fieldId}`, ...GENERIC_PREU_ROUTE_IDS, ...(input.trackNodeId ? [input.trackNodeId] : [])].flatMap((n) => instOfferings(index, n, 'MY').map((o) => o.instId)));
    for (const pId of preProviders) {
      if (!ensureUni(pId, 'MY')) continue;
      for (const pre of preOptionsAt(index, fieldId, pId, true, input.trackNodeId, input.preuNodeId)) {
        if (!stageEdgeOk(pre.nodeId, myDegreeNode)) continue;
        const adv = edgeBetween(index, pre.nodeId, myDegreeNode)?.advancedStandingMonths ?? 0;
        for (const { instId, offering: deg } of myDegrees) {
          const info = instId === pId ? null : ensureUni(instId, 'MY');
          if (!info) continue;
          finish(
            {
              fieldId,
              dest: 'MY',
              groupKey: `MY:${instId}`,
              finalUniId: instId,
              finalUniName: info.name,
              intent: 'local',
              degreeYears: deg.months / 12,
              pathway: PATHWAY_OF[pre.kind],
              stages: [stageOf(pre.kind, 'MY', pId, pre.nodeId, pre.months, pre.costMYR, index), degreeStage('MY', instId, myDegreeNode, deg, adv)],
              idParts: ['MY', instId, 'after', pre.kind, pre.nodeId, pId],
            },
            null,
          );
        }
      }
    }
  }

  // ---- UK / Australia ---------------------------------------------------------------------
  // Any Malaysian provider that offers a pre-degree stage for this field can be the local leg of an
  // overseas route (e.g. a Pre-U college with no degree of its own); only transfers need a local degree.
  const preNodes = [input.trackNodeId ?? `foundation-${fieldId}`, `diploma-${fieldId}`, ...GENERIC_PREU_ROUTE_IDS];
  const partnerPoolAll = [...new Set([...myDegrees.map((d) => d.instId), ...(rootKind === 'secondary' ? preNodes.flatMap((n) => instOfferings(index, n, 'MY').map((o) => o.instId)) : [])])];
  // A student already at a university leaves from that one: its own degree, then the transfer.
  const partnerPool = startInstId ? partnerPoolAll.filter((id) => id === startInstId) : partnerPoolAll;
  // The Template builder also lets a branch campus's degree be reached from a Foundation / Pre-U / Diploma at another college, and still move on to its home university.
  const crossProviders = input.forTemplate && rootKind === 'secondary' ? [...new Set(preNodes.flatMap((n) => instOfferings(index, n, 'MY').map((o) => o.instId)))] : [];
  for (const dest of ['UK', 'AU'] as const) {
    const { pfx } = DEST_CFG[dest];
    const abroadDegreeNode = `${pfx}degree-${fieldId}`;
    for (const { instId: vId, offering: abroadDeg } of instOfferings(index, abroadDegreeNode, dest)) {
      const vInfo = ensureUni(vId, dest);
      if (!vInfo) continue;
      const abroadYears = abroadDeg.months / 12;
      const base = { fieldId, dest, groupKey: `${dest}:${vId}`, finalUniId: vId, finalUniName: vInfo.name, degreeYears: abroadYears };
      if (rootKind === 'secondary') {
        const abroadFoundationNode = `${pfx}foundation-${fieldId}`;
        const abroadFoundation = offeringFor(index, abroadFoundationNode, vId);
        if (!input.trackNodeId && abroadFoundation && stageEdgeOk(abroadFoundationNode, abroadDegreeNode)) {
          finish(
            {
              ...base,
              pathway: 'Foundation + Degree',
              intent: 'overseas',
              stages: [
                stageOf('foundation', dest, vId, abroadFoundationNode, abroadFoundation.months, abroadFoundation.costMYR, index),
                degreeStage(dest, vId, abroadDegreeNode, abroadDeg, 0),
              ],
              idParts: [dest, vId, 'foundation', 'overseas'],
            },
            null,
          );
        }
      }
      // A student on a Diploma can take just the final year in the UK where the university tops it up.
      const directTopUp = `${pfx}degree-topup-${fieldId}`;
      if (rootKind === 'diploma' && stageEdgeOk(rootNodeId, directTopUp) && edgeBetween(index, directTopUp, vId)) {
        finish(
          {
            ...base,
            pathway: 'Degree only',
            label: 'UK Top-Up (final year)',
            topUp: true,
            intent: 'overseas',
            stages: [degreeStage(dest, vId, directTopUp, abroadDeg, edgeBetween(index, rootNodeId, directTopUp)?.advancedStandingMonths ?? 0)],
            idParts: [dest, vId, 'topup', 'direct'],
          },
          null,
        );
      }
      if (rootKind !== 'secondary' && stageEdgeOk(rootNodeId, abroadDegreeNode)) {
        const adv = edgeBetween(index, rootNodeId, abroadDegreeNode)?.advancedStandingMonths ?? rootAdv;
        finish(
          {
            ...base,
            pathway: 'Degree only',
            intent: 'overseas',
            stages: [degreeStage(dest, vId, abroadDegreeNode, abroadDeg, adv)],
            idParts: [dest, vId, 'degree-only', 'overseas'],
          },
          null,
        );
      }

      // Local pre-degree (or none) + degree overseas, and local pre-degree + local degree + transfer.
      for (const pId of partnerPool) {
        const pInfo = ensureUni(pId, 'MY');
        const pRec = myRecord(pId);
        if (!pInfo || !pRec) continue;
        const { score, note } = partnerScore(
          { instId: pId, name: pInfo.name, branch: /^branch/i.test(pRec.sector) },
          { instId: vId, name: vInfo.name },
          evidence,
        );
        const partnerQs = pInfo.qsWorld;
        const localDeg = myDegrees.find((d) => d.instId === pId)?.offering;

        const pres: (PreOption | null)[] = rootKind === 'secondary' ? preOptionsAt(index, fieldId, pId, dest === 'UK' || input.forTemplate === true, input.trackNodeId, input.preuNodeId) : [null];
        // A private university with no Diploma fee on file still gets a simulated local Diploma
        // leg for the UK top-up route.
        const diplomaNode = `diploma-${fieldId}`;
        if (dest === 'UK' && rootKind === 'secondary' && pRec.scholarship_profile !== 'PUBLIC' && !pres.some((p) => p?.kind === 'diploma') && index.graph.nodes[diplomaNode]) {
          const sim = mockLocalDiplomaFee(pInfo.name, pInfo.qsWorld);
          pres.push({ kind: 'diploma', nodeId: diplomaNode, instId: pId, costMYR: sim.costMYR, months: sim.months, simulated: true });
        }
        const crossPres: PreOption[] = localDeg && TWINNING_PARTNERS[pId]?.home ? crossProviders.filter((q) => q !== pId).flatMap((q) => preOptionsAt(index, fieldId, q, true, input.trackNodeId, input.preuNodeId)).filter((o) => !o.simulated) : [];
        for (const pre of [...pres, ...crossPres]) {
          // (1) local pre-degree + degree overseas
          if (pre && pre.instId === pId) {
            // A Diploma into a university that tops it up goes through the top-up entry (the final year only).
            const topUpNode = `${pfx}degree-topup-${fieldId}`;
            // Only from a college that really offers the Diploma, not one filled in with a simulated fee.
            const topUp = pre.kind === 'diploma' && !pre.simulated && Boolean(edgeBetween(index, topUpNode, vId));
            const target = topUp ? topUpNode : abroadDegreeNode;
            // A Diploma leads to an overseas degree only through a UK top-up (the Template builder aside).
            if (stageEdgeOk(pre.nodeId, target) && (pre.kind !== 'diploma' || topUp || input.forTemplate)) {
              const adv = edgeBetween(index, pre.nodeId, target)?.advancedStandingMonths ?? 0;
              finish(
                {
                  ...base,
                  pathway: PATHWAY_OF[pre.kind],
                  ...(topUp ? { topUp: true, label: 'Diploma + UK Top-Up' } : {}),
                  intent: 'local-pre+abroad',
                  stages: [stageOf(pre.kind, 'MY', pId, pre.nodeId, pre.months, pre.costMYR, index), degreeStage(dest, vId, target, abroadDeg, adv)],
                  partnerScore: score,
                  partnerNote: note,
                  flags: pre.simulated ? ['Diploma fee estimated'] : undefined,
                  idParts: [dest, vId, 'local-pre', pre.kind, pId],
                },
                partnerQs,
              );
            }
          }
          // (2) transfer: [local pre-degree] + local degree years + overseas degree years
          if (!localDeg || score < 1 || (pre?.kind === 'diploma' && (!input.forTemplate || pre.simulated))) continue;
          if (pre && !stageEdgeOk(pre.nodeId, myDegreeNode)) continue;
          if (!pre && rootKind !== 'secondary' && !stageEdgeOk(rootNodeId, myDegreeNode)) continue;
          const dt = degreeTypeFor(fieldId, localDeg.months / 12);
          // A listed twinning pair uses its own splits (1+3, 3+1, 2+3, 3+2 included), exactly as the course box offers them.
          const credited = afterDiploma(pre, localDeg, abroadDeg.months);
          const splits = credited ? credited.splits : isTwinningPair(pId, vId) ? splitsForPair(pId, vId, fieldId, localDeg.months, abroadDeg.months) : TRANSFER_SPLITS[dt];
          for (const [localYears, abroadSplitYears] of splits) {
            if (abroadSplitYears > abroadYears) continue;
            const phase = synthesizePhaseSplit({
              sourceOfferingCostMYR: (credited?.source ?? localDeg).costMYR,
              sourceOfferingDurationMonths: (credited?.source ?? localDeg).months,
              yearsAbroad: abroadSplitYears,
              targetOfferingCostMYR: abroadDeg.costMYR,
              targetOfferingDurationMonths: abroadDeg.months,
              costStrategy: 'always-real-rate',
            });
            const stages: RouteStage[] = [];
            if (pre) stages.push(stageOf(pre.kind, 'MY', pre.instId, pre.nodeId, pre.months, pre.costMYR, index));
            stages.push(stageOf('degree', 'MY', pId, myDegreeNode, phase.myPhaseDurationMonths, phase.myPhaseCostMYR, index));
            stages.push(stageOf('degree', dest, vId, abroadDegreeNode, phase.remainingUkMonths, phase.ukPhaseCostMYR, index));
            finish(
              {
                ...base,
                pathway: pre ? PATHWAY_OF[pre.kind] : 'Degree only',
                intent: 'transfer',
                split: { localYears: phase.myPhaseDurationMonths / 12, abroadYears: phase.remainingUkMonths / 12 },
                stages,
                partnerScore: score,
                partnerNote: note,
                degreeYears: localDeg.months / 12,
                idParts: [dest, vId, 'transfer', pre?.kind ?? 'degree-only', ...(pre && pre.instId !== pId ? [pre.instId] : []), pId, `${localYears}+${abroadSplitYears}`],
              },
              partnerQs,
            );
          }
        }
      }
    }
  }

  // Moving up a tier part-way: between Malaysian universities, and between universities abroad for a degree taken wholly abroad.
  if (input.includeUpgrades && !NO_UPGRADE_FIELDS.has(fieldId)) {
    const myOffering = (id: string) => myDegrees.find((d) => d.instId === id)?.offering;
    const split = (source: Offering, target: Offering, abroadYears: number) =>
      synthesizePhaseSplit({
        sourceOfferingCostMYR: source.costMYR,
        sourceOfferingDurationMonths: source.months,
        yearsAbroad: abroadYears,
        targetOfferingCostMYR: target.costMYR,
        targetOfferingDurationMonths: target.months,
        costStrategy: 'always-real-rate',
      });

    for (const [sId, targets] of Object.entries(MY_UPGRADES)) {
      if (startInstId && sId !== startInstId) continue;
      const source = myOffering(sId);
      const sInfo = source ? ensureUni(sId, 'MY') : null;
      if (!source || !sInfo) continue;
      const pres: (PreOption | null)[] = rootKind === 'secondary' ? preOptionsAt(index, fieldId, sId, input.forTemplate === true, input.trackNodeId, input.preuNodeId) : [null];
      for (const tId of targets) {
        const target = myOffering(tId);
        const tInfo = target ? ensureUni(tId, 'MY') : null;
        if (!target || !tInfo) continue;
        for (const pre of pres) {
          if (pre ? !stageEdgeOk(pre.nodeId, myDegreeNode) : !stageEdgeOk(rootNodeId, myDegreeNode)) continue;
          const credited = afterDiploma(pre, source, target.months);
          for (const [localYears, laterYears] of credited ? credited.splits : splitsForPair(sId, tId, fieldId, source.months, target.months)) {
            const phase = split(credited?.source ?? source, target, laterYears);
            const stages: RouteStage[] = [];
            if (pre) stages.push(stageOf(pre.kind, 'MY', sId, pre.nodeId, pre.months, pre.costMYR, index));
            stages.push(stageOf('degree', 'MY', sId, myDegreeNode, phase.myPhaseDurationMonths, phase.myPhaseCostMYR, index));
            stages.push(stageOf('degree', 'MY', tId, myDegreeNode, phase.remainingUkMonths, phase.ukPhaseCostMYR, index));
            finish(
              {
                fieldId,
                dest: 'MY',
                groupKey: `MY:${tId}`,
                finalUniId: tId,
                finalUniName: tInfo.name,
                degreeYears: source.months / 12,
                pathway: pre ? PATHWAY_OF[pre.kind] : 'Degree only',
                intent: 'transfer',
                split: { localYears: phase.myPhaseDurationMonths / 12, abroadYears: phase.remainingUkMonths / 12 },
                stages,
                partnerScore: 3,
                partnerNote: 'Credit transfer within Malaysia',
                idParts: ['MY', tId, 'upgrade', pre?.kind ?? 'degree-only', sId, `${localYears}+${laterYears}`],
              },
              sInfo.qsWorld,
            );
          }
        }
      }
    }

    for (const dest of ['UK', 'AU'] as const) {
      const { pfx } = DEST_CFG[dest];
      const abroadDegreeNode = `${pfx}degree-${fieldId}`;
      const offerings = new Map(instOfferings(index, abroadDegreeNode, dest).map((o) => [o.instId, o.offering]));
      const foundationNode = `${pfx}foundation-${fieldId}`;
      for (const [sId, targets] of Object.entries(ABROAD_UPGRADES)) {
        const source = offerings.get(sId);
        const sInfo = source ? ensureUni(sId, dest) : null;
        if (!source || !sInfo) continue;
        if (input.trackNodeId) continue;
        const foundation = rootKind === 'secondary' ? offeringFor(index, foundationNode, sId) : null;
        if (rootKind === 'secondary' ? !foundation || !stageEdgeOk(foundationNode, abroadDegreeNode) : !stageEdgeOk(rootNodeId, abroadDegreeNode)) continue;
        for (const tId of targets) {
          const target = offerings.get(tId);
          const tInfo = target ? ensureUni(tId, dest) : null;
          if (!target || !tInfo) continue;
          for (const [firstYears, laterYears] of splitsForPair(sId, tId, fieldId, source.months, target.months)) {
            const phase = split(source, target, laterYears);
            const stages: RouteStage[] = [];
            if (foundation) stages.push(stageOf('foundation', dest, sId, foundationNode, foundation.months, foundation.costMYR, index));
            stages.push(stageOf('degree', dest, sId, abroadDegreeNode, phase.myPhaseDurationMonths, phase.myPhaseCostMYR, index));
            stages.push(stageOf('degree', dest, tId, abroadDegreeNode, phase.remainingUkMonths, phase.ukPhaseCostMYR, index));
            finish(
              {
                fieldId,
                dest,
                groupKey: `${dest}:${tId}`,
                finalUniId: tId,
                finalUniName: tInfo.name,
                degreeYears: source.months / 12,
                pathway: foundation ? 'Foundation + Degree' : 'Degree only',
                intent: 'overseas',
                split: { localYears: phase.myPhaseDurationMonths / 12, abroadYears: phase.remainingUkMonths / 12 },
                stages,
                idParts: [dest, tId, 'abroad-upgrade', sId, `${firstYears}+${laterYears}`],
              },
              null,
            );
          }
        }
      }
    }
  }

  const candidates = capPartners(drafts, input.focusInstId, input.forTemplate === true);
  // Drop universities that ended up with no candidate at all.
  const used = new Set<string>();
  for (const c of candidates) for (const st of c.stages) used.add(st.providerId);
  for (const id of Object.keys(uniMap)) if (!used.has(id)) delete uniMap[id];
  return { fieldId, rootNodeId, candidates, uni: uniMap };
}

/** The university a route moves on FROM part-way (a transfer's first degree, or a top-up's Diploma college), or null when it never moves. */
export function onwardSourceOf(c: RecommendCandidate): string | null {
  const source = c.split ? c.stages[c.stages.length - 2] : c.topUp ? c.stages[0] : null;
  return source && source.providerId !== c.finalUniId ? source.providerId : null;
}

/** Keeps at most 3 Malaysian partners per (final university, pathway, intent, split, tier): best
 * credibility first, then the higher-ranked (lower QS number) partner, then the cheaper route.
 * Routes with no partner (partnerScore undefined) are never capped. */
function capPartners(drafts: Draft[], focusInstId?: string, keepAll = false): RecommendCandidate[] {
  const buckets = new Map<string, Draft[]>();
  const kept: Draft[] = [];
  for (const d of drafts) {
    const c = d.candidate;
    if (keepAll || c.partnerScore === undefined || (focusInstId && onwardSourceOf(c) === focusInstId)) {
      kept.push(d);
      continue;
    }
    const key = [c.groupKey, c.pathway, c.intent, c.split ? `${c.split.localYears}+${c.split.abroadYears}` : '', c.tier ?? 'none'].join('|');
    const list = buckets.get(key);
    if (list) list.push(d);
    else buckets.set(key, [d]);
  }
  for (const list of buckets.values()) {
    list.sort((a, b) => {
      const sa = a.candidate.partnerScore ?? 0;
      const sb = b.candidate.partnerScore ?? 0;
      if (sa !== sb) return sb - sa;
      const qa = a.partnerQs ?? Infinity;
      const qb = b.partnerQs ?? Infinity;
      if (qa !== qb) return qa - qb;
      if (a.candidate.grossMYR !== b.candidate.grossMYR) return a.candidate.grossMYR - b.candidate.grossMYR;
      return a.candidate.id < b.candidate.id ? -1 : 1;
    });
    kept.push(...list.slice(0, MAX_PARTNERS_PER_TIER));
  }
  return kept.map((d) => d.candidate).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** The Malaysian colleges and universities that teach a general Foundation track (Arts or Science), with its length and fee. */
export function trackStartOptions(index: GraphIndex, trackNodeId: string): { id: string; name: string; qs: number | null; years: number; costMYR: number }[] {
  return instOfferings(index, trackNodeId, 'MY').flatMap(({ instId, offering }) => {
    const info = buildUniInfo(index, instId, 'MY');
    return info ? [{ id: instId, name: info.name, qs: info.qsWorld, years: offering.months / 12, costMYR: offering.costMYR }] : [];
  });
}

/** The fields a general Foundation track leads into (the Arts track is closed to science, engineering and health degrees). */
export function trackFieldIds(index: GraphIndex, trackNodeId: string): Set<string> {
  return new Set((index.outgoing[trackNodeId] ?? []).filter((e) => e.to.startsWith('degree-')).map((e) => e.to.slice('degree-'.length)));
}

/** The Pre-University programmes (A-Level, IB, …) taught by at least one Malaysian college, by graph node id. */
export function preuProgrammes(index: GraphIndex): { id: string; name: string }[] {
  return GENERIC_PREU_ROUTE_IDS.filter((id) => instOfferings(index, id, 'MY').length > 0).map((id) => ({ id, name: index.graph.nodes[id]?.name ?? id }));
}
