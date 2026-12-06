/**
 * Lexicographic ranking for the "Recommend Pathways" tool — pure functions, no graph/React
 * dependency. Hard filters (FOS, eligibility, destination, budget tier) define the candidate
 * universe; every other preference is SOFT: it yields a conditions-met checklist and, through the
 * student's ranked top-3 priorities, the Best / Good / Relevant Fit bucket. Nothing here removes a
 * university because of a soft preference.
 */
import type {
  ConditionKey,
  ConditionResult,
  CondStatus,
  DataQuality,
  Dest,
  EntryLabel,
  FitBucket,
  LiveCount,
  PrefValues,
  QsPref,
  RankedEntry,
  RankedReport,
  RankedRoute,
  RankEnv,
  RecommendCandidate,
  RecommendProfile,
  UniInfo,
} from './recommendTypes';
import { CONDITION_KEYS, DESTS } from './recommendTypes';

/** Assumptions for estimating drive time from straight-line distance — prototype values. */
export const DISTANCE_CONFIG = { avgSpeedKmh: 55, roadFactor: 1.3, withinMinutes: 30 };

const ENTRY_RANK: Record<EntryLabel, number> = { comfortable: 2, just: 1, fail: 0 };

// --------------------------------------------------------------------------------------------
// Small pure helpers
// --------------------------------------------------------------------------------------------

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(a)));
}

function driveMinutes(km: number): number {
  return ((km * DISTANCE_CONFIG.roadFactor) / DISTANCE_CONFIG.avgSpeedKmh) * 60;
}

function quarterMonths(quarter: 1 | 2 | 3 | 4): number[] {
  const first = (quarter - 1) * 3 + 1;
  return [first, first + 1, first + 2];
}

const QUARTER_NAME = ['Jan–Mar', 'Apr–Jun', 'Jul–Sep', 'Oct–Dec'];

/** Whether a preference is actually set (i.e. not "No preference") — drives the priority picker
 * and the bucket denominator. */
export function isPrefActive(key: ConditionKey, prefs: PrefValues): boolean {
  switch (key) {
    case 'startPlace':
      return prefs.start !== 'any';
    case 'campusState':
      return prefs.myStates.length > 0 || prefs.abroadCountries.length > 0;
    case 'campusType':
      return prefs.campusType !== 'any';
    case 'campusDistance':
      return prefs.campusDistance !== 'any';
    case 'worldQs':
      return prefs.worldQs !== 'any';
    case 'subjectQs':
      return prefs.subjectQs !== 'any';
    case 'intake':
      return prefs.intake !== null;
  }
}

export function activePrefKeys(prefs: PrefValues): ConditionKey[] {
  return CONDITION_KEYS.filter((k) => isPrefActive(k, prefs));
}

function result(key: ConditionKey, status: CondStatus, detail: string, closeness = status === 'met' ? 1 : 0, dataQuality: DataQuality = 'sourced'): ConditionResult {
  return { key, status, closeness, detail, dataQuality };
}

/** Combines per-stage judgements: any unmet → unmet; else any unknown → unknown; else met. */
function combine(judgements: CondStatus[]): CondStatus {
  if (judgements.length === 0) return 'na';
  if (judgements.includes('unmet')) return 'unmet';
  if (judgements.includes('unknown')) return 'unknown';
  return 'met';
}

// --------------------------------------------------------------------------------------------
// Hard filters
// --------------------------------------------------------------------------------------------

/** FOS + destination + budget tier + eligibility. A destination with no tier chosen yet (the
 * dashboard is still being filled) applies no tier filter, so the live count never collapses to 0
 * just because a later question is unanswered. */
export function inScope(c: RecommendCandidate, p: RecommendProfile): boolean {
  if (c.fieldId !== p.fieldId) return false;
  if (!p.dests.includes(c.dest)) return false;
  if (c.entry.label === 'fail') return false;
  const wanted = p.tierByDest[c.dest];
  return wanted === undefined || c.tier === wanted;
}

