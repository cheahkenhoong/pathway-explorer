/**
 * Grade parsing and comparison helpers shared by eligibility.ts and scholarships.ts.
 *
 * The source data expresses thresholds as free-text strings in several different scales
 * (letter-grade counts, 3-letter grade bands, CGPA, IB points, ATAR, percentages). Where a
 * threshold is a range or has alternatives ("AAB / ABB", "BBC-CCC", "6–7A"), we take the most
 * LENIENT reading (the lower bound) — this is a floor/minimum check, not an ambitious target.
 */

const LETTER_GRADE_ORDER = ['G', 'F', 'E', 'D', 'C-', 'C', 'C+', 'B-', 'B', 'B+', 'A-', 'A', 'A+'];

/** SPM/IGCSE letter-grade rank. A* (IGCSE) is treated as equivalent to A+ (SPM). */
export function letterGradeRank(token: string): number {
  const t = token.trim().toUpperCase();
  if (t === 'A*') return LETTER_GRADE_ORDER.indexOf('A+');
  return LETTER_GRADE_ORDER.indexOf(t);
}

/** UEC's real 9-band scale: A1 (Distinction, best) .. F9 (Fail, worst). A2/B3-B6 are Credit,
 * C7-C8 are Pass. */
const UEC_GRADE_ORDER = ['F9', 'C8', 'C7', 'B6', 'B5', 'B4', 'B3', 'A2', 'A1'];

export function uecGradeRank(token: string): number {
  return UEC_GRADE_ORDER.indexOf(token.trim().toUpperCase());
}

/** IB MYP's real per-subject achievement scale: 1 (lowest) .. 7 (highest) — nothing like SPM's
 * letter grades, so it needs its own rank function rather than reusing letterGradeRank. */
const MYP_GRADE_ORDER = ['1', '2', '3', '4', '5', '6', '7'];

export function mypGradeRank(token: string): number {
  return MYP_GRADE_ORDER.indexOf(token.trim());
}

/** A-Level/STPM-style single subject letters, worst to best — deliberately just A-E (no +/-,
 * unlike SPM's LETTER_GRADE_ORDER): a band string like "AAB" or a threshold like "BBB" only ever
 * uses these five. */
const SIMPLE_LETTER_ORDER = ['E', 'D', 'C', 'B', 'A'];

function simpleLetterRank(letter: string): number {
  return SIMPLE_LETTER_ORDER.indexOf(letter.trim().toUpperCase());
}

/** Does a student's 3(+)-letter grade profile (e.g. "AAD", derived by deriveBandFromSubjects)
 * meet an "AAB / ABB / BBC"-style threshold? Real A-Level-style bars list specific ACCEPTED
 * grade PROFILES, not a point total to reach — so both the result and each alternative are
 * sorted best-to-worst and compared position by position (best subject vs. the alternative's
 * best required letter, and so on), passing if ANY listed alternative is met this way.
 *
 * This deliberately replaced a summed-points comparison (bandPoints/parseBandThreshold): that
 * approach let a lopsided profile like "AAD" numerically tie a "BBB" floor (3+3+0 = 2+2+2 = 6
 * points) despite AAD not actually satisfying BBB, ABC, or AAC — a real, reported bug, since a
 * D in one subject should never be masked by A's elsewhere. A dash ("BBC-CCC") is treated the
 * same as a slash-separated alternative, matching how this data has always been read here —
 * not as a numeric range.
 */
export function meetsBandThreshold(resultBand: string, thresholdRaw: string): boolean {
  const resultLetters = [...resultBand.toUpperCase()].filter((c) => SIMPLE_LETTER_ORDER.includes(c));
  if (resultLetters.length === 0) return false;
  const sortedResult = [...resultLetters].sort((a, b) => simpleLetterRank(b) - simpleLetterRank(a));

  const alternatives = thresholdRaw
    .split(/[/\-–]/)
    .map((t) => t.trim())
    .filter(Boolean);

  return alternatives.some((alt) => {
    const altLetters = [...alt.toUpperCase()].filter((c) => SIMPLE_LETTER_ORDER.includes(c));
    if (altLetters.length === 0 || sortedResult.length < altLetters.length) return false;
    const sortedAlt = [...altLetters].sort((a, b) => simpleLetterRank(b) - simpleLetterRank(a));
    return sortedAlt.every((reqLetter, i) => simpleLetterRank(sortedResult[i]) >= simpleLetterRank(reqLetter));
  });
}

