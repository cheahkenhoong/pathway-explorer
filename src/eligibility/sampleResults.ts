/**
 * Sample results: preset academic results for students who have not sat (or not received) their exams yet and just want
 * to see what could happen. Everything numeric comes from the scholarship ladders in scholarships.json, and "the
 * lowest result that still qualifies" is found by SEARCHING with the real eligibility evaluator for the course on the
 * card (passed in as `evaluate`), so a sample can never fail for a subject the course asks for, and nothing here
 * re-implements an entry rule.
 */
import type { AcademicResult, AggregateResult, AggregateResultKind, EligibilityState } from '../types/eligibility';
import type { Scholarships } from '../engines/types';
import { ladderKind } from '../engines/grades';
import type { LadderKind } from '../engines/grades';
import { AGGREGATE_INPUT_CONFIG, resultInputKindFor, subjectGradeKindFor, subjectGradeOptionsFor, subjectListFor } from './resultInputKind';

export type Entering = 'foundation' | 'degree';
export type TierKey = 'T1' | 'T2' | 'T3' | 'T4';

export interface SampleResult {
  results: AcademicResult[];
  aggregate?: AggregateResult;
}

/** The student's own results for a qualification are checked by the real evaluator through this. */
export type Evaluate = (sample: SampleResult) => EligibilityState | null;

export interface SamplePresetDef {
  id: string;
  label: string;
  blurb: string;
  /** The scholarship tier this sample is meant to reach (tests check it against the real engine); null for entry/failing samples. */
  tier: TierKey | null;
  kind: 'fail' | 'minimum' | 'count' | 'band' | 'value' | 'uec' | 'cgpaFree';
  /** count ladders: how many top-grade subjects; value ladders: the headline number. */
  n?: number;
  /** band ladders: the letters, best first ("AAB"). */
  band?: string;
  /** uec: grade per subject, best first. */
  uec?: string[];
}

export type SubjectMixId = 'best-fit' | 'science' | 'business' | 'arts';

export const SUBJECT_MIXES: { id: SubjectMixId; label: string }[] = [
  { id: 'best-fit', label: 'Best fit for this course' },
  { id: 'science', label: 'Science' },
  { id: 'business', label: 'Business & commerce' },
  { id: 'arts', label: 'Arts & humanities' },
];

// ---------------------------------------------------------------------------------------------
// Which scholarship ladder a level is read against
// ---------------------------------------------------------------------------------------------

const SECONDARY_LEVELS = ['spm', 'igcse', 'ibmyp'];

/** What the student is entering next decides which of a level's ladders applies (UEC has a junior and a senior one). */
export function enteringFor(levelId: string, nextGraphNodeId: string | undefined): Entering {
  if (SECONDARY_LEVELS.includes(levelId)) return 'foundation';
  if (levelId === 'uec') return nextGraphNodeId && (nextGraphNodeId.startsWith('foundation-') || nextGraphNodeId.startsWith('diploma-') || ['a_level', 'ibdp', 'ausmat', 'sace', 'cimp', 'mufy'].includes(nextGraphNodeId)) ? 'foundation' : 'degree';
  return 'degree';
}

/** Name of the ladder in scholarships.json for a level, or null when the level has no merit ladder (e.g. a Diploma). */
export function ladderNameFor(levelId: string, entering: Entering): string | null {
  switch (levelId) {
    case 'spm': return 'SPM';
    case 'igcse': return 'IGCSE';
    case 'ibmyp': return 'IB MYP';
    case 'uec': return entering === 'foundation' ? 'UEC (Junior/SM)' : 'UEC (Senior)';
    case 'a_level': return 'A-Level';
    case 'ibdp': return 'IBDP';
    case 'stpm': return 'STPM';
    case 'matrikulasi': return 'Matrikulasi (MOE)';
    case 'ausmat':
    case 'sace': return 'AUSMAT / SACE (ATAR)';
    case 'cimp': return 'CIMP';
    case 'mufy': return 'MUFY';
    default:
      if (levelId.startsWith('foundation-')) return 'Foundation';
      if (levelId.startsWith('degree-')) return 'Degree';
      return null;
  }
}

