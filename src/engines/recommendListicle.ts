/**
 * Pure helpers for the listicle-style recommendation screens ("Top 10 universities for X",
 * "Malaysian universities with a QS ranking"). Unlike the personalised Report these apply no
 * preferences, budget or eligibility filtering: every route stays visible with its own entry
 * label, and universities are ordered by QS World rank.
 */
import type { RankEnv, RankedRoute, RecommendCandidate, UniInfo } from './recommendTypes';

export interface ListEntry {
  uniId: string;
  uniName: string;
  info: UniInfo | undefined;
  /** Best route first. */
  routes: RankedRoute[];
}

/** QS World rank ascending, unranked last, then name. */
export function compareByQs(a: { uniName: string; info?: UniInfo }, b: { uniName: string; info?: UniInfo }): number {
  const ar = a.info?.qsWorld ?? Infinity;
  const br = b.info?.qsWorld ?? Infinity;
  if (ar !== br) return ar < br ? -1 : 1;
  return a.uniName < b.uniName ? -1 : a.uniName > b.uniName ? 1 : 0;
}

/** Groups the field's candidates by graduating university, keeping every route (failed entry
 * included), cheapest route first, and orders universities by QS World rank. */
/** `fieldIds` is one field, several, or null for every field (the "All" view). */
export function listByUniversity(candidates: readonly RecommendCandidate[], env: RankEnv, fieldIds: string | readonly string[] | null): ListEntry[] {
  const wanted = fieldIds === null ? null : new Set(typeof fieldIds === 'string' ? [fieldIds] : fieldIds);
  const groups = new Map<string, RankedRoute[]>();
  for (const candidate of candidates) {
    if (wanted && !wanted.has(candidate.fieldId)) continue;
    const route: RankedRoute = { candidate, conditions: [], priorityMet: [], otherMet: 0 };
    const list = groups.get(candidate.finalUniId);
    if (list) list.push(route);
    else groups.set(candidate.finalUniId, [route]);
  }
  const entries: ListEntry[] = [];
  for (const [uniId, routes] of groups) {
    routes.sort((a, b) => a.candidate.grossMYR - b.candidate.grossMYR || a.candidate.totalYears - b.candidate.totalYears || (a.candidate.id < b.candidate.id ? -1 : 1));
    entries.push({ uniId, uniName: routes[0].candidate.finalUniName, info: env.uni[uniId], routes });
  }
  return entries.sort(compareByQs);
}

/** The first `n` universities of a QS-ordered list, optionally limited to an editorial shortlist. Unranked
 * universities already sort last (by name), so they only fill a list with fewer than `n` ranked ones. */
export function topEntries(entries: readonly ListEntry[], n: number, uniIds?: readonly string[]): ListEntry[] {
  return (uniIds ? entries.filter((e) => uniIds.includes(e.uniId)) : entries).slice(0, n);
}