/** First number in a string, e.g. "37–39 pts" → 37, "CGPA 3.90+" → 3.9 (always the lenient/lower end). */
export function firstNumber(raw: string): number | null {
  const m = raw.match(/(\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : null;
}

/** Parses a compact count+grade threshold like "9A+", "6–7A", "5×A1" — range takes the lower count. */
export function parseCountGradeThreshold(raw: string): { count: number; gradeToken: string } | null {
  const range = raw.match(/(\d+)\s*[-–]\s*(\d+)\s*[×x]?\s*([A-Za-z*][A-Za-z0-9*+]*)/);
  if (range) return { count: parseInt(range[1], 10), gradeToken: range[3] };
  const single = raw.match(/(\d+)\s*[×x]?\s*([A-Za-z*][A-Za-z0-9*+]*)/);
  if (single) return { count: parseInt(single[1], 10), gradeToken: single[2].split('/')[0] };
  return null;
}

/** Which comparison family a scholarship-ladder scale string implies. */
export type LadderKind = 'cgpa' | 'atar' | 'percent' | 'points' | 'band' | 'count' | 'uec-count';

export function ladderKind(scale: string, qualification: string): LadderKind {
  const s = scale.toLowerCase();
  const q = qualification.toLowerCase();
  if (q.includes('uec')) return 'uec-count';
  if (s.includes('cgpa')) return 'cgpa';
  if (s.includes('atar')) return 'atar';
  if (s.includes('%')) return 'percent';
  if (s.includes('/45') || s.includes('/56') || s.includes('pts')) return 'points';
  if (s.includes('best 3') || s.startsWith('grades')) return 'band';
  return 'count';
}

/** Parses the low end of a waiver range ("75–100%" → 0.75). Returns 0 for "—" or unparsable. */
export function waiverLowFraction(waiver: string): number {
  const m = waiver.match(/(\d+)/);
  return m ? parseInt(m[1], 10) / 100 : 0;
}

/** Does a student's result meet a threshold, given the ladder's comparison family? */
export function meetsThreshold(kind: LadderKind, resultRaw: string, thresholdRaw: string): boolean {
  switch (kind) {
    case 'cgpa':
    case 'atar':
    case 'percent':
    case 'points': {
      const result = firstNumber(resultRaw);
      const threshold = firstNumber(thresholdRaw);
      if (result === null || threshold === null) return false;
      return result >= threshold;
    }
    case 'band':
      return meetsBandThreshold(resultRaw, thresholdRaw);
    case 'count': {
      const result = parseCountGradeThreshold(resultRaw);
      const threshold = parseCountGradeThreshold(thresholdRaw);
      if (!result || !threshold) return false;
      return result.count >= threshold.count && letterGradeRank(result.gradeToken) >= letterGradeRank(threshold.gradeToken);
    }
    case 'uec-count': {
      const result = parseCountGradeThreshold(resultRaw);
      const threshold = parseCountGradeThreshold(thresholdRaw);
      // T2-T4 UEC thresholds are qualitative prose ("A1/A2 spread") with no leading digit —
      // best-effort: treat any non-empty result as meeting a threshold we can't parse, so a
      // UEC result at least reaches "below" rather than silently failing every tier.
      if (!threshold) return resultRaw.trim().length > 0;
      if (!result) return false;
      return result.count >= threshold.count && uecGradeRank(result.gradeToken) >= uecGradeRank(threshold.gradeToken);
    }
    default:
      return false;
  }
}
