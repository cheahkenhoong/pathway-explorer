import { describe, expect, it } from 'vitest';
import { bucketCaption, chainsFor, checklistRows, conditionTally, formatYears, buildFitMatrix, groupRoutesByStyle, routeTitle, visibleBuckets } from './recommendReportView';
import type { ConditionResult, RankedEntry, RankedRoute, RecommendCandidate, RouteStage } from './recommendTypes';

const stage = (kind: RouteStage['kind'], providerId: string, providerName: string, years: number): RouteStage => ({
  kind,
  location: 'MY',
  providerId,
  providerName,
  graphNodeId: `${kind}-x`,
  years,
  costMYR: 1000,
});

const cand = (stages: RouteStage[]) => ({ stages, chain: [{ graphNodeId: 'a', institution: { kind: 'none' as const } }] }) as unknown as RecommendCandidate;

describe('formatYears', () => {
  it('pluralises and trims', () => {
    expect(formatYears(1)).toBe('1 yr');
    expect(formatYears(2.5)).toBe('2.5 yrs');
    expect(formatYears(3.0000001)).toBe('3 yrs');
  });
});

describe('routeTitle', () => {
  it('collapses a single-provider route', () => {
    expect(routeTitle(cand([stage('foundation', 'i1', 'Sunway', 1), stage('degree', 'i1', 'Sunway', 3)]))).toBe('Foundation → Degree at Sunway');
  });
  it('names each provider when they differ', () => {
    expect(routeTitle(cand([stage('preu', 'i1', 'Taylor’s', 1.5), stage('degree', 'i2', 'Leeds', 3)]))).toBe('Pre-U (1.5 yrs) at Taylor’s → Degree (3 yrs) at Leeds');
  });
});

describe('checklistRows', () => {
  const r = (key: ConditionResult['key'], status: ConditionResult['status']): ConditionResult => ({ key, status, closeness: 0, detail: key, dataQuality: 'sourced' });
  it('drops no-preference rows, keeps set-but-inapplicable ones, puts priorities first and tallies met', () => {
    const rows = checklistRows(
      [r('campusType', 'met'), r('campusState', 'na'), r('worldQs', 'unmet'), r('intake', 'unknown'), r('campusDistance', 'na')],
      ['worldQs'],
      ['campusType', 'worldQs', 'intake', 'campusDistance'],
    );
    expect(rows.map((x) => x.key)).toEqual(['worldQs', 'campusType', 'intake', 'campusDistance']);
    expect(rows[3].status).toBe('na');
    expect(conditionTally(rows)).toEqual({ met: 1, total: 3 });
  });
});

describe('bucketCaption', () => {
  it('describes each bucket against the number of priorities', () => {
    expect(bucketCaption('best', 3)).toBe('Meets all 3 priorities');
    expect(bucketCaption('good', 3)).toBe('Meets 2 of 3 priorities');
  });
});

describe('groupRoutesByStyle', () => {
  const route = (id: string, intent: string) => ({ candidate: { id, intent } }) as unknown as RankedRoute;
  it('groups by how the route starts, keeping every route and the best-first order', () => {
    const groups = groupRoutesByStyle([route('a', 'transfer'), route('b', 'overseas'), route('c', 'transfer'), route('d', 'local-pre+abroad')]);
    expect(groups.map((g) => g.style)).toEqual(['local-transfer', 'overseas', 'local-predegree']);
    expect(groups[0].routes.map((r) => r.candidate.id)).toEqual(['a', 'c']);
    expect(groups.flatMap((g) => g.routes)).toHaveLength(4);
  });
});

describe('visibleBuckets', () => {
  it('lists every category that can exist for the number of priorities', () => {
    expect(visibleBuckets(0)).toEqual(['all']);
    expect(visibleBuckets(1)).toEqual(['best', 'relevant']);
    expect(visibleBuckets(2)).toEqual(['best', 'good', 'relevant']);
    expect(visibleBuckets(3)).toEqual(['best', 'good', 'relevant']);
  });
});

describe('chainsFor', () => {
  it('collects non-empty chains of the chosen routes', () => {
    const route = (c: RecommendCandidate) => ({ candidate: c }) as unknown as RankedRoute;
    const empty = { stages: [], chain: [] } as unknown as RecommendCandidate;
    expect(chainsFor([route(cand([])), route(empty)])).toHaveLength(1);
  });
});

describe('buildFitMatrix', () => {
  const cond = (key: ConditionResult['key'], status: ConditionResult['status']): ConditionResult => ({ key, status, closeness: 0, detail: `${key}-${status}`, dataQuality: 'sourced' });
  const entry = (name: string, bucket: RankedEntry['bucket'], conditions: ConditionResult[]) =>
    ({ groupKey: `MY:${name}`, uniName: name, bucket, best: { conditions } }) as unknown as RankedEntry;

  it('has a row per set preference (priorities first) and a column per university with its tally', () => {
    const m = buildFitMatrix(
      [
        entry('A', 'best', [cond('campusType', 'met'), cond('worldQs', 'met'), cond('campusDistance', 'na'), cond('intake', 'unmet')]),
        entry('B', 'good', [cond('campusType', 'unmet'), cond('worldQs', 'met'), cond('campusDistance', 'met'), cond('intake', 'unknown')]),
      ],
      ['worldQs'],
      ['campusType', 'campusDistance', 'worldQs', 'intake'],
    );
    expect(m.rows.map((r) => r.key)).toEqual(['worldQs', 'campusType', 'campusDistance', 'intake']);
    expect(m.rows[0].priority).toBe(true);
    expect(m.columns.map((c) => c.uniName)).toEqual(['A', 'B']);
    expect(m.columns[0].cells.campusDistance).toBe('na');
    expect(m.columns[0]).toMatchObject({ met: 2, total: 3 });
    expect(m.columns[1]).toMatchObject({ met: 2, total: 4 });
    expect(m.columns[1].details.intake).toBe('intake-unknown');
  });

  it('is empty when no preference is set', () => {
    expect(buildFitMatrix([entry('A', 'all', [])], [], []).rows).toEqual([]);
  });
});
