import { describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { buildIndex } from './traversal';
import { buildCandidateIndex } from './recommendCandidates';
import { rankCandidates } from '../engines/recommendRanking';
import { explainEntryByRules, ruleBasedProvider, summariseByRules, summaryToText } from '../engines/recommendExplain';
import { DEFAULT_PREFS } from '../engines/recommendTypes';
import type { RecommendProfile } from '../engines/recommendTypes';

const index = buildIndex(graph);
const SUBJECTS = ['Bahasa Melayu', 'English', 'Sejarah', 'Mathematics', 'Additional Mathematics', 'Physics', 'Chemistry', 'Biology', 'Science', 'Computer Science'];
const ci = buildCandidateIndex({
  index,
  fieldId: 'compsci',
  rootNodeId: 'spm',
  resultsByLevel: { spm: SUBJECTS.map((subject) => ({ subject, grade: 'A' })) } as never,
  aggregateResultsByLevel: {} as never,
});
const env = { uni: ci.uni, now: new Date('2026-10-07') };
const profile: RecommendProfile = {
  fieldId: 'compsci',
  dests: ['MY', 'UK'],
  tierByDest: { MY: 'standard', UK: 'standard' },
  prefs: { ...DEFAULT_PREFS, worldQs: 'top20', campusType: 'city', abroadCountries: ['UK'] },
  priorities: ['campusType', 'worldQs', 'campusState'],
};
const report = rankCandidates(ci.candidates, profile, env);
const entries = Object.values(report.byDest).flatMap((b) => Object.values(b!).flat());
const ctx = (entry: (typeof entries)[number]) => ({ entry, profile, fieldName: 'Computer Science' });

describe('explainEntryByRules', () => {
  it('gives every ranked university a short headline and its best route', () => {
    expect(entries.length).toBeGreaterThan(10);
    for (const e of entries) {
      const x = explainEntryByRules(ctx(e));
      expect(x.headline.length).toBeGreaterThan(0);
      expect(x.headline.length).toBeLessThan(60);
      expect(x.reasons).toHaveLength(1);
      expect(x.reasons[0]).toMatch(/^Best route: /);
    }
  });

  it('names the missed priorities once, in a single line', () => {
    const e = entries.find((x) => x.best.priorityMet.some((m) => !m) && x.best.conditions.find((c) => c.key === 'worldQs')?.status === 'unmet')!;
    const x = explainEntryByRules(ctx(e));
    expect(x.tradeoffs.filter((t) => t.startsWith('Misses: '))).toHaveLength(1);
    expect(x.tradeoffs.find((t) => t.startsWith('Misses: '))).toContain('QS World ranking');
    expect(x.headline).toMatch(/of 3 priorities|Meets all 3/);
  });

  it('is deterministic', () => {
    const a = explainEntryByRules(ctx(entries[0]));
    const b = explainEntryByRules(ctx(entries[0]));
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('does not penalise a distance priority on a route with no Malaysian part', () => {
    const p: RecommendProfile = {
      ...profile,
      dests: ['UK'],
      tierByDest: { UK: 'standard' },
      prefs: { ...DEFAULT_PREFS, campusDistance: 'within30' },
      priorities: ['campusDistance'],
      home: { city: 'Kuala Lumpur', state: 'Kuala Lumpur', lat: 3.139, lng: 101.687 },
    };
    const r = rankCandidates(ci.candidates, p, env);
    const entry = Object.values(r.byDest.UK!).flat().find((e) => e.routes.some((rt) => rt.candidate.stages.every((s) => s.location !== 'MY')))!;
    const overseas = entry.routes.find((rt) => rt.candidate.stages.every((s) => s.location !== 'MY'))!;
    expect(overseas.priorityMet).toEqual([true]);
    const x = explainEntryByRules({ entry: { ...entry, best: overseas }, profile: p, fieldName: 'Computer Science' });
    expect(x.headline).toBe('Meets your priority.');
    expect(x.tradeoffs.some((t) => /distance/i.test(t))).toBe(false);
  });
});

describe('where you start (end to end)', () => {
  const p: RecommendProfile = { ...profile, dests: ['UK'], tierByDest: { UK: 'standard' }, prefs: { ...DEFAULT_PREFS, start: 'malaysia' }, priorities: ['startPlace'] };
  const open: RecommendProfile = { ...p, prefs: { ...DEFAULT_PREFS }, priorities: [] };

  it('shows exactly the same routes as with no preference, only ordered differently', () => {
    const a = rankCandidates(ci.candidates, p, env);
    const b = rankCandidates(ci.candidates, open, env);
    const ids = (r: typeof a) => Object.values(r.byDest.UK!).flat().flatMap((e) => e.routes.map((x) => x.candidate.id)).sort();
    expect(ids(a)).toEqual(ids(b));
    const best = a.byDest.UK!.best;
    expect(best.length).toBeGreaterThan(0);
    for (const e of best) expect(e.best.candidate.stages[0].location).toBe('MY');
  });
});

describe('summariseByRules', () => {
  const summary = summariseByRules({ report, profile, fieldName: 'Computer Science', uni: ci.uni });

  it('has a section per destination with ranked top picks and one lowest-cost marker', () => {
    expect(summary.sections.map((s) => s.heading)).toEqual(['Malaysia', 'United Kingdom']);
    expect(summary.field).toBe('Computer Science');
    expect(summary.priorities).toEqual(['Campus type', 'QS world', 'Location']);
    expect(summary.universities).toBeGreaterThan(0);
    for (const s of summary.sections) {
      expect(s.picks.map((p) => p.rank)).toEqual([1, 2, 3]);
      expect(s.picks.filter((p) => p.lowestCost)).toHaveLength(1);
      expect(s.counts.reduce((n, c) => n + c.count, 0)).toBeGreaterThanOrEqual(s.picks.length);
    }
  });

  it('renders to text and matches the async provider', async () => {
    const text = summaryToText(summary);
    expect(text).toContain(summary.title);
    expect(text).toContain('1. ');
    const viaProvider = await ruleBasedProvider.summarise({ report, profile, fieldName: 'Computer Science', uni: ci.uni });
    expect(summaryToText(viaProvider)).toBe(text);
  });
});