// --------------------------------------------------------------------------------------------
// Conditions (soft preferences)
// --------------------------------------------------------------------------------------------

function uniOf(env: RankEnv, id: string): UniInfo | undefined {
  return env.uni[id];
}

/** QS ranks are judged on the university the student graduates from (the final destination);
 * an earlier local pre-degree or transfer-out provider never counts. */
function judgedRank(c: RecommendCandidate, env: RankEnv, pick: (u: UniInfo) => number | null | undefined): number | null {
  const final = uniOf(env, c.finalUniId);
  return final ? (pick(final) ?? null) : null;
}

function rankCloseness(rank: number): number {
  return 1 - Math.min(rank, 1000) / 1000;
}

function qsCondition(
  key: 'worldQs' | 'subjectQs',
  pref: QsPref,
  rank: number | null,
  quality: DataQuality,
  label: string,
): ConditionResult {
  if (pref === 'any') return result(key, 'na', 'No preference', 0, quality);
  if (rank === null) {
    // Subject QS is simulated at ~6% coverage, so a missing entry is "no data", not "unranked".
    return key === 'subjectQs'
      ? result(key, 'unknown', `No ${label} data on file`, 0, quality)
      : result(key, 'unmet', `Not ranked in ${label}`, 0, quality);
  }
  const met = pref === 'ranked' ? true : rank <= Number(pref.slice(3));
  return result(key, met ? 'met' : 'unmet', `${label} #${rank}`, rankCloseness(rank), quality);
}

function evalStartPlace(c: RecommendCandidate, p: RecommendProfile): ConditionResult {
  const pref = p.prefs.start;
  if (pref === 'any') return result('startPlace', 'na', 'No preference');
  const startsInMalaysia = c.stages[0]?.location === 'MY';
  const met = pref === 'malaysia' ? startsInMalaysia : !startsInMalaysia;
  return result('startPlace', met ? 'met' : 'unmet', startsInMalaysia ? 'Starts in Malaysia' : 'Starts overseas');
}

function evalCampusState(c: RecommendCandidate, p: RecommendProfile, env: RankEnv): ConditionResult {
  const { myStates, abroadCountries } = p.prefs;
  if (myStates.length === 0 && abroadCountries.length === 0) return result('campusState', 'na', 'No preference');
  const judgements: CondStatus[] = [];
  const notes: string[] = [];
  for (const stage of c.stages) {
    if (stage.location === 'MY' && myStates.length > 0) {
      const campuses = uniOf(env, stage.providerId)?.campuses ?? [];
      if (campuses.length === 0) {
        judgements.push('unknown');
        notes.push(`${stage.providerName}: campus location not on file`);
      } else {
        const hit = campuses.find((cp) => myStates.includes(cp.state));
        judgements.push(hit ? 'met' : 'unmet');
        notes.push(hit ? `${stage.providerName} (${hit.state})` : `${stage.providerName} (${campuses[0].state})`);
      }
    } else if (stage.location !== 'MY' && abroadCountries.length > 0) {
      const ok = abroadCountries.includes(stage.location);
      judgements.push(ok ? 'met' : 'unmet');
      notes.push(`${stage.providerName} (${stage.location === 'AU' ? 'Australia' : 'UK'})`);
    }
  }
  // The student named places this route never studies in (e.g. a UK-only wish on an all-Malaysia route).
  if (judgements.length === 0) return result('campusState', 'unmet', 'No part of this route is in your chosen locations');
  return result('campusState', combine(judgements), [...new Set(notes)].join('; '));
}

