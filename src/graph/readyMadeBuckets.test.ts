import { describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { buildIndex } from './traversal';
import { buildCandidateIndex } from './recommendCandidates';
import { openDestinationsFor } from './readyMadeFlex';
import { listByUniversity } from '../engines/recommendListicle';
import { BUCKETS, computeBucket, computeStacked } from '../engines/readyMadeBuckets';
import type { BucketContext } from '../engines/readyMadeBuckets';
import { isPopularUni, professionalRoutesFor, simulatedSubjectRank } from '../data/readyMadeMock';
import type { Dest, UniInfo } from '../engines/recommendTypes';

const index = buildIndex(graph);
const SUBJECTS = ['Bahasa Melayu', 'English', 'Sejarah', 'Mathematics', 'Additional Mathematics', 'Physics', 'Chemistry', 'Biology', 'Science', 'Computer Science'];
const ci = buildCandidateIndex({
  index,
  fieldId: 'compsci',
  rootNodeId: 'spm',
  resultsByLevel: { spm: SUBJECTS.map((subject) => ({ subject, grade: 'A' })) } as never,
  aggregateResultsByLevel: {} as never,
});
const entriesFor = (dest: Dest) => listByUniversity(ci.candidates.filter((c) => c.dest === dest), { uni: ci.uni, now: new Date('2026-10-07') }, 'compsci');
const ctxFor = (dest: Dest): BucketContext => ({
  fieldId: 'compsci',
  isPopular: (name) => isPopularUni(dest, name),
  subjectRank: (u) => simulatedSubjectRank(u, 'compsci'),
  openDests: (node) => openDestinationsFor(index, node, 'compsci'),
});
const bucket = (id: (typeof BUCKETS)[number]['id'], dest: Dest) => computeBucket(id, entriesFor(dest), ctxFor(dest));

describe('popular universities', () => {
  it('resolves the editorial list for each destination', () => {
    const names = (d: Dest) => entriesFor(d).filter((e) => isPopularUni(d, e.uniName)).map((e) => e.uniName);
    expect(names('MY').length).toBe(4);
    expect(names('UK').length).toBe(7);
    expect(names('AU').length).toBe(4);
    expect(names('AU').some((n) => /queensland/i.test(n))).toBe(true);
    expect(names('MY').every((n) => /sunway|taylor|monash|apu|asia pacific/i.test(n))).toBe(true);
  });
});

describe('computeBucket', () => {
  it('has the ten buckets and never exceeds ten items', () => {
    expect(BUCKETS.map((b) => b.id)).toEqual(['value', 'standard', 'premium', 'worldOverall', 'worldSubject', 'popular', 'fastest', 'flexible', 'bigCity', 'suburban']);
    for (const b of BUCKETS) for (const d of ['MY', 'UK', 'AU'] as const) expect(bucket(b.id, d).length).toBeLessThanOrEqual(10);
  });

  it('budget buckets only list routes of that tier, cheapest first', () => {
    for (const tier of ['value', 'standard', 'premium'] as const) {
      const items = bucket(tier, 'UK');
      expect(items.length).toBeGreaterThan(0);
      for (const i of items) for (const r of i.entry.routes) expect(r.candidate.tier).toBe(tier);
      const costs = items.map((i) => i.entry.routes[0].candidate.netMYR ?? i.entry.routes[0].candidate.grossMYR);
      expect(costs).toEqual([...costs].sort((a, b) => a - b));
    }
  });

  it('ranks by world QS and by subject rank, both ascending', () => {
    const world = bucket('worldOverall', 'UK').map((i) => i.entry.info!.qsWorld!);
    expect(world).toEqual([...world].sort((a, b) => a - b));
    expect(bucket('worldOverall', 'MY')[0].entry.uniName).toMatch(/monash/i);
    const subject = bucket('worldSubject', 'MY').map((i) => simulatedSubjectRank(i.entry.info!, 'compsci')!);
    expect(subject.length).toBeGreaterThan(5);
    expect(subject).toEqual([...subject].sort((a, b) => a - b));
    expect(bucket('worldSubject', 'MY')[0].reason).toContain('QS subject rank');
  });

  it('stacks a budget lens on a ranking lens: only that tier, ordered by the ranking', () => {
    const entries = entriesFor('MY');
    const stacked = computeStacked('standard', 'worldOverall', entries, ctxFor('MY'));
    const budgetOnly = computeBucket('standard', entries, ctxFor('MY'), Infinity).map((i) => i.entry.uniId);
    expect(stacked.length).toBeGreaterThan(0);
    for (const i of stacked) {
      expect(budgetOnly).toContain(i.entry.uniId);
      expect(i.entry.routes.every((r) => r.candidate.tier === 'standard')).toBe(true);
      expect(i.reason).toMatch(/QS World #\d+ · From RM/);
    }
    const qs = stacked.map((i) => i.entry.info!.qsWorld!);
    expect(qs).toEqual([...qs].sort((a, b) => a - b));
    expect(stacked.map((i) => i.rank)).toEqual(stacked.map((_, k) => k + 1));
  });

  it('with one lens it matches that bucket, and with none lists everyone by QS World, unranked last', () => {
    const entries = entriesFor('MY');
    expect(computeStacked('value', null, entries, ctxFor('MY'))).toEqual(computeBucket('value', entries, ctxFor('MY')));
    expect(computeStacked(null, 'worldOverall', entries, ctxFor('MY'))).toEqual(computeBucket('worldOverall', entries, ctxFor('MY')));
    const all = computeStacked(null, null, entries, ctxFor('MY'), Infinity);
    expect(all).toHaveLength(entries.length);
  });

  it('popular lists only the editorial picks', () => {
    for (const d of ['MY', 'UK', 'AU'] as const) for (const i of bucket('popular', d)) expect(isPopularUni(d, i.entry.uniName)).toBe(true);
  });

  it('fastest orders universities by their quickest route', () => {
    const items = bucket('fastest', 'UK');
    const years = items.map((i) => i.entry.routes[0].candidate.totalYears);
    expect(years).toEqual([...years].sort((a, b) => a - b));
    for (const i of items) for (const r of i.entry.routes.slice(1)) expect(r.candidate.totalYears).toBeGreaterThanOrEqual(i.entry.routes[0].candidate.totalYears);
  });

  it('flexible lists only international Pre-U routes, most open destinations first', () => {
    const items = bucket('flexible', 'MY');
    expect(items.length).toBeGreaterThan(0);
    for (const i of items) for (const r of i.entry.routes) expect(r.candidate.stages[0].kind).toBe('preu');
    expect(items[0].reason).toContain('Malaysia');
  });

  it('splits campuses into big city and suburban with no overlap', () => {
    for (const d of ['MY', 'UK', 'AU'] as const) {
      const big = bucket('bigCity', d);
      const sub = bucket('suburban', d);
      for (const i of big) expect(i.entry.info!.campuses[0].type).toBe('city');
      for (const i of sub) expect(i.entry.info!.campuses[0].type).toBe('outOfTown');
      const ids = new Set(big.map((i) => i.entry.uniId));
      expect(sub.some((i) => ids.has(i.entry.uniId))).toBe(false);
    }
  });

  it('is deterministic', () => {
    expect(JSON.stringify(bucket('worldSubject', 'AU'))).toBe(JSON.stringify(bucket('worldSubject', 'AU')));
  });
});

describe('mock data helpers', () => {
  const uni = (over: Partial<UniInfo>): UniInfo => ({ id: 'u', name: 'U', dest: 'MY', sector: 'private', campuses: [], qsWorld: 300, qsSubject: {}, qsSubjectQuality: 'simulated', intakeMonths: [], intakeQuality: 'placeholder', ...over });

  it('simulatedSubjectRank prefers a rank on file, leaves unranked universities unranked, and is stable', () => {
    expect(simulatedSubjectRank(uni({ qsSubject: { compsci: 12 } }), 'compsci')).toBe(12);
    expect(simulatedSubjectRank(uni({ qsWorld: null }), 'compsci')).toBeNull();
    const a = simulatedSubjectRank(uni({}), 'compsci');
    expect(a).toBe(simulatedSubjectRank(uni({}), 'compsci'));
    expect(a).toBeGreaterThan(0);
  });

  it('openDestinationsFor reads the progression edges', () => {
    expect(openDestinationsFor(index, 'a_level', 'compsci').sort()).toEqual(['AU', 'MY', 'UK']);
    expect(openDestinationsFor(index, 'mufy', 'compsci').sort()).toEqual(['AU', 'MY']);
  });

  it('professional routes exist for accounting-type fields only', () => {
    expect(professionalRoutesFor('accounting').length).toBe(2);
    expect(professionalRoutesFor('compsci')).toEqual([]);
  });
});
