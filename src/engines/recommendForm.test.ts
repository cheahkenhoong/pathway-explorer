import { describe, expect, it } from 'vitest';
import {
  EMPTY_FORM,
  MAX_PRIORITIES,
  entrySummary,
  formProblems,
  needsHome,
  sanitizeForm,
  toProfile,
  togglePriority,
  tierRangeHints,
} from './recommendForm';
import type { RecommendForm } from './recommendForm';
import { DEFAULT_PREFS } from './recommendTypes';
import type { EntryLabel, RecommendCandidate } from './recommendTypes';

const form = (over: Partial<RecommendForm> = {}): RecommendForm => ({ ...EMPTY_FORM, ...over });

function cand(id: string, over: Partial<RecommendCandidate> = {}, label: EntryLabel = 'comfortable'): RecommendCandidate {
  return {
    id,
    fieldId: 'compsci',
    dest: 'MY',
    groupKey: `MY:${id}`,
    finalUniId: id,
    finalUniName: id,
    pathway: 'Foundation + Degree',
    intent: 'local',
    stages: [],
    grossMYR: 100000,
    netMYR: null,
    waiverPct: null,
    tier: 'standard',
    entry: { label, minMarginSteps: 2, checks: [], caveats: [], basis: 'sourced' },
    totalYears: 4,
    chain: [],
    dataFlags: [],
    ...over,
  };
}

describe('sanitizeForm', () => {
  it('drops tiers and overseas campus countries for destinations that are not selected', () => {
    const f = sanitizeForm(
      form({
        groupId: 'computing',
        dests: ['MY', 'UK'],
        tierByDest: { MY: 'value', AU: 'premium', UK: 'standard' },
        prefs: { ...DEFAULT_PREFS, abroadCountries: ['AU', 'UK'] },
      }),
    );
    expect(f.tierByDest).toEqual({ MY: 'value', UK: 'standard' });
    expect(f.prefs.abroadCountries).toEqual(['UK']);
  });

  it('keeps destinations in canonical order and clears the field when the group is cleared', () => {
    expect(sanitizeForm(form({ dests: ['UK', 'MY'] })).dests).toEqual(['MY', 'UK']);
    expect(sanitizeForm(form({ groupId: null, fieldId: 'compsci' })).fieldId).toBeNull();
    expect(sanitizeForm(form({ groupId: 'computing', fieldId: 'compsci' })).fieldId).toBe('compsci');
  });

  it('forgets where-to-start when no overseas destination is chosen', () => {
    const wants = { ...DEFAULT_PREFS, start: 'malaysia' as const };
    expect(sanitizeForm(form({ dests: ['MY'], prefs: wants })).prefs.start).toBe('any');
    expect(sanitizeForm(form({ dests: ['MY', 'UK'], prefs: wants })).prefs.start).toBe('malaysia');
  });

  it('discards preferences and priorities saved by an older version of the form', () => {
    const stale = form({
      prefs: { ...DEFAULT_PREFS, institutionType: 'private', worldQs: 'top20' } as never,
      priorities: ['institutionType', 'worldQs'] as never,
    });
    const f = sanitizeForm(stale);
    expect('institutionType' in f.prefs).toBe(false);
    expect(f.priorities).toEqual(['worldQs']);
  });

  it('drops priorities that are no longer an active preference, de-duplicates, and caps at three', () => {
    const prefs = { ...DEFAULT_PREFS, campusDistance: 'onCampus' as const, worldQs: 'top20' as const, campusType: 'city' as const, subjectQs: 'ranked' as const };
    const f = sanitizeForm(form({ prefs, priorities: ['campusDistance', 'campusDistance', 'intake', 'worldQs', 'campusType', 'subjectQs'] }));
    expect(f.priorities).toEqual(['campusDistance', 'worldQs', 'campusType']);
    expect(f.priorities.length).toBeLessThanOrEqual(MAX_PRIORITIES);
  });
});

describe('togglePriority', () => {
  const prefs = { ...DEFAULT_PREFS, campusDistance: 'onCampus' as const, worldQs: 'top20' as const, campusType: 'city' as const, subjectQs: 'ranked' as const };
  it('adds, removes, and refuses a fourth', () => {
    let f = form({ prefs });
    f = togglePriority(f, 'campusDistance');
    f = togglePriority(f, 'worldQs');
    f = togglePriority(f, 'campusType');
    expect(f.priorities).toHaveLength(3);
    expect(togglePriority(f, 'subjectQs')).toBe(f);
    expect(togglePriority(f, 'worldQs').priorities).toEqual(['campusDistance', 'campusType']);
  });

  it('ignores a preference that is not set', () => {
    expect(togglePriority(form({ prefs }), 'intake').priorities).toEqual([]);
  });
});