function evalCampusType(c: RecommendCandidate, p: RecommendProfile, env: RankEnv): ConditionResult {
  const pref = p.prefs.campusType;
  if (pref === 'any') return result('campusType', 'na', 'No preference');
  const judgements: CondStatus[] = [];
  const notes: string[] = [];
  for (const stage of c.stages) {
    const campuses = uniOf(env, stage.providerId)?.campuses ?? [];
    const typed = campuses.filter((cp) => cp.type !== null);
    if (typed.length === 0) {
      judgements.push('unknown');
      continue;
    }
    const hit = typed.find((cp) => cp.type === pref);
    judgements.push(hit ? 'met' : 'unmet');
    const shown = hit ?? typed[0];
    notes.push(`${stage.providerName}: ${shown.type === 'city' ? 'city' : 'out-of-town'} campus`);
  }
  const known = judgements.filter((j) => j !== 'unknown');
  const status = known.length === 0 ? 'unknown' : combine(judgements);
  return result('campusType', status, status === 'unknown' ? 'Campus type not on file' : [...new Set(notes)].join('; '), undefined, 'placeholder');
}

function evalCampusDistance(c: RecommendCandidate, p: RecommendProfile, env: RankEnv): ConditionResult {
  const pref = p.prefs.campusDistance;
  if (pref === 'any') return result('campusDistance', 'na', 'No preference');
  const stages = c.stages.filter((s) => s.location === 'MY');
  if (stages.length === 0) return result('campusDistance', 'na', 'Not applicable: distance only counts the Malaysian part of a route, and this route has none');
  if (pref === 'onCampus') {
    const judgements: CondStatus[] = stages.map((s) => {
      const housing = (uniOf(env, s.providerId)?.campuses ?? []).map((cp) => cp.onCampusHousing).filter((h) => h !== null);
      if (housing.length === 0) return 'unknown';
      return housing.includes(true) ? 'met' : 'unmet';
    });
    const status = combine(judgements);
    return result('campusDistance', status, status === 'met' ? 'On-campus housing available' : status === 'unmet' ? 'No on-campus housing' : 'Housing not on file', undefined, 'placeholder');
  }
  const home = p.home;
  if (!home || home.lat === null || home.lng === null) {
    return result('campusDistance', 'unknown', 'Enter your home location to judge distance', 0, 'placeholder');
  }
  const judgements: CondStatus[] = [];
  const notes: string[] = [];
  for (const stage of stages) {
    const campuses = (uniOf(env, stage.providerId)?.campuses ?? []).filter((cp) => cp.lat !== null && cp.lng !== null);
    if (campuses.length === 0) {
      judgements.push('unknown');
      continue;
    }
    let best = { minutes: Infinity, state: '' };
    for (const cp of campuses) {
      const minutes = driveMinutes(haversineKm(home.lat, home.lng, cp.lat as number, cp.lng as number));
      if (minutes < best.minutes) best = { minutes, state: cp.state };
    }
    const bucket: Exclude<PrefValues['campusDistance'], 'any' | 'onCampus'> =
      best.minutes <= DISTANCE_CONFIG.withinMinutes ? 'within30' : best.state === home.state ? 'over30SameState' : 'outOfState';
    judgements.push(bucket === pref ? 'met' : 'unmet');
    notes.push(`${stage.providerName}: ~${Math.round(best.minutes)} min drive`);
  }
  const known = judgements.filter((j) => j !== 'unknown');
  const status = known.length === 0 ? 'unknown' : combine(judgements);
  return result('campusDistance', status, status === 'unknown' ? 'Campus coordinates not on file' : [...new Set(notes)].join('; '), undefined, 'placeholder');
}

function evalWorldQs(c: RecommendCandidate, p: RecommendProfile, env: RankEnv): ConditionResult {
  const rank = judgedRank(c, env, (u) => u.qsWorld);
  return qsCondition('worldQs', p.prefs.worldQs, rank, 'sourced', 'QS World 2026');
}

function evalSubjectQs(c: RecommendCandidate, p: RecommendProfile, env: RankEnv): ConditionResult {
  const rank = judgedRank(c, env, (u) => u.qsSubject[p.fieldId]);
  const quality = uniOf(env, c.finalUniId)?.qsSubjectQuality ?? 'simulated';
  return qsCondition('subjectQs', p.prefs.subjectQs, rank, quality, 'QS subject ranking');
}

