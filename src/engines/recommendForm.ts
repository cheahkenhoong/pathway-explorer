/**
 * Pure state helpers for the Recommend Pathways Input Dashboard: the form's shape, the invariants
 * that keep it consistent (e.g. a priority must be a preference the student actually set), the
 * conversion into the ranking engine's RecommendProfile, and the summaries the dashboard shows
 * while it is being filled in.
 */
import type {
  BudgetTier,
  ConditionKey,
  Dest,
  PrefValues,
  RecommendCandidate,
  RecommendProfile,
} from './recommendTypes';
import { BUDGET_TIERS, DEFAULT_PREFS, DESTS } from './recommendTypes';
import { activePrefKeys, isPrefActive } from './recommendRanking';

export const MAX_PRIORITIES = 3;

export interface RecommendForm {
  /** FOS group id (see data/recommendPlaceholders.ts FOS_GROUPS). */
  groupId: string | null;
  /** The chosen specialisation = an existing app field id. Both are mandatory. */
  fieldId: string | null;
  dests: Dest[];
  tierByDest: Partial<Record<Dest, BudgetTier>>;
  prefs: PrefValues;
  /** Up to MAX_PRIORITIES, equally weighted, each one a preference that is actually set. */
  priorities: ConditionKey[];
  home: { city: string; state: string } | null;
}

export const EMPTY_FORM: RecommendForm = {
  groupId: null,
  fieldId: null,
  dests: [],
  tierByDest: {},
  prefs: DEFAULT_PREFS,
  priorities: [],
  home: null,
};

/** Re-establishes the form's invariants after any edit; always returns a new object. */
export function sanitizeForm(f: RecommendForm): RecommendForm {
  const dests = DESTS.filter((d) => f.dests.includes(d));
  const tierByDest: RecommendForm['tierByDest'] = {};
  for (const d of dests) {
    const t = f.tierByDest[d];
    if (t && BUDGET_TIERS.includes(t)) tierByDest[d] = t;
  }
  const known = Object.fromEntries(Object.keys(DEFAULT_PREFS).map((k) => [k, (f.prefs as unknown as Record<string, unknown>)[k] ?? DEFAULT_PREFS[k as keyof PrefValues]]));
  const prefs: PrefValues = {
    ...(known as unknown as PrefValues),
    // An overseas campus preference only makes sense for a destination the student picked.
    abroadCountries: f.prefs.abroadCountries.filter((c) => dests.includes(c)),
    // Where to start only means something when an overseas destination is chosen.
    start: dests.some((d) => d !== 'MY') ? ((known as unknown as PrefValues).start ?? 'any') : 'any',
  };
  const priorities = [...new Set(f.priorities)].filter((k) => isPrefActive(k, prefs)).slice(0, MAX_PRIORITIES);
  const hasGroup = f.groupId !== null;
  return {
    groupId: f.groupId,
    fieldId: hasGroup ? f.fieldId : null,
    dests,
    tierByDest,
    prefs,
    priorities,
    home: f.home,
  };
}

export function toggleInList<T>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

/** Adds or removes a priority; ignored when adding would exceed the limit. */
export function togglePriority(f: RecommendForm, key: ConditionKey): RecommendForm {
  if (f.priorities.includes(key)) return sanitizeForm({ ...f, priorities: f.priorities.filter((k) => k !== key) });
  if (f.priorities.length >= MAX_PRIORITIES) return f;
  return sanitizeForm({ ...f, priorities: [...f.priorities, key] });
}

/** Distance buckets other than "on campus" are measured from the student's home. */
export function needsHome(prefs: PrefValues): boolean {
  return prefs.campusDistance === 'within30' || prefs.campusDistance === 'over30SameState' || prefs.campusDistance === 'outOfState';
}

export function toProfile(f: RecommendForm, coords: (city: string, state: string) => { lat: number; lng: number } | null): RecommendProfile | null {
  if (!f.fieldId) return null;
  const home = f.home ? { ...f.home, lat: coords(f.home.city, f.home.state)?.lat ?? null, lng: coords(f.home.city, f.home.state)?.lng ?? null } : undefined;
  return {
    fieldId: f.fieldId,
    dests: f.dests,
    tierByDest: f.tierByDest,
    prefs: f.prefs,
    priorities: f.priorities,
    home,
  };
}

export interface EntrySummary {
  comfortable: number;
  just: number;
  fail: number;
  total: number;
  /** Every route for the chosen field + destinations fails — the Report must stay blocked. */
  allFail: boolean;
}

/** How the student's results match the chosen field's routes (all selected destinations). */
export function entrySummary(candidates: readonly RecommendCandidate[], f: RecommendForm): EntrySummary {
  const own = candidates.filter((c) => c.fieldId === f.fieldId && (f.dests.length === 0 || f.dests.includes(c.dest)));
  const count = (label: string) => own.filter((c) => c.entry.label === label).length;
  return {
    comfortable: count('comfortable'),
    just: count('just'),
    fail: count('fail'),
    total: own.length,
    allFail: own.length > 0 && own.every((c) => c.entry.label === 'fail'),
  };
}

export interface TierHint {
  min: number;
  max: number;
  routes: number;
  universities: number;
}

/** Typical gross-tuition span of the routes the student could actually take, per destination and
 * budget tier — shown next to the tier choice so "Value / Standard / Premium" has real numbers. */
export function tierRangeHints(candidates: readonly RecommendCandidate[], fieldId: string | null): Record<Dest, Record<BudgetTier, TierHint | null>> {
  const out = {} as Record<Dest, Record<BudgetTier, TierHint | null>>;
  for (const d of DESTS) out[d] = { value: null, standard: null, premium: null };
  const groups: Record<string, Set<string>> = {};
  for (const c of candidates) {
    if (c.fieldId !== fieldId || c.entry.label === 'fail' || !c.tier) continue;
    const cell = out[c.dest][c.tier];
    const key = `${c.dest}:${c.tier}`;
    (groups[key] ??= new Set()).add(c.groupKey);
    out[c.dest][c.tier] = cell
      ? { min: Math.min(cell.min, c.grossMYR), max: Math.max(cell.max, c.grossMYR), routes: cell.routes + 1, universities: 0 }
      : { min: c.grossMYR, max: c.grossMYR, routes: 1, universities: 0 };
  }
  for (const d of DESTS) {
    for (const t of BUDGET_TIERS) {
      const cell = out[d][t];
      if (cell) cell.universities = groups[`${d}:${t}`]?.size ?? 0;
    }
  }
  return out;
}

/** What still blocks "View recommendations" — empty when the form is complete. */
export function formProblems(f: RecommendForm, entry: EntrySummary | null): string[] {
  const problems: string[] = [];
  if (!f.groupId) problems.push('Choose a field of study');
  else if (!f.fieldId) problems.push('Choose a specialisation');
  if (entry?.allFail) problems.push('None of the options match your results yet');
  if (f.dests.length === 0) problems.push('Choose at least one destination');
  for (const d of f.dests) if (!f.tierByDest[d]) problems.push(`Choose a budget for ${d === 'MY' ? 'Malaysia' : d === 'AU' ? 'Australia' : 'the United Kingdom'}`);
  if (needsHome(f.prefs) && !f.home?.city) problems.push('Enter your home location (needed for campus distance)');
  const needed = Math.min(MAX_PRIORITIES, activePrefKeys(f.prefs).length);
  if (f.priorities.length < needed) problems.push(`Pick your top ${needed} priorities (${f.priorities.length} of ${needed})`);
  return problems;
}