describe('needsHome', () => {
  it('is true for every distance bucket measured from home, but not on-campus or no preference', () => {
    expect(needsHome({ ...DEFAULT_PREFS, campusDistance: 'within30' })).toBe(true);
    expect(needsHome({ ...DEFAULT_PREFS, campusDistance: 'outOfState' })).toBe(true);
    expect(needsHome({ ...DEFAULT_PREFS, campusDistance: 'onCampus' })).toBe(false);
    expect(needsHome(DEFAULT_PREFS)).toBe(false);
  });
});

describe('toProfile', () => {
  it('needs a field and resolves the home coordinates', () => {
    expect(toProfile(form(), () => null)).toBeNull();
    const profile = toProfile(form({ fieldId: 'compsci', groupId: 'computing', home: { city: 'Kuala Lumpur', state: 'Kuala Lumpur' } }), () => ({ lat: 3.1, lng: 101.7 }));
    expect(profile?.home).toEqual({ city: 'Kuala Lumpur', state: 'Kuala Lumpur', lat: 3.1, lng: 101.7 });
    expect(toProfile(form({ fieldId: 'compsci', groupId: 'computing' }), () => null)?.home).toBeUndefined();
  });
});

describe('entrySummary', () => {
  it('counts labels for the chosen field and destinations, and flags all-fail', () => {
    const cands = [cand('a'), cand('b', {}, 'just'), cand('c', {}, 'fail'), cand('d', { dest: 'UK' }, 'fail'), cand('e', { fieldId: 'law' })];
    const mine = form({ fieldId: 'compsci', groupId: 'computing', dests: ['MY'] });
    expect(entrySummary(cands, mine)).toEqual({ comfortable: 1, just: 1, fail: 1, total: 3, allFail: false });
    expect(entrySummary(cands, form({ fieldId: 'compsci', groupId: 'computing', dests: ['UK'] })).allFail).toBe(true);
    expect(entrySummary([], mine).allFail).toBe(false);
  });
});

describe('tierRangeHints', () => {
  it('spans gross tuition per destination and tier, ignoring failed routes', () => {
    const cands = [
      cand('a', { grossMYR: 90000, tier: 'value' }),
      cand('b', { grossMYR: 120000, tier: 'value', groupKey: 'MY:b' }),
      cand('c', { grossMYR: 500000, tier: 'value' }, 'fail'),
      cand('d', { dest: 'UK', grossMYR: 400000, tier: 'premium', groupKey: 'UK:d' }),
    ];
    const hints = tierRangeHints(cands, 'compsci');
    expect(hints.MY.value).toEqual({ min: 90000, max: 120000, routes: 2, universities: 2 });
    expect(hints.MY.standard).toBeNull();
    expect(hints.UK.premium?.universities).toBe(1);
  });
});

describe('formProblems', () => {
  const complete = form({
    groupId: 'computing',
    fieldId: 'compsci',
    dests: ['MY'],
    tierByDest: { MY: 'standard' },
    prefs: { ...DEFAULT_PREFS, campusType: 'city', worldQs: 'ranked' },
    priorities: ['campusType', 'worldQs'],
  });
  const ok = { comfortable: 1, just: 0, fail: 0, total: 1, allFail: false };

  it('is empty for a complete form', () => {
    expect(formProblems(complete, ok)).toEqual([]);
  });

  it('lists what is still missing', () => {
    expect(formProblems(EMPTY_FORM, null)).toEqual(['Choose a field of study', 'Choose at least one destination']);
    expect(formProblems(form({ groupId: 'computing' }), null)[0]).toBe('Choose a specialisation');
    expect(formProblems({ ...complete, tierByDest: {} }, ok)).toContain('Choose a budget for Malaysia');
    expect(formProblems({ ...complete, priorities: ['worldQs'] }, ok)).toContain('Pick your top 2 priorities (1 of 2)');
    expect(formProblems({ ...complete, prefs: { ...complete.prefs, campusDistance: 'within30' } }, ok)).toContain('Enter your home location (needed for campus distance)');
    expect(formProblems(complete, { ...ok, allFail: true })).toContain('None of the options match your results yet');
  });

  it('needs no priorities when no preference is set', () => {
    expect(formProblems({ ...complete, prefs: DEFAULT_PREFS, priorities: [] }, ok)).toEqual([]);
  });
});
