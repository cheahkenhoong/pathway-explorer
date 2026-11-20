import { describe, expect, it } from 'vitest';
import type { InstitutionListItem } from './institutionFilters';
import {
  DEFAULT_INSTITUTION_FILTERS,
  computeBudgetBandCutoffs,
  distinctCities,
  distinctStates,
  filterInstitutionItems,
  hasActiveFilters,
  scholarshipCountFor,
  sortInstitutionItems,
} from './institutionFilters';

function item(overrides: Partial<InstitutionListItem> & { key: string; name: string }): InstitutionListItem {
  return {
    costMYR: null,
    campuses: [],
    qsRank: null,
    qsRankDisplay: null,
    guardianRank: null,
    subjectRank: null,
    isPublic: false,
    isPrivate: false,
    isGo8: false,
    isRussellGroup: false,
    isResearchUniversity: false,
    ...overrides,
  };
}

const cheap = item({ key: 'a', name: 'Cheap Uni', costMYR: 10_000, isPublic: true });
const mid = item({ key: 'b', name: 'Mid Uni', costMYR: 50_000, isPrivate: true, campuses: [{ state: 'Selangor', city: 'Shah Alam' }] });
const expensive = item({
  key: 'c',
  name: 'Expensive Uni',
  costMYR: 90_000,
  isPrivate: true,
  campuses: [{ state: 'Kuala Lumpur', city: 'Kuala Lumpur' }],
  qsRank: 120,
  qsRankDisplay: '120',
  guardianRank: 15,
  subjectRank: 30,
});
const unknownCost = item({ key: 'd', name: 'Unknown Cost Uni', costMYR: null });

const items = [cheap, mid, expensive, unknownCost];

