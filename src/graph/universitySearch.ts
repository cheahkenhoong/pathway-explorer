import type { GraphIndex } from './traversal';
import { FIELD_CATALOG } from './fieldCatalog';
import { degreeProvidersFor } from './recommendCandidates';
import { MIN_QUERY_LENGTH, acronymOf, normalise, scoreText } from './fieldSearch';
import { DESTS } from '../engines/recommendTypes';
import type { Dest } from '../engines/recommendTypes';
import { UNIVERSITY_SEARCH_ALIASES } from '../data/universitySearchAliases';

/**
 * University search: finds any university or college by its name, the initials of its name or a short name
 * (data/universitySearchAliases.ts), including a college with no degree of its own (only Pre-University, Foundation or Diploma courses).
 * Pure, so it is easy to test.
 */

export interface SearchableUniversity {
  /** The institution's graph node id. */
  id: string;
  name: string;
  dest: Dest;
  aliases: readonly string[];
  /** The fields it teaches as a degree, in the field catalog's order; empty for a college with no degree of its own. */
  fieldIds: string[];
}

export interface UniversityMatch {
  uniId: string;
  name: string;
  dest: Dest;
  fieldCount: number;
  /** The short name that matched, when the university's own name did not. */
  matchedOn: string | null;
  score: number;
}

export const MAX_UNIVERSITY_RESULTS = 5;

/** Every university and college in the graph with the degree fields it teaches. */
export function searchableUniversitiesFor(index: GraphIndex): SearchableUniversity[] {
  const byId = new Map<string, SearchableUniversity>();
  for (const dest of DESTS) {
    for (const field of FIELD_CATALOG) {
      for (const id of degreeProvidersFor(index, dest, field.id)) {
        const node = index.graph.nodes[id];
        if (!node) continue;
        const uni = byId.get(id) ?? { id, name: node.name, dest, aliases: UNIVERSITY_SEARCH_ALIASES[id] ?? [], fieldIds: [] };
        if (!uni.fieldIds.includes(field.id)) uni.fieldIds.push(field.id);
        byId.set(id, uni);
      }
    }
  }
  // Colleges with no degree: anything else in the graph that offers a course.
  const offering = new Set(index.graph.edges.map((e) => e.to));
  for (const node of Object.values(index.graph.nodes)) {
    if (node.type !== 'institution' || byId.has(node.id) || !offering.has(node.id)) continue;
    byId.set(node.id, { id: node.id, name: node.name, dest: node.countryDestination, aliases: UNIVERSITY_SEARCH_ALIASES[node.id] ?? [], fieldIds: [] });
  }
  return [...byId.values()];
}

export function searchUniversities(rawQuery: string, unis: readonly SearchableUniversity[], limit = MAX_UNIVERSITY_RESULTS): UniversityMatch[] {
  const query = normalise(rawQuery);
  if (query.length < MIN_QUERY_LENGTH) return [];
  const tokens = query.split(' ');
  const typed = query.replace(/ /g, '');
  const out: UniversityMatch[] = [];
  for (const u of unis) {
    const nameScore = scoreText(normalise(u.name), query, tokens);
    let best = nameScore;
    let matchedOn: string | null = null;
    for (const alias of u.aliases) {
      const s = scoreText(normalise(alias), query, tokens) - 2;
      if (s > best) {
        best = s;
        matchedOn = alias;
      }
    }
    // The initials of the name ("UCL", "ICL", "LSE"); a short typed word must be the whole acronym, never a loose substring.
    if (typed.length >= 3 && acronymOf(u.name) === typed && 90 > best) {
      best = 90;
      matchedOn = typed.toUpperCase();
    }
    if (best <= 0) continue;
    out.push({ uniId: u.id, name: u.name, dest: u.dest, fieldCount: u.fieldIds.length, matchedOn: nameScore >= best ? null : matchedOn, score: best });
  }
  return out.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)).slice(0, limit);
}