function ladderFor(schol: Scholarships, levelId: string, entering: Entering) {
  const name = ladderNameFor(levelId, entering);
  if (!name) return null;
  const table = entering === 'foundation' && name !== 'Foundation' && name !== 'Degree' ? schol.high_school_quals : schol.preu_quals;
  const ladder = table[name] ?? schol.high_school_quals[name] ?? schol.preu_quals[name];
  return ladder ? { name, ladder } : null;
}

const firstNumber = (s: string): number | null => {
  const m = s.match(/-?\d+(?:\.\d+)?/);
  return m ? parseFloat(m[0]) : null;
};

const TIERS: TierKey[] = ['T1', 'T2', 'T3', 'T4'];

const TIER_PRETTY: Record<TierKey, string> = { T1: 'Tier 1', T2: 'Tier 2', T3: 'Tier 3', T4: 'Tier 4' };

// ---------------------------------------------------------------------------------------------
// The preset list per qualification
// ---------------------------------------------------------------------------------------------

const FAIL: SamplePresetDef = { id: 'fail', label: 'Did not meet', blurb: 'Just short of the entry requirement for this course', tier: null, kind: 'fail' };
const MINIMUM: SamplePresetDef = { id: 'minimum', label: 'Just meets entry', blurb: 'The lowest result that still qualifies for this course', tier: null, kind: 'minimum' };

/** The text the scholarship ladder uses for each tier of a level ("5A", "6–7A", "CGPA 3.50"), or null when the level has no merit ladder. */
export function ladderTextsFor(levelId: string, entering: Entering, schol: Scholarships): Record<TierKey, string> | null {
  const found = ladderFor(schol, levelId, entering);
  return found ? { T1: found.ladder.T1, T2: found.ladder.T2, T3: found.ladder.T3, T4: found.ladder.T4 } : null;
}

