/**
 * Courses short of a degree (pre-university, Foundation, Diploma, certificate, professional): searching them by name, and listing who
 * offers them. Each is a pathway in its own right: one stage after the student's starting point. Pure, so it is easy to test.
 */
import { validNextSteps } from './traversal';
import type { GraphIndex, StepOption } from './traversal';
import { typeBucketFor } from './stepBuckets';
import { MIN_QUERY_LENGTH, normalise, scoreText } from './fieldSearch';
import { PROGRAMME_SEARCH_ALIASES } from '../data/programmeSearchAliases';
import type { Country } from '../types/graph';
import type { ChainStep } from './resolveProviderInstitution';

export type CourseLevel = 'preu' | 'foundation' | 'diploma' | 'certificate' | 'professional' | 'master' | 'phd';

export const COURSE_LEVEL_ORDER: CourseLevel[] = ['preu', 'foundation', 'diploma', 'certificate', 'professional', 'master', 'phd'];

export const COURSE_LEVEL_LABEL: Record<CourseLevel, string> = {
  preu: 'Pre-University',
  foundation: 'Foundation',
  diploma: 'Diploma',
  certificate: 'Certificate',
  professional: 'Professional',
  master: "Master's",
  phd: 'PhD',
};

/** The level of a next step, or null for a Bachelor's degree (those are searched as fields and universities). */
export function courseLevelOf(option: StepOption): CourseLevel | null {
  const bucket = typeBucketFor(option);
  if (bucket === 'navitas') return 'foundation';
  return (COURSE_LEVEL_ORDER as string[]).includes(bucket) ? (bucket as CourseLevel) : null;
}

/** Pre-University routes with no college to choose here: left out of the Pre-University lists when browsing a field. */
export const NO_COLLEGE_PREU: ReadonlySet<string> = new Set(['stpm', 'matrikulasi', 'uec']);

export const courseOptions = (options: StepOption[]): StepOption[] => options.filter((o) => courseLevelOf(o) !== null);

export interface CourseOffering {
  key: string;
  option: StepOption;
  level: CourseLevel;
  /** The college or university, or null for a programme not tied to one here (STPM, Matrikulasi, UEC). */
  instId: string | null;
  instName: string | null;
  country: Country;
  costMYR: number | null;
  months: number | null;
}

/** One entry per (programme, college), cheapest first; a programme with no listed college still gets one entry, so it can be added. */
export function courseOfferings(index: GraphIndex, options: StepOption[]): CourseOffering[] {
  const out: CourseOffering[] = [];
  for (const option of options) {
    const level = courseLevelOf(option);
    if (!level) continue;
    const base = { option, level, country: option.node.countryDestination };
    const providers = validNextSteps(index, option.node.id).filter((s) => s.node.type === 'institution');
    if (providers.length === 0) {
      out.push({ ...base, key: option.node.id, instId: null, instName: null, costMYR: option.node.cost?.minMYR ?? null, months: option.node.duration?.minMonths ?? null });
    }
    for (const p of providers) {
      out.push({ ...base, key: `${option.node.id}@${p.node.id}`, instId: p.node.id, instName: p.node.name, costMYR: p.edge.offeringCostMYR ?? null, months: p.edge.offeringDurationMonths ?? null });
    }
  }
  return out.sort((a, b) => (a.costMYR ?? Infinity) - (b.costMYR ?? Infinity) || (a.instName ?? a.option.node.name).localeCompare(b.instName ?? b.option.node.name));
}

/** The one-stage pathway for an offering, as the canvas takes it. */
export const chainForOffering = (o: CourseOffering): ChainStep[] => [{ graphNodeId: o.option.node.id, institution: o.instId ? { kind: 'real', instId: o.instId } : { kind: 'none' } }];

export interface ProgrammeMatch {
  nodeId: string;
  name: string;
  level: CourseLevel;
  country: Country;
  providers: number;
  matchedOn: string | null;
  score: number;
}

export const MAX_PROGRAMME_RESULTS = 6;

/** The next-step programmes matching the typed text, by name, short name or level ("diploma", "foundation business"). */
export function searchProgrammes(rawQuery: string, index: GraphIndex, options: StepOption[], limit = MAX_PROGRAMME_RESULTS): ProgrammeMatch[] {
  const query = normalise(rawQuery);
  if (query.length < MIN_QUERY_LENGTH) return [];
  const tokens = query.split(' ');
  const out: ProgrammeMatch[] = [];
  for (const option of courseOptions(options)) {
    const level = courseLevelOf(option)!;
    const nameScore = scoreText(normalise(option.node.name), query, tokens);
    let best = nameScore;
    let matchedOn: string | null = null;
    for (const alias of PROGRAMME_SEARCH_ALIASES[option.node.id] ?? []) {
      // A very short alias ("ib", "sam") must be typed whole, not matched as the start of another word.
      const text = normalise(alias);
      const s = text.length <= 3 ? (text === query ? 98 : 0) : scoreText(text, query, tokens) - 2;
      if (s > best) {
        best = s;
        matchedOn = alias;
      }
    }
    // Only a match from the start of a word counts: "acca" must not find "baccalaureate".
    if (best < 58) continue;
    const providers = validNextSteps(index, option.node.id).filter((s) => s.node.type === 'institution').length;
    out.push({ nodeId: option.node.id, name: option.node.name, level, country: option.node.countryDestination, providers, matchedOn: nameScore >= best ? null : matchedOn, score: best });
  }
  return out
    .sort((a, b) => b.score - a.score || COURSE_LEVEL_ORDER.indexOf(a.level) - COURSE_LEVEL_ORDER.indexOf(b.level) || a.name.localeCompare(b.name))
    .slice(0, limit);
}
