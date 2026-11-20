import { describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { buildIndex } from './traversal';
import { allOfferedFieldIds, buildCandidateIndex, mergeCandidateIndexes } from './recommendCandidates';
import { listByUniversity } from '../engines/recommendListicle';
import { FOS_GROUPS } from '../data/recommendPlaceholders';
import { bestSubjectRanks, rankLowerBound } from '../data/qsSubjects';
import { scopedFieldIds } from '../ui/recommend/fieldScope';

const index = buildIndex(graph);
const SUBJECTS = ['Bahasa Melayu', 'English', 'Sejarah', 'Mathematics', 'Additional Mathematics', 'Physics', 'Chemistry', 'Biology', 'Science', 'Computer Science'];
const input = { index, rootNodeId: 'spm', resultsByLevel: { spm: SUBJECTS.map((subject) => ({ subject, grade: 'A' })) } as never, aggregateResultsByLevel: {} as never };
const fieldIds = allOfferedFieldIds(index, FOS_GROUPS.flatMap((g) => g.fieldIds)).slice(0, 6);
const merged = mergeCandidateIndexes('spm', fieldIds.map((fieldId) => buildCandidateIndex({ ...input, fieldId })));
const env = { uni: merged.uni, now: new Date('2026-10-26') };

describe('all-fields candidates', () => {
  it('merges every field and keeps candidate ids unique, so ticks never collide', () => {
    expect(new Set(merged.candidates.map((c) => c.fieldId))).toEqual(new Set(fieldIds));
    expect(new Set(merged.candidates.map((c) => c.id)).size).toBe(merged.candidates.length);
  });

  it('lists a university once with its routes from every field when no field is chosen', () => {
    const all = listByUniversity(merged.candidates.filter((c) => c.dest === 'MY'), env, null);
    const one = listByUniversity(merged.candidates.filter((c) => c.dest === 'MY'), env, fieldIds[0]);
    expect(all.length).toBeGreaterThanOrEqual(one.length);
    expect(new Set(all.map((e) => e.uniId)).size).toBe(all.length);
    const routeCount = (entries: typeof all) => entries.reduce((n, e) => n + e.routes.length, 0);
    expect(routeCount(all)).toBe(merged.candidates.filter((c) => c.dest === 'MY').length);
    expect(routeCount(all)).toBeGreaterThan(routeCount(one));
  });

  it('narrows to several fields at once', () => {
    const two = listByUniversity(merged.candidates.filter((c) => c.dest === 'MY'), env, fieldIds.slice(0, 2));
    for (const e of two) for (const r of e.routes) expect(fieldIds.slice(0, 2)).toContain(r.candidate.fieldId);
  });
});

describe('field scope', () => {
  const areas = [
    { id: 'a', fieldIds: ['x', 'y'] },
    { id: 'b', fieldIds: ['z'] },
  ];
  it('is everything (null) when nothing is chosen, the area when only an area is, the field when one is', () => {
    expect(scopedFieldIds(areas, null, null)).toBeNull();
    expect(scopedFieldIds(areas, 'a', null)).toEqual(['x', 'y']);
    expect(scopedFieldIds(areas, 'a', 'y')).toEqual(['y']);
    expect(scopedFieldIds(areas, 'missing', null)).toBeNull();
  });
});

describe('bestSubjectRanks', () => {
  it('takes a university\'s best position across the subjects chosen', () => {
    const all = bestSubjectRanks('MY', null);
    const cs = bestSubjectRanks('MY', ['compsci']);
    expect(all.size).toBeGreaterThanOrEqual(cs.size);
    for (const [name, best] of cs) {
      expect(rankLowerBound(all.get(name)!.rank)).toBeLessThanOrEqual(rankLowerBound(best.rank));
    }
  });
});