/** The list of sample results offered for one level, weakest first. `ladder` comes from scholarships.json. */
export function samplePresetsFor(levelId: string, entering: Entering, schol: Scholarships): SamplePresetDef[] {
  const found = ladderFor(schol, levelId, entering);
  const kind: LadderKind | null = found ? ladderKind(found.ladder.scale, found.name) : null;
  const out: SamplePresetDef[] = [FAIL, MINIMUM];

  if (!found || !kind) {
    // A level with no merit ladder (a Diploma): plain CGPA samples, no tier.
    if (resultInputKindFor(levelId) === 'cgpa') {
      for (const [id, n, label] of [['cgpa-30', 3.0, 'Good'], ['cgpa-35', 3.5, 'Strong'], ['cgpa-39', 3.9, 'Excellent']] as const) {
        out.push({ id, label: `${label}: CGPA ${n.toFixed(2)}`, blurb: 'An overall result to try out', tier: null, kind: 'cgpaFree', n });
      }
    }
    return out;
  }

  const ladder = found.ladder;
  if (kind === 'count') {
    // SPM / IGCSE: the ladders count top-grade subjects ("9A+", "6–7A", "5A"), so the list is the count steps
    // from a small start up to the top tier, one per count the ladder distinguishes.
    const isIgcse = levelId === 'igcse';
    const top = (n: number) => (isIgcse ? `${n}A*/A` : n >= 9 ? `${n}A+` : `${n}A`);
    const counts: { n: number; tier: TierKey | null }[] = [{ n: 3, tier: null }];
    const seen = new Set<number>([3]);
    for (const tier of [...TIERS].reverse()) {
      const raw = ladder[tier];
      const nums = (raw.match(/\d+/g) ?? []).map(Number);
      for (const n of nums.sort((a, b) => a - b)) {
        if (!seen.has(n)) {
          seen.add(n);
          counts.push({ n, tier });
        }
      }
    }
    counts.sort((a, b) => a.n - b.n);
    const words: Record<number, string> = { 3: 'Good', 5: 'Solid', 6: 'Strong', 7: 'Very strong', 8: 'Excellent', 9: 'Top' };
    for (const { n, tier } of counts) {
      out.push({ id: `a${n}`, label: `${words[n] ?? 'Great'}: ${top(n)}`, blurb: tier ? TIER_PRETTY[tier] : 'Below the merit scholarship levels', tier, kind: 'count', n });
    }
    return out;
  }

  if (kind === 'band') {
    for (const tier of [...TIERS].reverse()) {
      const band = ladder[tier].split(/[/,]/)[0].replace(/[^A-Z]/gi, '').toUpperCase();
      out.push({ id: `band-${tier}`, label: `${tier === 'T1' ? 'Top' : tier === 'T2' ? 'Excellent' : tier === 'T3' ? 'Strong' : 'Good'}: ${band}`, blurb: TIER_PRETTY[tier], tier, kind: 'band', band });
    }
    return out;
  }

  if (kind === 'uec-count') {
    const spreads: Record<TierKey, string[]> = {
      T1: ['A1', 'A1', 'A1', 'A1', 'A1'],
      T2: ['A1', 'A1', 'A2', 'A2', 'A2'],
      T3: ['A2', 'A2', 'B3', 'B3', 'B3'],
      T4: ['B4', 'B4', 'B4', 'B4', 'B4'],
    };
    const label: Record<TierKey, string> = { T1: 'Top: 5 × A1', T2: 'Excellent: A1 and A2', T3: 'Strong: A2 and B3', T4: 'Good: B grades' };
    for (const tier of [...TIERS].reverse()) out.push({ id: `uec-${tier}`, label: label[tier], blurb: TIER_PRETTY[tier], tier, kind: 'uec', uec: spreads[tier] });
    return out;
  }

  // cgpa / atar / percent / points: one headline number per tier, taken from the ladder text.
  const suffix: Record<string, string> = { cgpa: 'CGPA ', atar: 'ATAR ', percent: '', points: '' };
  const unit: Record<string, string> = { cgpa: '', atar: '', percent: '% average', points: ' points' };
  for (const tier of [...TIERS].reverse()) {
    const n = firstNumber(ladder[tier]);
    if (n === null) continue;
    const word = tier === 'T1' ? 'Top' : tier === 'T2' ? 'Excellent' : tier === 'T3' ? 'Strong' : 'Good';
    const shown = kind === 'cgpa' ? n.toFixed(2) : String(n);
    out.push({ id: `value-${tier}`, label: `${word}: ${suffix[kind] ?? ''}${shown}${unit[kind] ?? ''}`, blurb: TIER_PRETTY[tier], tier, kind: 'value', n });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Searching for the lowest qualifying result (uses the real evaluator)
// ---------------------------------------------------------------------------------------------

/** How good a verdict is, so a search can aim for the best this route can ever show (some routes top out at "potential"). */
const VERDICT_RANK: Record<EligibilityState, number> = { INELIGIBLE: 0, UNKNOWN: 1, POTENTIAL: 2, CONDITIONALLY_ELIGIBLE: 3, ELIGIBLE: 4 };
const rank = (s: EligibilityState | null): number => (s === null ? -1 : VERDICT_RANK[s]);

/** Whether the app can give a real entry verdict for this level on this course at all: some routes (a UEC or IB Diploma
 * route whose rule asks for subjects named differently) never get past "no" or "unknown", whatever is entered. */
export function canJudgeEligibility(levelId: string, evaluate: Evaluate): boolean {
  const kind = resultInputKindFor(levelId);
  if (kind === 'none') return false;
  const aggregate = kind === 'subjects' ? undefined : { kind, value: AGGREGATE_INPUT_CONFIG[kind].max };
  const top = topGradeFor(levelId);
  for (const pool of [poolFor(levelId), subjectListFor(levelId)]) {
    if (rank(evaluate({ results: pool.map((subject) => ({ subject, grade: top })), aggregate })) >= VERDICT_RANK.POTENTIAL) return true;
  }
  return false;
}

/** Grades of a level, weakest first. Percent-graded levels (CIMP/MUFY) use whole-number averages. */
export function gradesLowToHigh(levelId: string): string[] {
  if (subjectGradeKindFor(levelId) === 'percent') return ['30', '40', '50', '55', '60', '65', '70', '75', '80', '85', '90', '95'];
  return [...subjectGradeOptionsFor(levelId)].reverse();
}

/** The weakest grade a "just meets entry" sample may use: a real, plain pass rather than the bottom of the scale. */
const PASS_FLOOR: Record<string, string> = { spm: 'D', igcse: 'D', a_level: 'D', uec: 'C7', stpm: 'D', ibdp: '3', ibmyp: '3', ausmat: 'D', sace: 'D' };

function floorGradeFor(levelId: string): string {
  const g = gradesLowToHigh(levelId);
  const named = PASS_FLOOR[levelId];
  if (named && g.includes(named)) return named;
  if (g.includes('C')) return 'C';
  return g[Math.min(g.length - 1, Math.ceil(g.length * 0.4))];
}

const topGradeFor = (levelId: string): string => {
  const g = gradesLowToHigh(levelId);
  return g[g.length - 1];
};

/** A good, comfortably passing grade for filler subjects (about 30% down the scale). */
function midGradeFor(levelId: string): string {
  const g = gradesLowToHigh(levelId);
  return g[Math.max(0, g.length - 1 - Math.floor(g.length * 0.3))];
}

/** Subjects offered to the search, by qualification: the compulsory and commonly-checked ones first. */
const BASE_POOL: Record<string, string[]> = {
  spm: ['Bahasa Melayu', 'English', 'Sejarah', 'Mathematics', 'Additional Mathematics', 'Physics', 'Chemistry', 'Biology', 'Science', 'Computer Science', 'Principles of Accounting', 'Economics', 'Business', 'Geography'],
  igcse: ['English – First Language', 'Mathematics', 'Physics', 'Chemistry', 'Biology', 'Mathematics – Additional', 'Computer Science', 'Accounting', 'Economics', 'Business Studies', 'Geography', 'History'],
  a_level: ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'Economics', 'Business', 'Accounting', 'Computer Science'],
  uec: ['Mathematics', 'English', 'Bahasa Malaysia', 'Chinese', 'Physics', 'Chemistry', 'Biology', 'Accounting', 'Economics', 'Business'],
  ibmyp: ['English', 'Mathematics', 'Biology', 'Chemistry', 'Physics', 'Individuals and Societies', 'Design', 'Arts'],
  stpm: ['Mathematics (M)', 'Physics', 'Chemistry', 'Biology', 'Economics', 'Accounting', 'Pengajian Am'],
  ibdp: ['Mathematics: analysis and approaches', 'Physics', 'Chemistry', 'Biology', 'Economics', 'Business management'],
};

const MIX_POOL: Record<string, Record<SubjectMixId, string[]>> = {
  spm: {
    'best-fit': ['Mathematics', 'Additional Mathematics', 'Physics', 'Chemistry', 'Biology', 'Principles of Accounting', 'Economics', 'Geography'],
    science: ['Mathematics', 'Additional Mathematics', 'Physics', 'Chemistry', 'Biology', 'Computer Science', 'Science'],
    business: ['Mathematics', 'Principles of Accounting', 'Economics', 'Business', 'Geography', 'Additional Mathematics'],
    arts: ['Geography', 'Economics', 'Pendidikan Seni Visual', 'Bahasa Cina', 'Business', 'Mathematics'],
  },
  igcse: {
    'best-fit': ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'Mathematics – Additional', 'Economics', 'Accounting', 'Geography'],
    science: ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'Mathematics – Additional', 'Computer Science'],
    business: ['Mathematics', 'Accounting', 'Economics', 'Business Studies', 'Geography', 'Mathematics – Additional'],
    arts: ['History', 'Geography', 'Art & Design', 'English – Literature in English', 'Economics', 'Mathematics'],
  },
};