function evalIntake(c: RecommendCandidate, p: RecommendProfile, env: RankEnv): ConditionResult {
  const choice = p.prefs.intake;
  if (choice === null) return result('intake', 'na', 'No constraint');
  const first = c.stages[0];
  const uni = first ? uniOf(env, first.providerId) : undefined;
  if (!uni || uni.intakeMonths.length === 0) return result('intake', 'unknown', 'Intake months not on file', 0, 'placeholder');
  const months = quarterMonths(choice.quarter);
  const met = uni.intakeMonths.some((m) => months.includes(m));
  const label = `${QUARTER_NAME[choice.quarter - 1]} ${choice.year}`;
  return result('intake', met ? 'met' : 'unmet', met ? `Intake in ${label}` : `No typical intake in ${label}`, undefined, uni.intakeQuality);
}

/** All seven conditions for one concrete route, in CONDITION_KEYS order. */
export function evaluateConditions(c: RecommendCandidate, p: RecommendProfile, env: RankEnv): ConditionResult[] {
  return [
    evalStartPlace(c, p),
    evalCampusState(c, p, env),
    evalCampusType(c, p, env),
    evalCampusDistance(c, p, env),
    evalWorldQs(c, p, env),
    evalSubjectQs(c, p, env),
    evalIntake(c, p, env),
  ];
}

// --------------------------------------------------------------------------------------------
// Buckets and ordering
// --------------------------------------------------------------------------------------------

/** Best = every active priority met; Good = exactly one short (needs ≥2 priorities); else
 * Relevant. With no active priority there is nothing to bucket on, so everything is 'all'. */
export function assignBucket(priorityMet: boolean[], activeCount: number): FitBucket {
  if (activeCount === 0) return 'all';
  const met = priorityMet.filter(Boolean).length;
  if (met === activeCount) return 'best';
  if (activeCount >= 2 && met === activeCount - 1) return 'good';
  return 'relevant';
}

function buildRoute(candidate: RecommendCandidate, p: RecommendProfile, env: RankEnv): RankedRoute {
  const conditions = evaluateConditions(candidate, p, env);
  const byKey = new Map(conditions.map((r) => [r.key, r]));
  // A priority that cannot apply to this route (distance on an all-overseas route) is not held against it.
  const priorityMet = p.priorities.map((k) => {
    const status = byKey.get(k)?.status;
    return status === 'met' || status === 'na';
  });
  const otherMet = conditions.filter((r) => !p.priorities.includes(r.key) && r.status === 'met').length;
  return { candidate, conditions, priorityMet, otherMet };
}

function closenessSum(r: RankedRoute): number {
  return r.conditions.reduce((sum, c) => sum + (c.status === 'met' ? c.closeness : 0), 0);
}

function nullsLast(a: number | null | undefined, b: number | null | undefined): number {
  const av = a ?? Infinity;
  const bv = b ?? Infinity;
  return av === bv ? 0 : av < bv ? -1 : 1;
}

/** Deterministic lexicographic comparison of two routes (negative = a ranks first). */
export function compareRoutes(a: RankedRoute, b: RankedRoute, env: RankEnv, fieldId: string): number {
  // The chosen priorities carry equal weight: only HOW MANY are met matters, never which ones.
  const am = a.priorityMet.filter(Boolean).length;
  const bm = b.priorityMet.filter(Boolean).length;
  if (am !== bm) return bm - am;
  if (a.otherMet !== b.otherMet) return b.otherMet - a.otherMet;
  const ae = ENTRY_RANK[a.candidate.entry.label];
  const be = ENTRY_RANK[b.candidate.entry.label];
  if (ae !== be) return be - ae;
  const ac = closenessSum(a);
  const bc = closenessSum(b);
  if (ac !== bc) return bc - ac;
  const au = env.uni[a.candidate.finalUniId];
  const bu = env.uni[b.candidate.finalUniId];
  const subject = nullsLast(au?.qsSubject[fieldId], bu?.qsSubject[fieldId]);
  if (subject !== 0) return subject;
  const world = nullsLast(au?.qsWorld, bu?.qsWorld);
  if (world !== 0) return world;
  const aw = a.candidate.waiverPct ?? 0;
  const bw = b.candidate.waiverPct ?? 0;
  if (aw !== bw) return bw - aw;
  const an = a.candidate.netMYR ?? a.candidate.grossMYR;
  const bn = b.candidate.netMYR ?? b.candidate.grossMYR;
  if (an !== bn) return an - bn;
  if (a.candidate.totalYears !== b.candidate.totalYears) return a.candidate.totalYears - b.candidate.totalYears;
  return a.candidate.id < b.candidate.id ? -1 : a.candidate.id > b.candidate.id ? 1 : 0;
}