describe('sortInstitutionItems', () => {
  it('sorts fee_asc with unknown cost last', () => {
    const sorted = sortInstitutionItems(items, 'fee_asc');
    expect(sorted.map((i) => i.key)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('sorts fee_desc with unknown cost last (never first by accident)', () => {
    const sorted = sortInstitutionItems(items, 'fee_desc');
    expect(sorted.map((i) => i.key)).toEqual(['c', 'b', 'a', 'd']);
  });

  it('sorts name_asc alphabetically', () => {
    const sorted = sortInstitutionItems(items, 'name_asc');
    expect(sorted.map((i) => i.key)).toEqual(['a', 'c', 'b', 'd']);
  });

  it('sorts qs_rank with unranked items last', () => {
    const sorted = sortInstitutionItems(items, 'qs_rank');
    expect(sorted[0].key).toBe('c');
    expect(sorted.slice(1).map((i) => i.key).sort()).toEqual(['a', 'b', 'd'].sort());
  });

  it('sorts guardian_rank with unranked items last', () => {
    const sorted = sortInstitutionItems(items, 'guardian_rank');
    expect(sorted[0].key).toBe('c');
  });

  it('sorts subject_rank with unranked items last', () => {
    const sorted = sortInstitutionItems(items, 'subject_rank');
    expect(sorted[0].key).toBe('c');
  });

  it('does not mutate the input array', () => {
    const copy = [...items];
    sortInstitutionItems(items, 'fee_desc');
    expect(items).toEqual(copy);
  });
});

describe('computeBudgetBandCutoffs', () => {
  it('returns null when nothing has a known cost', () => {
    expect(computeBudgetBandCutoffs([unknownCost])).toBeNull();
  });

  it('computes tercile cutoffs from known costs only', () => {
    const cutoffs = computeBudgetBandCutoffs(items);
    expect(cutoffs).not.toBeNull();
    expect(cutoffs!.low).toBeLessThanOrEqual(cutoffs!.high);
  });
});

describe('filterInstitutionItems', () => {
  it('any filters return everything unchanged', () => {
    expect(filterInstitutionItems(items, DEFAULT_INSTITUTION_FILTERS)).toEqual(items);
  });

  it('budget band excludes items with unknown cost', () => {
    const result = filterInstitutionItems(items, { ...DEFAULT_INSTITUTION_FILTERS, budgetBand: 'budget' });
    expect(result.some((i) => i.key === 'd')).toBe(false);
  });

  it('type=public matches only isPublic items', () => {
    const result = filterInstitutionItems(items, { ...DEFAULT_INSTITUTION_FILTERS, type: 'public' });
    expect(result.map((i) => i.key)).toEqual(['a']);
  });

  it('type=private matches only isPrivate items', () => {
    const result = filterInstitutionItems(items, { ...DEFAULT_INSTITUTION_FILTERS, type: 'private' });
    expect(result.map((i) => i.key).sort()).toEqual(['b', 'c']);
  });

  it('state filter matches items with a campus in that state', () => {
    const result = filterInstitutionItems(items, { ...DEFAULT_INSTITUTION_FILTERS, state: 'Selangor' });
    expect(result.map((i) => i.key)).toEqual(['b']);
  });

  it('city filter matches items with a campus in that city', () => {
    const result = filterInstitutionItems(items, { ...DEFAULT_INSTITUTION_FILTERS, city: 'Kuala Lumpur' });
    expect(result.map((i) => i.key)).toEqual(['c']);
  });

  it('qsMaxRank excludes unranked items and items ranked worse than the cutoff', () => {
    const result = filterInstitutionItems(items, { ...DEFAULT_INSTITUTION_FILTERS, qsMaxRank: 200 });
    expect(result.map((i) => i.key)).toEqual(['c']);
  });

  it('guardianMaxRank excludes unranked items and items ranked worse than the cutoff', () => {
    const result = filterInstitutionItems(items, { ...DEFAULT_INSTITUTION_FILTERS, guardianMaxRank: 20 });
    expect(result.map((i) => i.key)).toEqual(['c']);
  });

  it('subjectMaxRank excludes unranked items and items ranked worse than the cutoff', () => {
    const result = filterInstitutionItems(items, { ...DEFAULT_INSTITUTION_FILTERS, subjectMaxRank: 50 });
    expect(result.map((i) => i.key)).toEqual(['c']);
  });

  it('combines multiple active filters with AND semantics', () => {
    const result = filterInstitutionItems(items, { ...DEFAULT_INSTITUTION_FILTERS, type: 'private', budgetBand: 'premium' });
    expect(result.map((i) => i.key)).toEqual(['c']);
  });

  it('query matches a case-insensitive substring of the name', () => {
    const result = filterInstitutionItems(items, { ...DEFAULT_INSTITUTION_FILTERS, query: 'cheap' });
    expect(result.map((i) => i.key)).toEqual(['a']);
  });

  it('query matches multiple institutions sharing a substring', () => {
    const result = filterInstitutionItems(items, { ...DEFAULT_INSTITUTION_FILTERS, query: 'uni' });
    expect(result.map((i) => i.key).sort()).toEqual(['a', 'b', 'c', 'd']);
  });

  it('query trims whitespace and ignores an empty/blank query', () => {
    const result = filterInstitutionItems(items, { ...DEFAULT_INSTITUTION_FILTERS, query: '  ' });
    expect(result).toEqual(items);
  });

  it('query with no match returns an empty list', () => {
    const result = filterInstitutionItems(items, { ...DEFAULT_INSTITUTION_FILTERS, query: 'nonexistent' });
    expect(result).toEqual([]);
  });
});

describe('hasActiveFilters', () => {
  it('is false for the default filters', () => {
    expect(hasActiveFilters(DEFAULT_INSTITUTION_FILTERS)).toBe(false);
  });

  it('is true when any single field diverges from default', () => {
    expect(hasActiveFilters({ ...DEFAULT_INSTITUTION_FILTERS, type: 'public' })).toBe(true);
    expect(hasActiveFilters({ ...DEFAULT_INSTITUTION_FILTERS, state: 'Selangor' })).toBe(true);
    expect(hasActiveFilters({ ...DEFAULT_INSTITUTION_FILTERS, qsMaxRank: 100 })).toBe(true);
    expect(hasActiveFilters({ ...DEFAULT_INSTITUTION_FILTERS, query: 'sunway' })).toBe(true);
  });

  it('is false for a blank/whitespace-only query', () => {
    expect(hasActiveFilters({ ...DEFAULT_INSTITUTION_FILTERS, query: '   ' })).toBe(false);
  });
});

describe('distinctStates / distinctCities', () => {
  it('lists every distinct state across all campuses, alphabetically', () => {
    expect(distinctStates(items)).toEqual(['Kuala Lumpur', 'Selangor']);
  });

  it('lists every city when state is null', () => {
    expect(distinctCities(items, null)).toEqual(['Kuala Lumpur', 'Shah Alam']);
  });

  it('restricts cities to the given state', () => {
    expect(distinctCities(items, 'Selangor')).toEqual(['Shah Alam']);
  });
});

describe('scholarshipCountFor', () => {
  // items: cheap is public; mid, expensive and unknownCost are not => 3 scholarship-bearing.
  it('recounts the scholarship-bearing institutions that survive the filters', () => {
    expect(scholarshipCountFor(3, items, items)).toEqual({ shown: 3, total: 3 });
    expect(scholarshipCountFor(3, items, [cheap, mid])).toEqual({ shown: 1, total: 3 });
    expect(scholarshipCountFor(3, items, [cheap])).toEqual({ shown: 0, total: 3 });
  });

  it('leaves a figure that is not the private-institution count untouched', () => {
    expect(scholarshipCountFor(1, items, [cheap])).toEqual({ shown: 1, total: 1 });
    expect(scholarshipCountFor(0, items, [cheap])).toEqual({ shown: 0, total: 0 });
  });

  it('shows nothing when the node has no figure', () => {
    expect(scholarshipCountFor(undefined, items, items)).toBeNull();
  });
});