/** Compulsory subjects that lead every SPM / IGCSE sample, whatever the mix. */
const COMPULSORY: Record<string, string[]> = {
  spm: ['Bahasa Melayu', 'English', 'Sejarah', 'Mathematics'],
  igcse: ['English – First Language', 'Mathematics'],
};

function poolFor(levelId: string): string[] {
  const all = subjectListFor(levelId);
  return (BASE_POOL[levelId] ?? all.slice(0, 10)).filter((s) => all.includes(s));
}

/**
 * The smallest set of subjects, at the lowest sensible grades, that the course's verdict stays at its best: start from the
 * pool at the top grade, drop what is not needed, then lower each grade down to a plain pass. Aims at the best verdict
 * this route can reach (some only ever say "potential"), and null when nothing better than "unknown" is possible, so the
 * caller falls back to a plain default. If the usual pool is not enough, the level's whole subject list is tried.
 */
export function findMinimalSubjects(levelId: string, evaluate: Evaluate, aggregate?: AggregateResult): AcademicResult[] | null {
  const top = topGradeFor(levelId);
  const floor = floorGradeFor(levelId);
  const low = gradesLowToHigh(levelId);
  const allowed = low.slice(Math.max(0, low.indexOf(floor)));
  // Both lists are tried at the top grade, and the one the checker rates higher wins (the usual list on a tie). The usual list
  // can lack a subject the course names (English for an A-Level route, say), which would cap it at "potential" for no reason.
  const tried = [poolFor(levelId), subjectListFor(levelId)]
    .map((pool) => {
      const set: AcademicResult[] = pool.map((subject) => ({ subject, grade: top }));
      return { set, best: set.length === 0 ? -1 : rank(evaluate({ results: set, aggregate })) };
    })
    .reduce((a, b) => (b.best > a.best ? b : a));
  let set = tried.set;
  const best = tried.best;
  if (best < VERDICT_RANK.POTENTIAL) return null;
  const holds = (trial: AcademicResult[]) => rank(evaluate({ results: trial, aggregate })) >= best;
  for (let i = set.length - 1; i >= 0; i--) {
    const trial = set.filter((_, j) => j !== i);
    if (holds(trial)) set = trial;
  }
  // One subject at a time, each against the grades already lowered, so the lowered set as a whole still holds.
  for (let i = 0; i < set.length; i++) {
    for (const g of allowed) {
      const trial = set.map((x, j) => (j === i ? { ...x, grade: g } : x));
      if (holds(trial)) {
        set = trial;
        break;
      }
    }
  }
  return set;
}

