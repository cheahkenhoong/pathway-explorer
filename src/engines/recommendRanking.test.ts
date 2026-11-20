import { describe, expect, it } from 'vitest';
import {
  activePrefKeys,
  assignBucket,
  evaluateConditions,
  inScope,
  isPrefActive,
  liveCount,
  rankCandidates,
} from './recommendRanking';
import type {
  CampusInfo,
  ConditionKey,
  EntryEvaluation,
  EntryLabel,
  RankEnv,
  RecommendCandidate,
  RecommendProfile,
  RouteStage,
  UniInfo,
} from './recommendTypes';
import { DEFAULT_PREFS } from './recommendTypes';

const KL = { lat: 3.139, lng: 101.687 };

function campus(over: Partial<CampusInfo> = {}): CampusInfo {
  return { city: 'Petaling Jaya', state: 'Selangor', type: 'city', onCampusHousing: false, lat: 3.107, lng: 101.607, quality: 'placeholder', ...over };
}

function uni(id: string, over: Partial<UniInfo> = {}): UniInfo {
  return {
    id,
    name: id,
    dest: 'MY',
    sector: 'private',
    campuses: [campus()],
    qsWorld: 300,
    qsSubject: {},
    qsSubjectQuality: 'simulated',
    intakeMonths: [2, 9],
    intakeQuality: 'placeholder',
    ...over,
  };
}

function entry(label: EntryLabel): EntryEvaluation {
  return { label, minMarginSteps: label === 'comfortable' ? 3 : label === 'just' ? 0.5 : -1, checks: [], caveats: [], basis: 'sourced' };
}

function stage(providerId: string, location: RouteStage['location'] = 'MY', kind: RouteStage['kind'] = 'degree'): RouteStage {
  return { kind, location, providerId, providerName: providerId, graphNodeId: `${kind}-compsci`, years: 3, costMYR: 100000 };
}

function cand(id: string, finalUniId: string, over: Partial<RecommendCandidate> = {}): RecommendCandidate {
  const dest = over.dest ?? 'MY';
  return {
    id,
    fieldId: 'compsci',
    dest,
    groupKey: `${dest}:${finalUniId}`,
    finalUniId,
    finalUniName: finalUniId,
    pathway: 'Foundation + Degree',
    intent: dest === 'MY' ? 'local' : 'overseas',
    stages: [stage(finalUniId, dest, 'foundation'), stage(finalUniId, dest)],
    grossMYR: 130000,
    netMYR: null,
    waiverPct: null,
    tier: 'standard',
    entry: entry('comfortable'),
    totalYears: 4,
    chain: [],
    dataFlags: [],
    ...over,
  };
}

function profile(over: Partial<RecommendProfile> = {}): RecommendProfile {
  return {
    fieldId: 'compsci',
    dests: ['MY'],
    tierByDest: { MY: 'standard' },
    prefs: { ...DEFAULT_PREFS },
    priorities: [],
    ...over,
  };
}

function env(unis: UniInfo[]): RankEnv {
  return { uni: Object.fromEntries(unis.map((u) => [u.id, u])), now: new Date('2026-10-07') };
}

const only = (key: ConditionKey, c: RecommendCandidate, p: RecommendProfile, e: RankEnv) =>
  evaluateConditions(c, p, e).find((r) => r.key === key)!;

describe('inScope (hard filters)', () => {
  const e = entry('comfortable');
  it('keeps matching field, destination, tier and passing eligibility', () => {
    expect(inScope(cand('a', 'u1'), profile())).toBe(true);
  });
  it('drops other fields, destinations, tiers and Fail', () => {
    expect(inScope(cand('a', 'u1', { fieldId: 'law' }), profile())).toBe(false);
    expect(inScope(cand('a', 'u1', { dest: 'UK' }), profile())).toBe(false);
    expect(inScope(cand('a', 'u1', { tier: 'premium' }), profile())).toBe(false);
    expect(inScope(cand('a', 'u1', { entry: { ...e, label: 'fail' } }), profile())).toBe(false);
  });
  it('treats a destination with no chosen tier as "any tier"', () => {
    expect(inScope(cand('a', 'u1', { tier: 'premium' }), profile({ tierByDest: {} }))).toBe(true);
  });
  it('excludes routes with no tier once a tier is chosen', () => {
    expect(inScope(cand('a', 'u1', { tier: null }), profile())).toBe(false);
  });
});

