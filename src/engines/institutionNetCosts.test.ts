import { describe, expect, it } from 'vitest';
import { DEFAULT_INSTITUTION_FILTERS, filterInstitutionItems, sortInstitutionItems, withNetCosts } from './institutionFilters';
import type { InstitutionListItem } from './institutionFilters';

const item = (key: string, costMYR: number | null): InstitutionListItem => ({
  key, name: key, costMYR, campuses: [], qsRank: null, qsRankDisplay: null, guardianRank: null, subjectRank: null,
  isPublic: false, isPrivate: true, isGo8: false, isRussellGroup: false, isResearchUniversity: false,
});

describe('withNetCosts', () => {
  it('lets a pricier university with a bigger waiver sort first on net fee, and keeps gross where there is no net', () => {
    const items = [item('cheap-sticker', 22000), item('premium', 30000), item('no-scholarship', 25000)];
    const net = new Map([['premium', 15000]]); // 50% waiver
    const sorted = sortInstitutionItems(filterInstitutionItems(withNetCosts(items, net), DEFAULT_INSTITUTION_FILTERS), 'fee_asc');
    expect(sorted.map((i) => i.key)).toEqual(['premium', 'cheap-sticker', 'no-scholarship']);
    expect(sorted.find((i) => i.key === 'no-scholarship')!.costMYR).toBe(25000);
  });
});
