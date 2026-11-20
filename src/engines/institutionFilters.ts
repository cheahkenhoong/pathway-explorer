/**
 * Pure sort/filter logic for the "Where this is offered" institution list — framework-free, no
 * GraphNode/StepOption/React dependency (SPEC.md's engines convention), operating on a flat
 * `InstitutionListItem` shape that graph/institutionInfo.ts resolves from the real graph +
 * pathway-data. Kept separate from that resolution step so the sort/filter rules themselves are
 * directly unit-testable without building a pathway/graph fixture for every test.
 */
import type { CampusLocation } from './types';

export interface InstitutionListItem {
  /** Stable id for this row — the institution GraphNode's id (React key, matching back to the
   * original StepOption in the UI layer). */
  key: string;
  name: string;
  /** Effective (credit-transfer-prorated) fixed cost in RM for this specific offering — the same
   * figure already shown per row in the picker today. `null` when this offering has no cost data
   * at all; such rows are pushed to the end of any fee-based sort, never treated as free/cheapest. */
  costMYR: number | null;
  campuses: CampusLocation[];
  qsRank: number | null;
  qsRankDisplay: string | null;
  /** UK only — always null for MY/AU institutions (Guardian is a UK national ranking). */
  guardianRank: number | null;
  /** SIMULATED — see demoSubjectRankings.json's disclaimer. Resolved for whichever field the
   * current programme card is; null if unranked (including simply not offering that field). */
  subjectRank: number | null;
  isPublic: boolean;
  isPrivate: boolean;
  isGo8: boolean;
  isRussellGroup: boolean;
  isResearchUniversity: boolean;
}

/** The list with each row's `costMYR` replaced by its NET fee (after the scholarship for the results entered) where one is known,
 * so fee sorting and the Budget band follow the figure the student sees; rows with no net fee keep their gross cost. */
export function withNetCosts(items: InstitutionListItem[], netByKey: ReadonlyMap<string, number>): InstitutionListItem[] {
  return items.map((item) => {
    const net = netByKey.get(item.key);
    return net === undefined ? item : { ...item, costMYR: net };
  });
}

export type InstitutionSortKey = 'fee_asc' | 'fee_desc' | 'name_asc' | 'qs_rank' | 'guardian_rank' | 'subject_rank';

export type InstitutionTypeFilter =
  | 'any'
  | 'public'
  | 'private'
  | 'go8'
  | 'russell_group'
  | 'research_university';

export type BudgetBand = 'any' | 'budget' | 'mid' | 'premium';

export interface InstitutionFilters {
  /** Case-insensitive substring match against the institution name, e.g. "sunway" matches
   * "Sunway University". Empty string means no name filter. */
  query: string;
  budgetBand: BudgetBand;
  type: InstitutionTypeFilter;
  state: string | null;
  city: string | null;
  /** QS World 2026 rank must be <= this (band ranks compare on their lower bound). */
  qsMaxRank: number | null;
  /** UK only — Guardian University Guide 2026 rank must be <= this. */
  guardianMaxRank: number | null;
  subjectMaxRank: number | null;
}

export const DEFAULT_INSTITUTION_FILTERS: InstitutionFilters = {
  query: '',
  budgetBand: 'any',
  type: 'any',
  state: null,
  city: null,
  qsMaxRank: null,
  guardianMaxRank: null,
  subjectMaxRank: null,
};

export function hasActiveFilters(filters: InstitutionFilters): boolean {
  return (
    filters.query.trim() !== '' ||
    filters.budgetBand !== 'any' ||
    filters.type !== 'any' ||
    filters.state !== null ||
    filters.city !== null ||
    filters.qsMaxRank !== null ||
    filters.guardianMaxRank !== null ||
    filters.subjectMaxRank !== null
  );
}

/** Tercile cut points computed from whichever list is CURRENTLY showing — "Budget" is always the
 * cheapest third of this specific list, not a fixed RM amount, since Foundation vs Degree vs
 * UK/AU fees differ by an order of magnitude and a fixed band would be meaningless on most cards.
 * Returns null when nothing in the list has a known cost (nothing to band). */
export function computeBudgetBandCutoffs(items: InstitutionListItem[]): { low: number; high: number } | null {
  const costs = items
    .map((i) => i.costMYR)
    .filter((c): c is number => c !== null)
    .sort((a, b) => a - b);
  if (costs.length === 0) return null;
  const low = costs[Math.floor(costs.length / 3)] ?? costs[costs.length - 1];
  const high = costs[Math.floor((costs.length * 2) / 3)] ?? costs[costs.length - 1];
  return { low, high };
}