const UEC_FALLBACK: AcademicResult[] = ['Mathematics', 'English', 'Bahasa Malaysia', 'Chinese', 'Physics'].map((subject) => ({ subject, grade: 'B6' }));

/** Plain defaults when a course has no usable gate to search against. */
const FALLBACK_MINIMUM: Record<string, AcademicResult[]> = {
  spm: [
    { subject: 'Bahasa Melayu', grade: 'C' },
    { subject: 'English', grade: 'C' },
    { subject: 'Sejarah', grade: 'D' },
    { subject: 'Mathematics', grade: 'C' },
    { subject: 'Science', grade: 'C' },
    { subject: 'Physics', grade: 'C' },
  ],
  uec: UEC_FALLBACK,
  igcse: [
    { subject: 'English – First Language', grade: 'C' },
    { subject: 'Mathematics', grade: 'C' },
    { subject: 'Physics', grade: 'C' },
    { subject: 'Chemistry', grade: 'C' },
    { subject: 'Biology', grade: 'C' },
  ],
};

const NUMERIC_FALLBACK_MIN: Record<AggregateResultKind, number> = { cgpa: 2.0, points: 24, atar: 70, percent: 60, myp_points: 32 };

/** The lowest headline number at which the verdict is as good as it gets, scanning up from a plain starting point. */
export function findMinimumAggregate(kind: AggregateResultKind, results: AcademicResult[], evaluate: Evaluate): number {
  const { max } = AGGREGATE_INPUT_CONFIG[kind];
  const start = NUMERIC_FALLBACK_MIN[kind];
  const step = kind === 'cgpa' ? 0.05 : 1;
  const best = rank(evaluate({ results, aggregate: { kind, value: max } }));
  if (best < VERDICT_RANK.POTENTIAL) return start;
  for (let v = start; v <= max + 1e-9; v += step) {
    const value = Math.round(v * 100) / 100;
    if (rank(evaluate({ results, aggregate: { kind, value } })) >= best) return value;
  }
  return start;
}

