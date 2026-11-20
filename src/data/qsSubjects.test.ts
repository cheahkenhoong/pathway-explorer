import { describe, expect, it } from 'vitest';
import { QS_SUBJECTS, rankLowerBound, subjectRanking } from './qsSubjects';
import fields from '../pathway-data/fields.json';
import myUniversities from '../pathway-data/universities.json';
import ukUniversities from '../pathway-data/uk/universities.json';
import auUniversities from '../pathway-data/au/universities.json';

const NAMES = {
  MY: new Set(myUniversities.map((u: { name: string }) => u.name)),
  UK: new Set(ukUniversities.map((u: { name: string }) => u.name)),
  AU: new Set(auUniversities.map((u: { name: string }) => u.name)),
};

describe('QS subject rankings 2026 (hand-collected)', () => {
  it('names only universities that exist in that country (a typo would silently drop a university)', () => {
    for (const s of QS_SUBJECTS) for (const dest of ['MY', 'UK', 'AU'] as const) for (const name of Object.keys(s.ranks[dest])) expect(NAMES[dest].has(name), `${s.id} ${dest} ${name}`).toBe(true);
  });

  it('maps every subject to real app fields', () => {
    for (const s of QS_SUBJECTS) {
      expect(s.fieldIds.length, s.id).toBeGreaterThan(0);
      for (const id of s.fieldIds) expect(fields.some((f) => f.id === id), `${s.id} ${id}`).toBe(true);
    }
  });

  it('every rank parses as a number or a band', () => {
    for (const s of QS_SUBJECTS) for (const dest of ['MY', 'UK', 'AU'] as const) for (const r of Object.values(s.ranks[dest])) expect(Number.isNaN(rankLowerBound(r)), `${s.id} ${r}`).toBe(false);
  });

  it('orders a country best first, bands by their best position', () => {
    const cs = QS_SUBJECTS.find((s) => s.id === 'computer-science')!;
    const my = subjectRanking(cs, 'MY');
    expect(my[0]).toEqual({ name: 'Universiti Malaya (UM)', rank: '86' });
    expect(my.map((r) => rankLowerBound(r.rank))).toEqual([...my.map((r) => rankLowerBound(r.rank))].sort((a, b) => a - b));
    expect(rankLowerBound('201-250')).toBe(201);
  });
});
