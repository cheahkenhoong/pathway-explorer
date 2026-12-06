/**
 * Field-of-study search: matches what a student types ("coding", "doctor", "hotel") against each field's name, its plain-word
 * aliases (data/fieldSearchAliases.ts) and its area's name, best match first. Pure, so it is easy to test.
 */

export interface SearchableField {
  id: string;
  name: string;
  /** The area the field sits under (e.g. "Computing & Data"). */
  groupName: string;
  aliases: readonly string[];
}

export interface FieldMatch {
  fieldId: string;
  name: string;
  groupName: string;
  /** The alias that matched, when the field's own name did not: shown as "matches 'coding'". */
  matchedOn: string | null;
  score: number;
}

export const MIN_QUERY_LENGTH = 2;
export const MAX_RESULTS = 8;

/** Lowercase, accents and punctuation removed, spaces collapsed: "Early-Childhood  Ed." -> "early childhood ed". */
export function normalise(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const ACRONYM_SKIP = new Set(['and', 'of', 'the', 'for', 'in', 'to']);

/** The initials of a multi-word phrase, ignoring small joining words: "Artificial Intelligence" -> "ai", "Early Childhood Education" -> "ece". Single words give "". */
export function acronymOf(text: string): string {
  const words = normalise(text)
    .split(' ')
    .filter((w) => w && !ACRONYM_SKIP.has(w));
  return words.length < 2 ? '' : words.map((w) => w[0]).join('');
}

/** How well one piece of text matches the query tokens: 0 for no match, else higher for a closer match. */
export function scoreText(text: string, query: string, tokens: readonly string[]): number {
  if (text === query) return 100;
  if (text.startsWith(query)) return 80;
  const words = text.split(' ');
  // Every typed word must begin some word of the text ("comp sci" -> "computer science").
  if (tokens.every((t) => words.some((w) => w.startsWith(t)))) return 60;
  if (query.length >= 3 && text.includes(query)) return 40;
  return 0;
}

/** True once the typed text is long enough to search: the Add next stage menu then shows the suggestions in place of its normal lists. */
export const isFieldSearch = (query: string): boolean => query.trim().length >= MIN_QUERY_LENGTH;

export function searchFields(rawQuery: string, fields: readonly SearchableField[], limit = MAX_RESULTS): FieldMatch[] {
  const query = normalise(rawQuery);
  if (query.length < MIN_QUERY_LENGTH) return [];
  const tokens = query.split(' ');
  const out: FieldMatch[] = [];
  for (const field of fields) {
    const nameScore = scoreText(normalise(field.name), query, tokens);
    let best = nameScore;
    let matchedOn: string | null = null;
    for (const alias of field.aliases) {
      const s = scoreText(normalise(alias), query, tokens) - 2; // a name match edges out an alias match
      if (s > best) {
        best = s;
        matchedOn = alias;
      }
    }
    // A typed acronym matches the initials of the field's name ("AI", "CS", "MLS") or of a multi-word alias ("ML", "HR").
    const typed = query.replace(/ /g, '');
    if (typed.length >= MIN_QUERY_LENGTH) {
      if (acronymOf(field.name) === typed && 90 > best) {
        best = 90;
        matchedOn = typed.toUpperCase();
      }
      for (const alias of field.aliases) {
        if (acronymOf(alias) === typed && 88 > best) {
          best = 88;
          matchedOn = alias;
        }
      }
    }
    // The area's name only gets a field in as a weaker match ("computing" lists every computing field).
    const groupScore = scoreText(normalise(field.groupName), query, tokens) - 25;
    if (groupScore > best) {
      best = groupScore;
      matchedOn = null;
    }
    if (best <= 0) continue;
    out.push({ fieldId: field.id, name: field.name, groupName: field.groupName, matchedOn: nameScore >= best ? null : matchedOn, score: best });
  }
  return out.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)).slice(0, limit);
}