function matchesBudgetBand(
  item: InstitutionListItem,
  band: BudgetBand,
  cutoffs: { low: number; high: number } | null,
): boolean {
  if (band === 'any') return true;
  if (item.costMYR === null || cutoffs === null) return false;
  if (band === 'budget') return item.costMYR < cutoffs.low;
  if (band === 'mid') return item.costMYR >= cutoffs.low && item.costMYR < cutoffs.high;
  return item.costMYR >= cutoffs.high;
}

function matchesType(item: InstitutionListItem, type: InstitutionTypeFilter): boolean {
  switch (type) {
    case 'any':
      return true;
    case 'public':
      return item.isPublic;
    case 'private':
      return item.isPrivate;
    case 'go8':
      return item.isGo8;
    case 'russell_group':
      return item.isRussellGroup;
    case 'research_university':
      return item.isResearchUniversity;
  }
}

/** The "scholarships to qualify for" figure for the institutions that survive the filters. The node-level
 * figure counts the private (scholarship-bearing) institutions offering it, so it can be recounted for the
 * visible ones; any other figure (a fixed hand-entered count, or none) is left exactly as it is. */
export function scholarshipCountFor(
  nodeCount: number | undefined,
  all: readonly InstitutionListItem[],
  visible: readonly InstitutionListItem[],
): { shown: number; total: number } | null {
  if (nodeCount === undefined) return null;
  const privateTotal = all.filter((i) => !i.isPublic).length;
  if (nodeCount === 0 || nodeCount !== privateTotal) return { shown: nodeCount, total: nodeCount };
  return { shown: visible.filter((i) => !i.isPublic).length, total: nodeCount };
}

export function filterInstitutionItems(
  items: InstitutionListItem[],
  filters: InstitutionFilters,
): InstitutionListItem[] {
  const cutoffs = filters.budgetBand === 'any' ? null : computeBudgetBandCutoffs(items);
  const query = filters.query.trim().toLowerCase();
  return items.filter((item) => {
    if (query !== '' && !item.name.toLowerCase().includes(query)) return false;
    if (!matchesBudgetBand(item, filters.budgetBand, cutoffs)) return false;
    if (!matchesType(item, filters.type)) return false;
    if (filters.state && !item.campuses.some((c) => c.state === filters.state)) return false;
    if (filters.city && !item.campuses.some((c) => c.city === filters.city)) return false;
    if (filters.qsMaxRank !== null && (item.qsRank === null || item.qsRank > filters.qsMaxRank)) return false;
    if (filters.guardianMaxRank !== null && (item.guardianRank === null || item.guardianRank > filters.guardianMaxRank)) {
      return false;
    }
    if (filters.subjectMaxRank !== null && (item.subjectRank === null || item.subjectRank > filters.subjectMaxRank)) {
      return false;
    }
    return true;
  });
}

/** Unknown cost/rank always sorts to the end, in EITHER direction — an institution with no data
 * for the active sort key never "wins" by accident (e.g. showing up first under "most expensive"
 * just because its cost is missing). */
export function sortInstitutionItems(items: InstitutionListItem[], key: InstitutionSortKey): InstitutionListItem[] {
  const sorted = [...items];
  switch (key) {
    case 'fee_asc':
      sorted.sort((a, b) => (a.costMYR ?? Infinity) - (b.costMYR ?? Infinity));
      break;
    case 'fee_desc':
      sorted.sort((a, b) => {
        if (a.costMYR === null && b.costMYR === null) return 0;
        if (a.costMYR === null) return 1;
        if (b.costMYR === null) return -1;
        return b.costMYR - a.costMYR;
      });
      break;
    case 'name_asc':
      sorted.sort((a, b) => a.name.localeCompare(b.name));
      break;
    case 'qs_rank':
      sorted.sort((a, b) => (a.qsRank ?? Infinity) - (b.qsRank ?? Infinity));
      break;
    case 'guardian_rank':
      sorted.sort((a, b) => (a.guardianRank ?? Infinity) - (b.guardianRank ?? Infinity));
      break;
    case 'subject_rank':
      sorted.sort((a, b) => (a.subjectRank ?? Infinity) - (b.subjectRank ?? Infinity));
      break;
  }
  return sorted;
}

/** Every distinct state/nation across the current list's campuses, alphabetical — feeds the
 * Filters panel's state dropdown, so it only ever offers choices that exist in this list. */
export function distinctStates(items: InstitutionListItem[]): string[] {
  return Array.from(new Set(items.flatMap((i) => i.campuses.map((c) => c.state)))).sort();
}

/** Cities within `state` across the current list — null `state` returns every city regardless of
 * state (used before a state has been picked). */
export function distinctCities(items: InstitutionListItem[], state: string | null): string[] {
  const cities = items.flatMap((i) => i.campuses.filter((c) => state === null || c.state === state).map((c) => c.city));
  return Array.from(new Set(cities)).sort();
}