describe('active preferences', () => {
  it('reports only the preferences the student actually set', () => {
    expect(activePrefKeys(DEFAULT_PREFS)).toEqual([]);
    const prefs = { ...DEFAULT_PREFS, campusType: 'city' as const, worldQs: 'top20' as const, intake: { year: 2027, quarter: 1 as const } };
    expect(activePrefKeys(prefs)).toEqual(['campusType', 'worldQs', 'intake']);
    expect(isPrefActive('campusState', { ...DEFAULT_PREFS, abroadCountries: ['UK'] })).toBe(true);
  });
});

describe('conditions', () => {
  const c = cand('a', 'u1');

  it('QS ranks are judged on the final destination university only', () => {
    const top20 = profile({ dests: ['UK'], tierByDest: { UK: 'standard' }, prefs: { ...DEFAULT_PREFS, worldQs: 'top20' } });
    const e = env([uni('local', { qsWorld: 10 }), uni('abroad', { dest: 'UK', qsWorld: 400 }), uni('local2', { qsWorld: 500 }), uni('elite', { dest: 'UK', qsWorld: 5 }), uni('unranked', { dest: 'UK', qsWorld: null })]);
    const route = (final: string, local: string) =>
      cand(`r-${final}-${local}`, final, { dest: 'UK', intent: 'local-pre+abroad', stages: [stage(local, 'MY', 'foundation'), stage(final, 'UK')] });
    // A top-20 Malaysian stage does not rescue a lower-ranked final university...
    expect(only('worldQs', route('abroad', 'local'), top20, e).status).toBe('unmet');
    // ...and an unranked local stage does not hold back a top-20 final university.
    expect(only('worldQs', route('elite', 'local2'), top20, e).status).toBe('met');
    // A final university with no rank is never rescued by its local partner.
    expect(only('worldQs', route('unranked', 'local'), top20, e).status).toBe('unmet');
  });

  it('where you start: judged on the first stage, and never removes a route', () => {
    const e = env([uni('myuni'), uni('ukuni', { dest: 'UK' })]);
    const local = cand('l', 'ukuni', { dest: 'UK', intent: 'local-pre+abroad', stages: [stage('myuni', 'MY', 'foundation'), stage('ukuni', 'UK')] });
    const direct = cand('d', 'ukuni', { dest: 'UK', intent: 'overseas', stages: [stage('ukuni', 'UK', 'foundation'), stage('ukuni', 'UK')] });
    const base = { dests: ['UK' as const], tierByDest: { UK: 'standard' as const } };
    const wantLocal = profile({ ...base, prefs: { ...DEFAULT_PREFS, start: 'malaysia' }, priorities: ['startPlace'] });
    expect(only('startPlace', local, wantLocal, e).status).toBe('met');
    expect(only('startPlace', direct, wantLocal, e).status).toBe('unmet');
    const wantOverseas = profile({ ...base, prefs: { ...DEFAULT_PREFS, start: 'overseas' } });
    expect(only('startPlace', direct, wantOverseas, e).status).toBe('met');
    expect(only('startPlace', local, profile(base), e).status).toBe('na');
    const report = rankCandidates([direct, local], wantLocal, e);
    const entryRoutes = report.byDest.UK!.best[0].routes;
    expect(entryRoutes.map((r) => r.candidate.id)).toEqual(['l', 'd']);
    expect(liveCount([direct, local], wantLocal, e).courses).toBe(2);
  });

  it('no preference is not applicable', () => {
    expect(only('worldQs', c, profile(), env([uni('u1')])).status).toBe('na');
  });

  it('world QS: top 20 vs ranked vs unranked', () => {
    const top = profile({ prefs: { ...DEFAULT_PREFS, worldQs: 'top20' } });
    const ranked = profile({ prefs: { ...DEFAULT_PREFS, worldQs: 'ranked' } });
    expect(only('worldQs', c, top, env([uni('u1', { qsWorld: 15 })])).status).toBe('met');
    expect(only('worldQs', c, top, env([uni('u1', { qsWorld: 300 })])).status).toBe('unmet');
    expect(only('worldQs', c, ranked, env([uni('u1', { qsWorld: 300 })])).status).toBe('met');
    expect(only('worldQs', c, ranked, env([uni('u1', { qsWorld: null })])).status).toBe('unmet');
    expect(only('worldQs', c, profile({ prefs: { ...DEFAULT_PREFS, worldQs: 'any' } }), env([uni('u1')])).status).toBe('na');
  });

  it('subject QS: missing data is "unknown", not "unmet"', () => {
    const p = profile({ prefs: { ...DEFAULT_PREFS, subjectQs: 'top20' } });
    expect(only('subjectQs', c, p, env([uni('u1')])).status).toBe('unknown');
    expect(only('subjectQs', c, p, env([uni('u1', { qsSubject: { compsci: 12 } })])).status).toBe('met');
    expect(only('subjectQs', c, p, env([uni('u1', { qsSubject: { compsci: 80 } })])).status).toBe('unmet');
  });

  it('intake: matches the calendar quarter of a typical start month, unknown when none on file', () => {
    const q1 = profile({ prefs: { ...DEFAULT_PREFS, intake: { year: 2027, quarter: 1 } } });
    expect(only('intake', c, q1, env([uni('u1', { intakeMonths: [2, 9] })])).status).toBe('met');
    expect(only('intake', c, q1, env([uni('u1', { intakeMonths: [9] })])).status).toBe('unmet');
    expect(only('intake', c, q1, env([uni('u1', { intakeMonths: [] })])).status).toBe('unknown');
    expect(only('intake', c, profile(), env([uni('u1')])).status).toBe('na');
  });

  it('campus state judges Malaysian stages by state and overseas stages by country', () => {
    const local = profile({ prefs: { ...DEFAULT_PREFS, myStates: ['Selangor'] } });
    expect(only('campusState', c, local, env([uni('u1')])).status).toBe('met');
    expect(only('campusState', c, local, env([uni('u1', { campuses: [campus({ state: 'Penang' })] })])).status).toBe('unmet');
    expect(only('campusState', c, local, env([uni('u1', { campuses: [] })])).status).toBe('unknown');

    const abroadRoute = cand('b', 'aus', { dest: 'AU', stages: [stage('aus', 'AU', 'foundation'), stage('aus', 'AU')] });
    const abroadOnly = profile({ dests: ['AU'], tierByDest: { AU: 'standard' }, prefs: { ...DEFAULT_PREFS, abroadCountries: ['AU'] } });
    expect(only('campusState', abroadRoute, abroadOnly, env([uni('aus', { dest: 'AU' })])).status).toBe('met');
    const uk = cand('b', 'aus', { dest: 'AU', stages: [stage('aus', 'AU')] });
    const wantsUk = profile({ dests: ['AU'], tierByDest: { AU: 'standard' }, prefs: { ...DEFAULT_PREFS, abroadCountries: ['UK'] } });
    expect(only('campusState', uk, wantsUk, env([uni('aus', { dest: 'AU' })])).status).toBe('unmet');
    // A Malaysian-state preference says nothing about a route with no Malaysian stage.
    const myOnlyPref = profile({ dests: ['AU'], tierByDest: { AU: 'standard' }, prefs: { ...DEFAULT_PREFS, myStates: ['Selangor'] } });
    expect(only('campusState', abroadRoute, myOnlyPref, env([uni('aus', { dest: 'AU' })])).status).toBe('unmet');
  });

  it('campus type is judged on every stage that has data', () => {
    const p = profile({ prefs: { ...DEFAULT_PREFS, campusType: 'outOfTown' } });
    expect(only('campusType', c, p, env([uni('u1', { campuses: [campus({ type: 'outOfTown' })] })])).status).toBe('met');
    expect(only('campusType', c, p, env([uni('u1')])).status).toBe('unmet');
    expect(only('campusType', c, p, env([uni('u1', { campuses: [campus({ type: null })] })])).status).toBe('unknown');
  });

  it('campus distance buckets by drive time from home, and needs a home location', () => {
    const nearby = uni('u1', { campuses: [campus({ lat: 3.107, lng: 101.607 })] });
    const farAway = uni('u1', { campuses: [campus({ city: 'Ipoh', state: 'Perak', lat: 4.597, lng: 101.09 })] });
    const home = { city: 'Kuala Lumpur', state: 'Kuala Lumpur', ...KL };
    const within = profile({ home, prefs: { ...DEFAULT_PREFS, campusDistance: 'within30' } });
    expect(only('campusDistance', c, within, env([nearby])).status).toBe('met');
    expect(only('campusDistance', c, within, env([farAway])).status).toBe('unmet');
    const outOfState = profile({ home, prefs: { ...DEFAULT_PREFS, campusDistance: 'outOfState' } });
    expect(only('campusDistance', c, outOfState, env([farAway])).status).toBe('met');
    expect(only('campusDistance', c, profile({ prefs: { ...DEFAULT_PREFS, campusDistance: 'within30' } }), env([nearby])).status).toBe('unknown');
    const abroad = cand('b', 'ukuni', { dest: 'UK', stages: [stage('ukuni', 'UK')] });
    expect(only('campusDistance', abroad, within, env([uni('ukuni', { dest: 'UK' })])).status).toBe('na');
    const onCampus = profile({ prefs: { ...DEFAULT_PREFS, campusDistance: 'onCampus' } });
    expect(only('campusDistance', c, onCampus, env([uni('u1', { campuses: [campus({ onCampusHousing: true })] })])).status).toBe('met');
  });
});