export function compareEntries(a: RankedEntry, b: RankedEntry, env: RankEnv, fieldId: string): number {
  const byRoute = compareRoutes(a.best, b.best, env, fieldId);
  if (byRoute !== 0) return byRoute;
  return a.uniName < b.uniName ? -1 : a.uniName > b.uniName ? 1 : 0;
}

// --------------------------------------------------------------------------------------------
// Report + live count
// --------------------------------------------------------------------------------------------

function emptyBuckets(): Record<FitBucket, RankedEntry[]> {
  return { best: [], good: [], relevant: [], all: [] };
}

export function rankCandidates(candidates: readonly RecommendCandidate[], p: RecommendProfile, env: RankEnv): RankedReport {
  const forField = candidates.filter((c) => c.fieldId === p.fieldId && p.dests.includes(c.dest));
  const allFail = forField.length > 0 && forField.every((c) => c.entry.label === 'fail');
  const hiddenByEligibility = forField.filter((c) => {
    const wanted = p.tierByDest[c.dest];
    return c.entry.label === 'fail' && (wanted === undefined || c.tier === wanted);
  }).length;

  const activeCount = p.priorities.filter((k) => isPrefActive(k, p.prefs)).length;
  const groups = new Map<string, RankedRoute[]>();
  for (const c of candidates) {
    if (!inScope(c, p)) continue;
    const route = buildRoute(c, p, env);
    const list = groups.get(c.groupKey);
    if (list) list.push(route);
    else groups.set(c.groupKey, [route]);
  }

  const byDest: RankedReport['byDest'] = {};
  for (const [groupKey, routes] of groups) {
    routes.sort((a, b) => compareRoutes(a, b, env, p.fieldId));
    const best = routes[0];
    const dest = best.candidate.dest;
    const entry: RankedEntry = {
      groupKey,
      dest,
      uniId: best.candidate.finalUniId,
      uniName: best.candidate.finalUniName,
      bucket: assignBucket(best.priorityMet, activeCount),
      best,
      routes,
    };
    const buckets = (byDest[dest] ??= emptyBuckets());
    buckets[entry.bucket].push(entry);
  }
  for (const dest of DESTS) {
    const buckets = byDest[dest];
    if (!buckets) continue;
    for (const bucket of Object.keys(buckets) as FitBucket[]) {
      buckets[bucket].sort((a, b) => compareEntries(a, b, env, p.fieldId));
    }
  }
  return { byDest, hiddenByEligibility, allFail };
}

/** The always-visible counter: one cheap pass over the (precomputed) candidate list. */
export function liveCount(candidates: readonly RecommendCandidate[], p: RecommendProfile, env: RankEnv): LiveCount {
  const groupMatch = new Map<string, boolean>();
  let courses = 0;
  for (const c of candidates) {
    if (!inScope(c, p)) continue;
    courses++;
    const matches = evaluateConditions(c, p, env).every((r) => r.status === 'na' || r.status === 'met');
    groupMatch.set(c.groupKey, (groupMatch.get(c.groupKey) ?? false) || matches);
  }
  let matchAll = 0;
  for (const v of groupMatch.values()) if (v) matchAll++;
  return { inScope: groupMatch.size, matchAll, courses };
}

/** Destinations present in a report, in canonical MY → AU → UK order. */
export function reportDests(report: RankedReport): Dest[] {
  return DESTS.filter((d) => report.byDest[d]);
}
