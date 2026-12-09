/**
 * The logic behind the Template builder (ui/recommend/TemplateScreen.tsx): a path put together as a formula,
 *   [Foundation | Pre-University | Diploma] + [Degree: field, where] + [Transfer: none | local | overseas].
 * Every combination on offer is a real route from the route engine (graph/recommendCandidates.ts), so a path that is complete can go
 * straight onto the canvas and its fees are the ones the other screens show. Each choice narrows what the next one offers.
 */
import type { Dest, RankedRoute, RecommendCandidate, UniInfo } from '../engines/recommendTypes';

export type PreKind = 'foundation' | 'preu' | 'diploma';
export type Move = 'none' | 'local' | 'overseas';

export const PRE_KINDS: readonly PreKind[] = ['preu', 'foundation', 'diploma'];

/** A general Foundation, not tied to one field: the degree's field is chosen afterwards, from those the track leads into. */
export type FoundationTrack = 'arts' | 'science';
export const TRACK_NODE: Record<FoundationTrack, string> = { arts: 'foundation-arts-track', science: 'foundation-science-track' };

/** What the student has chosen so far (anything not yet chosen is null). */
export interface TemplatePick {
  pre: PreKind | null;
  /** "Diploma + UK Top-Up Degree": a Diploma, then the final year in the UK (only with the Diploma). */
  topUp: boolean;
  /** Set when a general Foundation track was chosen instead of a field. */
  track: FoundationTrack | null;
  /** Set when a Pre-University programme was chosen (a graph node id such as 'a_level'). */
  preu: string | null;
  field: string | null;
  /** The college or university the Foundation / Pre-U / Diploma is taken at. */
  start: string | null;
  /** The university the degree starts at. */
  degree: string | null;
  move: Move | null;
  /** The country moved to (Malaysia for a local transfer; UK or Australia for an overseas one). */
  dest: Dest | null;
  /** "2+1": years at the degree university, then years at the one moved to. */
  split: string | null;
  target: string | null;
}

export const EMPTY_PICK: TemplatePick = { pre: null, topUp: false, track: null, preu: null, field: null, start: null, degree: null, move: null, dest: null, split: null, target: null };

const firstDegree = (c: RecommendCandidate) => c.stages.find((s) => s.kind === 'degree') ?? c.stages[0];

/** The Foundation, Pre-U or Diploma a route starts with (null when it goes straight to a degree). */
export const preOf = (c: RecommendCandidate): PreKind | null => {
  const k = c.stages[0].kind;
  return k === 'foundation' || k === 'preu' || k === 'diploma' ? k : null;
};
export const startOf = (c: RecommendCandidate): string | null => (preOf(c) ? c.stages[0].providerId : null);
export const degreeOf = (c: RecommendCandidate): string => firstDegree(c).providerId;
export const moveOf = (c: RecommendCandidate): Move => (c.split ? (c.dest === 'MY' ? 'local' : 'overseas') : 'none');

const trim = (n: number) => String(Math.round(n * 10) / 10);
export const splitOf = (c: RecommendCandidate): string | null => (c.split ? `${trim(c.split.localYears)}+${trim(c.split.abroadYears)}` : null);

/** How long the degree itself is (years), however it is split. */
export const degreeYearsOf = (c: RecommendCandidate): number => c.stages.filter((s) => s.kind === 'degree').reduce((n, s) => n + s.years, 0);

export interface UniOption {
  id: string;
  name: string;
  dest: Dest;
}

export interface TemplateView {
  /** The choices as they stand: any that no longer fits an earlier choice is dropped. */
  pick: TemplatePick;
  starts: UniOption[];
  degrees: UniOption[];
  /** How many routes each kind of transfer has (0 = not on offer). */
  moves: Record<Move, number>;
  /** How many transfers go to each country (0 = none on offer). */
  dests: Record<Dest, number>;
  splits: string[];
  targets: UniOption[];
  /** The routes left once everything chosen is applied. */
  left: RankedRoute[];
  /** The one finished path, once every part has been chosen. */
  done: RankedRoute | null;
  /** The degree's length in years across what is left: one number, or a range. */
  degreeYears: string | null;
}

const byQsThenName = (uni: Record<string, UniInfo | undefined>) => (a: UniOption, b: UniOption) =>
  (uni[a.id]?.qsWorld ?? Number.MAX_SAFE_INTEGER) - (uni[b.id]?.qsWorld ?? Number.MAX_SAFE_INTEGER) || a.name.localeCompare(b.name);

