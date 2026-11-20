import { describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { buildIndex } from './traversal';
import { buildCandidateIndex, degreeProvidersFor, universitiesFor } from './recommendCandidates';
import { compareByQs, listByUniversity, topEntries } from '../engines/recommendListicle';
import { TOP_AI_UNIVERSITY_IDS, TOP_FIELD_LISTS } from '../data/topLists';
import fields from '../pathway-data/fields.json';
import { courseTitle, stageLabel } from '../engines/recommendReportView';
import { intakeMonthsLabel } from '../data/intake';

const index = buildIndex(graph);
const SUBJECTS = ['Bahasa Melayu', 'English', 'Sejarah', 'Mathematics', 'Additional Mathematics', 'Physics', 'Chemistry', 'Biology', 'Science', 'Computer Science'];
const build = (fieldId: string, grade: string) =>
  buildCandidateIndex({
    index,
    fieldId,
    rootNodeId: 'spm',
    resultsByLevel: { spm: SUBJECTS.map((subject) => ({ subject, grade })) } as never,
    aggregateResultsByLevel: {} as never,
  });

describe('listByUniversity (AI, Malaysia)', () => {
  const ci = build('ai', 'A');
  const env = { uni: ci.uni, now: new Date('2026-10-07') };
  const entries = listByUniversity(ci.candidates.filter((c) => c.dest === 'MY'), env, 'ai');

  it('lists every university offering the field, ordered by QS World rank with unranked last', () => {
    expect(entries.length).toBeGreaterThanOrEqual(10);
    const ranked = entries.filter((e) => e.info?.qsWorld != null).map((e) => e.info!.qsWorld!);
    expect(ranked).toEqual([...ranked].sort((a, b) => a - b));
    const firstUnranked = entries.findIndex((e) => e.info?.qsWorld == null);
    if (firstUnranked >= 0) expect(entries.slice(firstUnranked).every((e) => e.info?.qsWorld == null)).toBe(true);
    expect(entries[0].info!.qsWorld).toBe(36);
  });

  it('keeps every route, cheapest first', () => {
    const total = entries.reduce((n, e) => n + e.routes.length, 0);
    expect(total).toBe(ci.candidates.filter((c) => c.dest === 'MY').length);
    for (const e of entries) expect(e.routes[0].candidate.grossMYR).toBeLessThanOrEqual(e.routes.at(-1)!.candidate.grossMYR);
  });

  it('does not drop universities whose routes all fail entry', () => {
    const weak = build('ai', 'F');
    const weakEntries = listByUniversity(weak.candidates.filter((c) => c.dest === 'MY'), { uni: weak.uni, now: new Date('2026-10-07') }, 'ai');
    expect(weakEntries.length).toBe(entries.length);
    expect(weakEntries.every((e) => e.routes.every((r) => r.candidate.entry.label === 'fail'))).toBe(true);
  });
});

describe('university helpers by destination', () => {
  it('finds the QS-ranked Malaysian universities with their sector', () => {
    const ranked = universitiesFor(index, 'MY').filter((u) => u.qsWorld !== null);
    expect(ranked.length).toBe(21);
    expect(ranked.find((u) => u.id === 'inst-um')?.sector).toBe('public');
    expect(ranked.find((u) => u.id === 'inst-sunway')?.sector).toBe('private');
  });

  it('knows which universities teach a field', () => {
    const providers = degreeProvidersFor(index, 'MY', 'ai');
    expect(providers).toContain('inst-um');
    expect(providers.length).toBe(28);
    expect(providers).toContain('inst-uniten');
  });
});

describe('UK and Australian university helpers', () => {
  it('finds QS-ranked universities in the UK and Australia, best first starting with Imperial and Melbourne', () => {
    const best = (dest: 'UK' | 'AU') =>
      universitiesFor(index, dest)
        .filter((u) => u.qsWorld !== null)
        .map((u) => ({ uniName: u.name, info: u }))
        .sort(compareByQs)[0].uniName;
    expect(universitiesFor(index, 'UK').filter((u) => u.qsWorld !== null).length).toBe(27);
    expect(universitiesFor(index, 'AU').filter((u) => u.qsWorld !== null).length).toBe(36);
    expect(best('UK')).toBe('Imperial College London');
    expect(best('AU')).toBe('University of Melbourne');
  });

  it('knows which UK universities teach a field', () => {
    const providers = degreeProvidersFor(index, 'UK', 'compsci');
    expect(providers.length).toBeGreaterThan(30);
    expect(providers.every((id) => id.startsWith('uk-inst-'))).toBe(true);
  });
});

describe('topEntries', () => {
  const e = (uniId: string) => ({ uniId, uniName: uniId, info: undefined, routes: [] });
  it('takes the first n, optionally limited to a shortlist, keeping order', () => {
    const list = ['a', 'b', 'c', 'd'].map(e);
    expect(topEntries(list, 2).map((x) => x.uniId)).toEqual(['a', 'b']);
    expect(topEntries(list, 10, ['d', 'b']).map((x) => x.uniId)).toEqual(['b', 'd']);
  });
});

describe('Top 10 field lists', () => {
  it('every list names a real field that Malaysian universities teach, with ten of them', () => {
    for (const list of TOP_FIELD_LISTS) {
      expect(fields.some((f) => f.id === list.fieldId), list.id).toBe(true);
      expect(degreeProvidersFor(index, 'MY', list.fieldId).length, list.id).toBeGreaterThanOrEqual(10);
    }
  });
});

describe('compareByQs', () => {
  it('orders by rank, unranked last, then name', () => {
    const u = (qs: number | null) => ({ qsWorld: qs }) as never;
    const list = [
      { uniName: 'B', info: u(null) },
      { uniName: 'A', info: u(null) },
      { uniName: 'C', info: u(5) },
    ].sort(compareByQs);
    expect(list.map((x) => x.uniName)).toEqual(['C', 'A', 'B']);
  });
});

describe('Top 10 AI shortlist', () => {
  const ci = build('ai', 'A');
  const env = { uni: ci.uni, now: new Date('2026-10-07') };
  const entries = listByUniversity(ci.candidates.filter((c) => c.dest === 'MY' && TOP_AI_UNIVERSITY_IDS.includes(c.finalUniId)), env, 'ai');

  it('is the curated ten, ordered by QS rank with unranked UNITEN last', () => {
    expect(entries.map((e) => e.uniId)).toEqual([
      'inst-monash',
      'inst-um',
      'inst-nottingham',
      'inst-usm',
      'inst-uow',
      'inst-taylors',
      'inst-sunway',
      'inst-apu',
      'inst-mmu',
      'inst-uniten',
    ]);
    for (const removed of ['inst-southampton', 'inst-ukm', 'inst-upm', 'inst-utm', 'inst-curtin']) {
      expect(entries.some((e) => e.uniId === removed)).toBe(false);
    }
  });

  it('names the actual programmes instead of generic stage labels', () => {
    const sunway = entries.find((e) => e.uniId === 'inst-sunway')!;
    const titles = sunway.routes.map((r) => courseTitle(r.candidate));
    expect(titles.some((t) => t.startsWith('Foundation in Science/Arts (FIST/FIA) → '))).toBe(true);
    expect(titles.every((t) => !/^Foundation → Degree/.test(t))).toBe(true);
  });

  it("gives Monash Malaysia MUFY as its Pre-U, with no second 'Foundation' route", () => {
    const monash = entries.find((e) => e.uniId === 'inst-monash')!;
    const preStages = monash.routes.flatMap((r) => r.candidate.stages.filter((st) => st.kind !== 'degree'));
    expect(preStages.some((st) => st.kind === 'preu' && stageLabel(st) === 'Pre-U (MUFY)')).toBe(true);
    expect(preStages.some((st) => st.kind === 'foundation')).toBe(false);
  });

  it('has intake data for every listed university', () => {
    for (const e of entries) expect(intakeMonthsLabel(e.info!.intakeMonths).length, e.uniName).toBeGreaterThan(0);
  });
});

describe('intakeMonthsLabel', () => {
  it('lists short month names in order', () => {
    expect(intakeMonthsLabel([10, 2, 7])).toBe('Feb, Jul, Oct');
  });
});
