/**
 * Turns the research workbook's free-text columns (master_rules.json's `prerequisiteSubjects`/
 * `minimumOverall`) into structured, checkable RequirementCondition trees — see
 * researchEvaluator.ts for how the tree is walked against a student's actual results.
 *
 * Never invents a threshold: when the text doesn't match a recognised pattern, both parsers
 * return null (descriptive-only — the real sourced text still displays, just without an
 * auto-computed pass/fail), rather than guessing.
 */
import type { RequirementCondition } from '../engines/researchTypes';
import { capSubjectSlots } from '../engines/subjectLimit';

/** Trailing qualifier phrases ("... where required", "... useful", "... may apply") that turn
 * everything from that point on into a soft aside, not a requirement — truncate the segment
 * there rather than discarding the whole segment (a segment can name real subjects AND end with
 * one of these, e.g. "Mathematics + Biology/Physics/Chemistry ... where required"). */
const SOFT_TAIL_PATTERN = /\b(where required|where applicable|commonly relevant|strongly relevant|may apply|useful)\b.*$/i;
const NO_PREREQUISITE_PATTERN = /no (universal )?(science )?prerequisite/i;
const PORTFOLIO_ASIDE_PATTERN = /\b(portfolio|interview|drawing)\b/i;

/** Real subject vocabulary the app already recognises (data/subjects.ts) plus the handful of
 * generic STEM/arts terms this workbook's prose actually uses ("Science/Technology/Engineering
 * subject", "General Science", "Applied Science", "arts/design subjects"). A parsed term that
 * matches none of these is dropped rather than kept as an unmatchable, permanently-failing
 * subject leaf — vague prose like "language competency" or "food-related subjects" should widen
 * an OR group's other real alternatives, never become a silent, unpassable gate on its own. */
const KNOWN_SUBJECT_KEYWORDS = [
  'biology', 'chemistry', 'physics', 'math', 'science', 'technology', 'engineering', 'english',
  'bahasa', 'accounting', 'economics', 'business', 'art', 'design', 'computer', 'ict', 'general',
  'applied', 'geography', 'history',
];

/** Real subject names/alternatives in this dataset are at most 2-3 words ("General Science",
 * "Additional Mathematics"). A term still standing this long after soft-tail stripping is
 * sentence-length prose that happens to mention a keyword (e.g. Business's "Mathematics and
 * English may be required by specific business standards") — treating it as a single garbled
 * subject leaf would render an unreadable checklist line and, since matchesSubject compares by
 * substring, could pass on accidental containment rather than real intent. Rejecting it here
 * degrades the same way an unrecognised term already does: dropped, not kept as a fake gate. */
const MAX_SUBJECT_TERM_WORDS = 3;

function isRecognisedSubject(term: string): boolean {
  if (term.trim().split(/\s+/).length > MAX_SUBJECT_TERM_WORDS) return false;
  const lower = term.toLowerCase();
  return KNOWN_SUBJECT_KEYWORDS.some((kw) => lower.includes(kw));
}

/** A single "+"-separated term, possibly itself an OR-alternation via "/" or " OR ". Drops
 * unrecognised alternatives; returns null if none of them are recognised subjects. */
function parseTerm(term: string): RequirementCondition | null {
  const alternatives = term
    .split(/\s+OR\s+|\//i)
    .map((s) => s.trim())
    .filter(Boolean)
    .filter(isRecognisedSubject);
  const leaves: RequirementCondition[] = alternatives.map((subject) => ({ kind: 'subject', subject }));
  if (leaves.length === 0) return null;
  return leaves.length > 1 ? { kind: 'or', children: leaves } : leaves[0];
}

/**
 * Parses a "Prerequisite Subjects" cell into an AND/OR tree. Confirmed convention: OR binds to
 * the tail of a "+"-joined list — "Biology + Chemistry + Physics OR Mathematics" means Biology
 * AND Chemistry AND (Physics OR Mathematics), not two independent alternative subject sets.
 * Semicolon-separated segments are each their own hard AND-clause; a trailing soft qualifier
 * within a segment is stripped (not the whole segment discarded), and segments that are wholly
 * about non-academic conditions (portfolio/interview) or say there's no prerequisite are dropped.
 */
export function parseSubjectRequirement(raw: string): RequirementCondition | null {
  if (!raw) return null;
  const segments = raw
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean)
    .filter((s) => !NO_PREREQUISITE_PATTERN.test(s) && !PORTFOLIO_ASIDE_PATTERN.test(s))
    .map((s) => s.replace(SOFT_TAIL_PATTERN, '').trim())
    .filter(Boolean);
  if (segments.length === 0) return null;

  const andTerms: RequirementCondition[] = [];
  for (const segment of segments) {
    const cleaned = segment.replace(/^(strong|relevant|any|a)\s+/i, '');
    const plusTerms = cleaned.split('+').map((t) => t.trim()).filter(Boolean);
    for (const term of plusTerms) {
      const parsed = parseTerm(term);
      if (parsed) andTerms.push(parsed);
    }
  }
  if (andTerms.length === 0) return null;
  // Prototype limit: at most three subjects per requirement (see engines/subjectLimit.ts).
  return capSubjectSlots(andTerms.length === 1 ? andTerms[0] : { kind: 'and', children: andTerms });
}