describe('assignBucket', () => {
  it('uses every active priority as the denominator', () => {
    expect(assignBucket([], 0)).toBe('all');
    expect(assignBucket([true, true, true], 3)).toBe('best');
    expect(assignBucket([true, false, true], 3)).toBe('good');
    expect(assignBucket([true, false, false], 3)).toBe('relevant');
    expect(assignBucket([false, false, false], 3)).toBe('relevant');
    expect(assignBucket([true, true], 2)).toBe('best');
    expect(assignBucket([true, false], 2)).toBe('good');
    expect(assignBucket([false, false], 2)).toBe('relevant');
    expect(assignBucket([true], 1)).toBe('best');
    expect(assignBucket([false], 1)).toBe('relevant');
  });
});

describe('rankCandidates', () => {
  const inCity = { campuses: [campus({ type: 'city' })] };
  const outOfTown = { campuses: [campus({ type: 'outOfTown' })] };
  const unis = [
    uni('alpha', { qsWorld: 15, ...inCity }),
    uni('bravo', { qsWorld: 15, ...outOfTown }),
    uni('charlie', { qsWorld: 500, ...outOfTown }),
    uni('delta', { qsWorld: 600, ...inCity }),
  ];
  const e = env(unis);
  const cands = unis.map((u) => cand(`c-${u.id}`, u.id));
  const p = profile({
    prefs: { ...DEFAULT_PREFS, campusType: 'city', worldQs: 'top20' },
    priorities: ['campusType', 'worldQs'],
  });

  it('buckets by how many priorities are met', () => {
    const report = rankCandidates(cands, p, e);
    const buckets = report.byDest.MY!;
    expect(buckets.best.map((x) => x.uniId)).toEqual(['alpha']);
    expect(buckets.good.map((x) => x.uniId).sort()).toEqual(['bravo', 'delta']);
    expect(buckets.relevant.map((x) => x.uniId)).toEqual(['charlie']);
  });

  it('weights the chosen priorities equally — the order they were picked in never matters', () => {
    const reversed = { ...p, priorities: [...p.priorities].reverse() };
    const a = rankCandidates(cands, p, e);
    const b = rankCandidates(cands, reversed, e);
    for (const bucket of ['best', 'good', 'relevant'] as const) {
      expect(b.byDest.MY![bucket].map((x) => x.uniId)).toEqual(a.byDest.MY![bucket].map((x) => x.uniId));
    }
  });

  it('is deterministic regardless of input order', () => {
    const a = rankCandidates(cands, p, e);
    const b = rankCandidates([...cands].reverse(), p, e);
    expect(JSON.stringify(b.byDest.MY!.good.map((x) => x.uniId))).toBe(JSON.stringify(a.byDest.MY!.good.map((x) => x.uniId)));
    expect(b.byDest.MY!.best.map((x) => x.uniId)).toEqual(a.byDest.MY!.best.map((x) => x.uniId));
  });

  it('does not hold a distance priority against a route with no Malaysian part', () => {
    const abroad = cand('abroad', 'ukuni', { dest: 'UK', stages: [stage('ukuni', 'UK')] });
    const prof = profile({
      dests: ['UK'],
      home: { city: 'Kuala Lumpur', state: 'Kuala Lumpur', ...KL },
      prefs: { ...DEFAULT_PREFS, campusDistance: 'within30' },
      priorities: ['campusDistance'],
    });
    const report = rankCandidates([abroad], prof, env([uni('ukuni', { dest: 'UK' })]));
    expect(report.byDest.UK!.best).toHaveLength(1);
  });

  it('puts everything in one "all" bucket when no priority is active', () => {
    const report = rankCandidates(cands, profile(), e);
    expect(report.byDest.MY!.all).toHaveLength(4);
    expect(report.byDest.MY!.best).toHaveLength(0);
  });

  it('hides failed routes but counts them, and flags allFail', () => {
    const failing = cands.map((c) => ({ ...c, entry: entry('fail') }));
    const report = rankCandidates(failing, p, e);
    expect(report.allFail).toBe(true);
    expect(report.hiddenByEligibility).toBe(4);
    expect(report.byDest.MY).toBeUndefined();

    const mixed = [...cands.slice(0, 3), { ...cands[3], entry: entry('fail') }];
    const partial = rankCandidates(mixed, p, e);
    expect(partial.allFail).toBe(false);
    expect(partial.hiddenByEligibility).toBe(1);
  });

  it('groups several routes under one university and ranks its best route first', () => {
    const cheap = cand('r1', 'alpha', { grossMYR: 90000, netMYR: 80000 });
    const dear = cand('r2', 'alpha', { grossMYR: 120000, netMYR: 110000 });
    const report = rankCandidates([dear, cheap], profile(), env(unis));
    const group = report.byDest.MY!.all[0];
    expect(group.routes.map((r) => r.candidate.id)).toEqual(['r1', 'r2']);
    expect(group.best.candidate.id).toBe('r1');
  });

  it('orders by comfortable-before-just entry label when conditions tie', () => {
    const justRoute = cand('j', 'bravo', { entry: entry('just') });
    const comfy = cand('k', 'alpha', { entry: entry('comfortable') });
    const report = rankCandidates([justRoute, comfy], profile({ prefs: { ...DEFAULT_PREFS } }), env([uni('alpha'), uni('bravo')]));
    expect(report.byDest.MY!.all.map((x) => x.uniId)).toEqual(['alpha', 'bravo']);
  });
});

describe('liveCount', () => {
  const unis = [uni('u1', { campuses: [campus({ type: 'city' })] }), uni('u2', { campuses: [campus({ type: 'outOfTown' })] }), uni('u3', { campuses: [campus({ type: 'outOfTown' })] })];
  const cands = [cand('a', 'u1'), cand('b', 'u2'), cand('c', 'u2', { pathway: 'Diploma + Degree' }), cand('d', 'u3', { tier: 'premium' })];

  it('counts universities and routes in scope, and those matching every set preference', () => {
    const open = liveCount(cands, profile(), env(unis));
    expect(open).toEqual({ inScope: 2, matchAll: 2, courses: 3 });
    const cityOnly = liveCount(cands, profile({ prefs: { ...DEFAULT_PREFS, campusType: 'city' } }), env(unis));
    expect(cityOnly).toEqual({ inScope: 2, matchAll: 1, courses: 3 });
  });

  it('widens when the tier is left unchosen', () => {
    expect(liveCount(cands, profile({ tierByDest: {} }), env(unis)).inScope).toBe(3);
  });
});