const unique = (list: UniOption[]) => [...new Map(list.map((u) => [u.id, u])).values()];

/**
 * Works out what each part of the formula can be, given the routes for the chosen field and the choices so far. The parts narrow one
 * another in the order they are asked: Foundation/Pre-U/Diploma, where, the degree's university, the kind of transfer, its years, then the
 * university moved to.
 */
export function templateView(candidates: readonly RecommendCandidate[], raw: TemplatePick, needsPre: boolean, uni: Record<string, UniInfo | undefined>, trackStarts: UniOption[] = []): TemplateView {
  const cmp = byQsThenName(uni);
  // From a secondary qualification a Foundation, Pre-U or Diploma comes first; from anything higher the degree starts straight away.
  const topUp = needsPre && raw.pre === 'diploma' && raw.topUp;
  let pool = needsPre ? candidates.filter((c) => preOf(c) === raw.pre && (raw.pre !== 'diploma' || Boolean(c.topUp) === topUp)) : [...candidates];

  // A general Foundation track has no field yet, so no routes: its own providers stand in until the field is chosen.
  const fromPool = unique(pool.flatMap((c) => (startOf(c) ? [{ id: startOf(c)!, name: c.stages[0].providerName, dest: c.stages[0].location }] : [])))  .sort(cmp);
  const starts = candidates.length === 0 && (raw.track || raw.preu) ? [...trackStarts].sort(cmp) : fromPool;
  const start = raw.start && starts.some((u) => u.id === raw.start) ? raw.start : null;
  if (start) pool = pool.filter((c) => startOf(c) === start);

  const degrees = unique(pool.map((c) => ({ id: degreeOf(c), name: firstDegree(c).providerName, dest: firstDegree(c).location }))).sort(cmp);
  const degree = raw.degree && degrees.some((u) => u.id === raw.degree) ? raw.degree : null;
  if (degree) pool = pool.filter((c) => degreeOf(c) === degree);

  const moves: Record<Move, number> = { none: 0, local: 0, overseas: 0 };
  const dests: Record<Dest, number> = { MY: 0, UK: 0, AU: 0 };
  for (const c of pool) {
    moves[moveOf(c)] += 1;
    if (c.split) dests[c.dest] += 1;
  }
  const move = raw.move && moves[raw.move] > 0 ? raw.move : null;
  if (move) pool = pool.filter((c) => moveOf(c) === move);

  const dest = move && move !== 'none' && raw.dest && dests[raw.dest] > 0 ? raw.dest : null;
  if (dest) pool = pool.filter((c) => c.dest === dest);

  const splits = move && move !== 'none' ? [...new Set(pool.map((c) => splitOf(c)!))].sort((a, b) => parseFloat(a) - parseFloat(b)) : [];
  const split = raw.split && splits.includes(raw.split) ? raw.split : null;
  if (split) pool = pool.filter((c) => splitOf(c) === split);

  const targets = move && move !== 'none' ? unique(pool.map((c) => ({ id: c.finalUniId, name: c.finalUniName, dest: c.dest }))).sort(cmp) : [];
  const target = raw.target && targets.some((u) => u.id === raw.target) ? raw.target : null;
  if (target) pool = pool.filter((c) => c.finalUniId === target);

  const pick: TemplatePick = { pre: needsPre ? raw.pre : null, topUp, track: needsPre && raw.pre === 'foundation' ? raw.track : null, preu: needsPre && raw.pre === 'preu' ? raw.preu : null, field: raw.field, start, degree, move, dest, split, target };
  const left = [...pool]
    .sort((a, b) => (a.netMYR ?? a.grossMYR) - (b.netMYR ?? b.grossMYR) || a.id.localeCompare(b.id))
    .map((candidate): RankedRoute => ({ candidate, conditions: [], priorityMet: [], otherMet: 0 }));

  const needStart = starts.length > 0 && !start;
  const needMove = move !== null && move !== 'none';
  const complete = (!needsPre || pick.pre) && pick.field && !needStart && degree && move && (!needMove || (dest && split && target));
  const years = [...new Set(pool.map((c) => Math.round(degreeYearsOf(c) * 10) / 10))].sort((a, b) => a - b);

  return {
    pick,
    starts,
    degrees,
    moves,
    dests,
    splits,
    targets,
    left,
    done: complete && left.length > 0 ? left[0] : null,
    degreeYears: years.length === 0 ? null : years.length === 1 ? `${trim(years[0])} ${years[0] === 1 ? 'yr' : 'yrs'}` : `${trim(years[0])}–${trim(years[years.length - 1])} yrs`,
  };
}