// ---------------------------------------------------------------------------------------------
// Building one sample
// ---------------------------------------------------------------------------------------------

export interface BuildOptions {
  mix?: SubjectMixId;
}

const dedupe = (list: string[]): string[] => [...new Set(list)];

/** Subjects in the order a sample fills them: what the course needs, the compulsory ones, then the chosen mix. */
function subjectOrder(levelId: string, required: string[], mix: SubjectMixId): string[] {
  const all = subjectListFor(levelId);
  const mixPool = MIX_POOL[levelId]?.[mix] ?? poolFor(levelId);
  return dedupe([...required, ...(COMPULSORY[levelId] ?? []), ...mixPool, ...poolFor(levelId), ...all]).filter((s) => all.includes(s));
}

/**
 * A sample for an open-entry route, where the course names nothing it needs from this qualification (a UK or Australian
 * Foundation into its degree, a Master's into a PhD, a transfer programme): the search for "what the course needs" comes
 * back empty, and saving no results at all would leave the card's results step undone and its eligibility unknown. So
 * record a modest general result instead: English and Mathematics (or the first two subjects listed) at a middle grade.
 */
function openEntryMinimum(levelId: string, grade: string): AcademicResult[] {
  const all = subjectListFor(levelId);
  const preferred = ['English', 'Mathematics'].filter((s) => all.includes(s));
  const subjects = preferred.length > 0 ? preferred : all.slice(0, 2);
  return subjects.map((subject) => ({ subject, grade }));
}

/** The failing variant of a minimal result: the smallest change that makes the verdict drop, preferring a clear "no". */
function failing(levelId: string, minimal: AcademicResult[], evaluate: Evaluate, aggregate?: AggregateResult): AcademicResult[] {
  const low = gradesLowToHigh(levelId);
  const worst = low[0];
  const justBelow = (g: string) => low[Math.max(0, low.indexOf(g) - 1)];
  const bestKept = rank(evaluate({ results: minimal, aggregate }));
  const indices = minimal.map((_, k) => k);
  const tries: AcademicResult[][] = [];
  for (const i of indices) tries.push(minimal.map((r, j) => (j === i ? { ...r, grade: justBelow(r.grade) } : r)));
  for (const i of indices) tries.push(minimal.map((r, j) => (j === i ? { ...r, grade: worst } : r)));
  for (const i of indices) tries.push(minimal.filter((_, j) => j !== i));
  for (const i of indices) for (const k of indices) if (k > i) tries.push(minimal.map((r, j) => (j === i || j === k ? { ...r, grade: worst } : r)));
  tries.push(minimal.map((r) => ({ ...r, grade: worst })));
  tries.push(minimal.slice(0, 3).map((r) => ({ ...r, grade: low[Math.min(3, low.length - 1)] })));
  let weaker: AcademicResult[] | null = null;
  for (const trial of tries) {
    const verdict = rank(evaluate({ results: trial, aggregate }));
    if (verdict === VERDICT_RANK.INELIGIBLE) return trial;
    if (weaker === null && verdict < bestKept) weaker = trial;
  }
  if (weaker) return weaker;
  // Nothing in the set decides it: leave a thin, weak result.
  return minimal.slice(0, 3).map((r) => ({ ...r, grade: low[Math.min(3, low.length - 1)] }));
}