/** Which aggregate scale a "Minimum Overall/Score" cell should be read on, keyed by the
 * qualifying programme's own real scale (see resultInputKind.ts) — deliberately scale-aware
 * rather than "try every pattern and take the first match": a text mentioning "80%" for an
 * AUSMAT row (which is genuinely ATAR-scored in this app, not percent) should NOT be parsed as
 * an 80% threshold, since that's comparing the student's ATAR against a scale it was never on —
 * exactly the "institution conversion required" case the workbook itself flags. Returning null
 * there is correct, not a parser gap.
 */
export type AggregateScoringKind = 'cgpa' | 'points' | 'percent' | 'band' | 'count' | 'atar';

const CGPA_PATTERN = /CGPA\s*(\d+(?:\.\d+)?)/i;
const POINTS_PATTERN = /(\d+)\s*points?\b/i;
const PERCENT_PATTERN = /(\d+(?:\.\d+)?)\s*%/;
/** An explicit ATAR figure ("ATAR 80", "ATAR of 75", "ATAR ≥ 90") — deliberately requires the
 * word "ATAR" itself, not just a bare number/percent: AUSMAT/SACE rows in the sourced data
 * usually state a plain "80%"-style bar with no ATAR keyword attached (the workbook's own
 * "institution conversion required" case), and this app captures AUSMAT/SACE natively as ATAR —
 * so a bare percent must NOT be read as an ATAR threshold. Returning null there is correct, not
 * a parser gap; the check simply stays descriptive-only until a source states a real ATAR bar. */
const ATAR_PATTERN = /ATAR\s*(?:of|at least|[≥≤:])?\s*(\d+(?:\.\d+)?)/i;
/** A run of 2-4 letters from A-E (a grade band like "BBB", "ABC"), optionally repeated with
 * "/" or "-" between alternatives ("BBB / ABC / AAC", "BBC-CCC") — reuses grades.ts's own
 * parseBandThreshold for the actual threshold math (it already takes the most lenient
 * alternative), this just recognises whether the text contains one at all. */
const BAND_PATTERN = /\b[A-E]{2,4}(?:\s*[/\-–]\s*[A-E]{2,4})*\b/;
/** "STPM C/GP2.00 in 2 subjects" — a count+grade threshold, reusing grades.ts's own
 * parseCountGradeThreshold for the math. */
const COUNT_GRADE_PATTERN = /(\d+)\s*(?:×|x)?\s*subjects?\b.*?\b(?:C|GP\s*[\d.]+)\b|\b(?:C|GP\s*[\d.]+)\b.*?(\d+)\s*subjects?\b/i;

export function parseMinimumOverall(
  scoringKind: AggregateScoringKind,
  raw: string,
): RequirementCondition | null {
  if (!raw) return null;

  if (scoringKind === 'cgpa') {
    const m = raw.match(CGPA_PATTERN);
    return m ? { kind: 'aggregate', scoringKind: 'cgpa', threshold: m[1], label: `CGPA ≥ ${m[1]}` } : null;
  }
  if (scoringKind === 'points') {
    const m = raw.match(POINTS_PATTERN);
    return m ? { kind: 'aggregate', scoringKind: 'points', threshold: m[1], label: `≥ ${m[1]} points` } : null;
  }
  if (scoringKind === 'percent') {
    const m = raw.match(PERCENT_PATTERN);
    return m ? { kind: 'aggregate', scoringKind: 'percent', threshold: m[1], label: `≥ ${m[1]}%` } : null;
  }
  if (scoringKind === 'atar') {
    const m = raw.match(ATAR_PATTERN);
    return m ? { kind: 'aggregate', scoringKind: 'atar', threshold: m[1], label: `ATAR ≥ ${m[1]}` } : null;
  }
  if (scoringKind === 'band') {
    const m = raw.match(BAND_PATTERN);
    return m ? { kind: 'aggregate', scoringKind: 'band', threshold: m[0], label: `grades ≥ ${m[0]}` } : null;
  }
  if (scoringKind === 'count') {
    const m = raw.match(COUNT_GRADE_PATTERN);
    if (!m) return null;
    const count = m[1] ?? m[2];
    const gradeMatch = raw.match(/\bGP\s*([\d.]+)\b/i) ?? raw.match(/\bC\+?\b/i);
    const grade = gradeMatch ? (gradeMatch[1] ?? gradeMatch[0]) : 'C';
    return { kind: 'aggregate', scoringKind: 'count', threshold: `${count}${grade}`, label: `${count} subjects at ${grade}+` };
  }
  return null;
}