export function buildSample(levelId: string, entering: Entering, def: SamplePresetDef, evaluate: Evaluate, schol: Scholarships, options: BuildOptions = {}): SampleResult {
  const mix = options.mix ?? 'best-fit';
  const inputKind = resultInputKindFor(levelId);
  const aggregateKind: AggregateResultKind | null = inputKind === 'subjects' || inputKind === 'none' ? null : inputKind;
  const mid = midGradeFor(levelId);
  const top = topGradeFor(levelId);

  // What the course needs from this level, found by search at the top of the scale.
  const topAggregate = aggregateKind ? { kind: aggregateKind, value: AGGREGATE_INPUT_CONFIG[aggregateKind].max } : undefined;
  const minimalSubjects = findMinimalSubjects(levelId, evaluate, topAggregate) ?? [];
  const required = minimalSubjects.map((r) => r.subject);

  // ---- aggregate-scored levels (CGPA, points, ATAR, %, MYP total): a headline number, plus the subjects the course names
  if (aggregateKind) {
    const subjects: AcademicResult[] = minimalSubjects.map((r) => ({ subject: r.subject, grade: mid }));
    const subjectsAtMin = minimalSubjects;
    const minValue = findMinimumAggregate(aggregateKind, subjectsAtMin, evaluate);
    const config = AGGREGATE_INPUT_CONFIG[aggregateKind];
    const stepBack = aggregateKind === 'cgpa' ? 0.4 : aggregateKind === 'atar' ? 10 : aggregateKind === 'percent' ? 10 : aggregateKind === 'points' ? 4 : 6;
    if (def.kind === 'minimum') return { results: subjectsAtMin, aggregate: { kind: aggregateKind, value: minValue } };
    if (def.kind === 'fail') return { results: subjectsAtMin, aggregate: { kind: aggregateKind, value: Math.max(config.min, Math.round((minValue - stepBack) * 100) / 100) } };
    const value = Math.min(config.max, Math.max(config.min, def.n ?? minValue));
    return { results: subjects, aggregate: { kind: aggregateKind, value } };
  }

  // ---- subject-graded levels
  const minimal = minimalSubjects.length > 0 ? minimalSubjects : (FALLBACK_MINIMUM[levelId] ?? openEntryMinimum(levelId, mid));
  if (def.kind === 'minimum') return { results: minimal };
  if (def.kind === 'fail') return { results: failing(levelId, minimal, evaluate) };

  const order = subjectOrder(levelId, required, mix);

  if (def.kind === 'count') {
    const nA = def.n ?? 5;
    const total = Math.min(order.length, Math.max(nA + (nA < 9 ? 2 : 0), required.length, 7));
    const results = order.slice(0, total).map((subject, i) => ({ subject, grade: i < nA ? top : mid }));
    return { results };
  }

  if (def.kind === 'band') {
    const letters = [...(def.band ?? 'BBB')];
    const gradeFor = (letter: string) => (letter === 'A' ? gradesLowToHigh(levelId).includes('A') ? 'A' : top : letter);
    const names = order.slice(0, Math.max(3, Math.min(required.length, 3)));
    const results = names.slice(0, 3).map((subject, i) => ({ subject, grade: gradeFor(letters[i] ?? letters[letters.length - 1]) }));
    return { results };
  }

  if (def.kind === 'uec') {
    const grades = def.uec ?? [];
    const results = order.slice(0, grades.length).map((subject, i) => ({ subject, grade: grades[i] }));
    return { results };
  }

  void schol;
  void entering;
  return { results: minimal };
}
