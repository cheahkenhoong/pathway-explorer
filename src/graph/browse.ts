/**
 * "Pick and Choose": browsing instead of searching. By field (every field of study at a level) or by university (every university and
 * college in a country, narrowed by field or name). Pure, so it is easy to test.
 */
import { validNextSteps } from './traversal';
import type { GraphIndex, StepOption } from './traversal';
import { FIELD_CATALOG } from './fieldCatalog';
import { courseLevelOf, courseOfferings, courseOptions, COURSE_LEVEL_ORDER, NO_COLLEGE_PREU } from './programmeSearch';
import { typeBucketFor } from './stepBuckets';
import type { CourseLevel, CourseOffering } from './programmeSearch';
import { searchableFieldsFor } from './searchableFields';
import { searchUniversities, searchableUniversitiesFor } from './universitySearch';
import type { SearchableUniversity } from './universitySearch';
import { buildUniInfo } from './recommendCandidates';
import { isFieldSearch } from './fieldSearch';
import { FOS_GROUPS } from '../data/recommendPlaceholders';
import type { Dest } from '../engines/recommendTypes';

/** A degree reached through one stage first: "Foundation → Degree". Only offered from a school start, where the stage before the degree is a choice. */
export type ViaLevel = 'foundation-degree' | 'diploma-degree';
export type BrowseLevel = 'degree' | CourseLevel | ViaLevel;

const VIA_STAGE: Record<ViaLevel, CourseLevel> = { 'foundation-degree': 'foundation', 'diploma-degree': 'diploma' };
export const VIA_LEVELS = Object.keys(VIA_STAGE) as ViaLevel[];
export const isViaLevel = (l: BrowseLevel): l is ViaLevel => l in VIA_STAGE;
/** The stage a "X → Degree" level goes through (null for any other level). */
export const viaStageOf = (l: BrowseLevel): CourseLevel | null => (isViaLevel(l) ? VIA_STAGE[l] : null);

/** Certificate and Professional are left to Build: Pick and Choose offers neither as a level. (ACCA is still listed under Business: see withProfessionalFields.) */
const BUILD_ONLY_LEVELS: ReadonlySet<CourseLevel> = new Set(['certificate', 'professional']);

/** The order from a school start: through a Foundation or a Diploma to a degree, then a Diploma or Pre-U on its own. ("Pre-U → Degree" is no choice: any Pre-U can lead to any degree.) */
const SCHOOL_LADDER: BrowseLevel[] = ['foundation-degree', 'diploma-degree', 'diploma', 'preu'];

/**
 * The levels a student can browse from here. From a school start they read as pathways (Pre-U → Degree, Foundation → Degree, Diploma → Degree,
 * Diploma, Pre-U); from anywhere else, a degree and whichever shorter courses follow their starting point.
 */
export function browseLevels(options: StepOption[], canDegree = true, fromSchool = false): BrowseLevel[] {
  const present = new Set(courseOptions(options).map((o) => courseLevelOf(o)));
  if (fromSchool) {
    const ladder = SCHOOL_LADDER.filter((l) => {
      const stage = viaStageOf(l) ?? (l as CourseLevel);
      return present.has(stage) && (!isViaLevel(l) || canDegree);
    });
    if (ladder.length > 0) return ladder;
  }
  const all = [...(canDegree ? (['degree'] as const) : []), ...COURSE_LEVEL_ORDER.filter((l) => present.has(l))];
  const kept = all.filter((l) => !(l !== 'degree' && BUILD_ONLY_LEVELS.has(l as CourseLevel)));
  return kept.length > 0 ? kept : all;
}

/** The fields with a UK top-up year after a Diploma: the only way a Diploma leads on to an overseas degree. */
function topUpFieldIds(index: GraphIndex): Set<string> {
  return new Set(FIELD_CATALOG.filter((f) => validNextSteps(index, `diploma-${f.id}`).some((s) => s.node.id === `uk-degree-topup-${f.id}`)).map((f) => f.id));
}

/** The degree fields reachable by going through `stage` first (the fields of the degrees that follow it). */
function viaFields(index: GraphIndex, options: StepOption[], stage: CourseLevel): Set<string> {
  const out = new Set<string>();
  for (const o of courseOptions(options).filter((x) => courseLevelOf(x) === stage)) {
    for (const next of validNextSteps(index, o.node.id)) if (next.node.type !== 'institution' && next.node.field && typeBucketFor(next) === 'degree') out.add(next.node.field);
  }
  return out;
}

/** ACCA and the like sit under their field (Business, next to Accounting) instead of under a Professional level of their own. */
function professionalFieldIds(options: StepOption[]): string[] {
  const known = new Set(FIELD_CATALOG.map((f) => f.id));
  return courseOptions(options).flatMap((o) => (courseLevelOf(o) === 'professional' && o.node.field && known.has(o.node.field) ? [o.node.field] : []));
}

export interface FieldArea {
  name: string;
  fields: { id: string; name: string }[];
}

/** A programme without its country: the UK and Australian versions of a Foundation track are the same choice, narrowed by country next. */
export interface BrowseProgramme {
  /** The graph node ids behind it, one per country that has it. */
  ids: string[];
  name: string;
  countries: Dest[];
}

/** "UK Foundation (Arts track)" and "Navitas Pathway Programme — AU" without their country. */
export const programmeName = (name: string): string => name.replace(/^(UK|AU) /, '').replace(/ — (UK|AU|United Kingdom|Australia)$/, '');

const COUNTRY_ORDER: Dest[] = ['MY', 'UK', 'AU'];

function byProgramme(options: StepOption[]): BrowseProgramme[] {
  const out = new Map<string, BrowseProgramme>();
  for (const o of options) {
    const name = programmeName(o.node.name);
    const entry = out.get(name) ?? { ids: [], name, countries: [] };
    entry.ids.push(o.node.id);
    if (!entry.countries.includes(o.node.countryDestination)) entry.countries.push(o.node.countryDestination);
    entry.countries.sort((a, b) => COUNTRY_ORDER.indexOf(a) - COUNTRY_ORDER.indexOf(b));
    out.set(name, entry);
  }
  return [...out.values()];
}

export interface FieldBrowse {
  /** Programmes at this level that belong to no single field (A-Level, a Foundation track, ACCA…). */
  programmes: BrowseProgramme[];
  /** The countries this level is offered in (programmes and fields together). */
  countries: Dest[];
  /** The fields offered at this level, grouped by area. */
  areas: FieldArea[];
}

const inAreas = (ids: ReadonlySet<string>): FieldArea[] =>
  FOS_GROUPS.map((g) => ({
    name: g.name,
    fields: g.fieldIds.filter((id) => ids.has(id)).map((id) => ({ id, name: FIELD_CATALOG.find((f) => f.id === id)?.name ?? id })),
  })).filter((area) => area.fields.length > 0);

export function browseByField(index: GraphIndex, options: StepOption[], level: BrowseLevel, degreeFields: ReadonlySet<string> | null = null): FieldBrowse {
  const pro = professionalFieldIds(options);
  const degrees = new Set(searchableFieldsFor(index).map((f) => f.id).filter((id) => !degreeFields || degreeFields.has(id)));
  if (level === 'degree') return { programmes: [], countries: COUNTRY_ORDER, areas: inAreas(new Set([...degrees, ...pro])) };
  const via = viaStageOf(level);
  if (via) {
    const reached = viaFields(index, options, via);
    // Through a Diploma: the fields with a UK top-up, or a Malaysian university that teaches both the Diploma and the degree.
    if (via === 'diploma') {
      const tops = topUpFieldIds(index);
      const diplomaOfferedBy = new Set(courseOfferings(index, options).filter((o) => o.level === 'diploma' && o.instId).map((o) => `${o.instId}|${o.option.node.id}`));
      const sameUni = new Set(searchableUniversitiesFor(index).filter((u) => u.dest === 'MY').flatMap((u) => u.fieldIds.filter((f) => diplomaOfferedBy.has(`${u.id}|diploma-${f}`))));
      for (const id of [...reached]) if (!tops.has(id) && !sameUni.has(id)) reached.delete(id);
    }
    return { programmes: [], countries: COUNTRY_ORDER, areas: inAreas(new Set([...[...degrees].filter((id) => reached.has(id)), ...pro])) };
  }
  const here = courseOptions(options).filter((o) => courseLevelOf(o) === level && !NO_COLLEGE_PREU.has(o.node.id));
  const known = new Set(FIELD_CATALOG.map((f) => f.id));
  return {
    programmes: byProgramme(here.filter((o) => !o.node.field || !known.has(o.node.field))),
    countries: COUNTRY_ORDER.filter((c) => here.some((o) => o.node.countryDestination === c)),
    areas: inAreas(new Set([...here.flatMap((o) => (o.node.field && known.has(o.node.field) ? [o.node.field] : [])), ])),
  };
}

export type UniSort = 'qs' | 'name';

export interface BrowseUniversity extends SearchableUniversity {
  qsWorld: number | null;
}

/** Every university and college, each with its QS world ranking (null when unranked). */
export function allUniversities(index: GraphIndex): BrowseUniversity[] {
  return searchableUniversitiesFor(index).map((u) => ({ ...u, qsWorld: buildUniInfo(index, u.id, u.dest)?.qsWorld ?? null }));
}

/** One country's universities, narrowed to those teaching `fieldId` and matching `query`, by QS ranking (unranked last) or name. */
export function browseUniversities(all: readonly BrowseUniversity[], dest: Dest, fieldId: string | null, query: string, sort: UniSort): BrowseUniversity[] {
  const matches = isFieldSearch(query) ? new Set(searchUniversities(query, all, all.length).map((m) => m.uniId)) : null;
  const byName = (a: BrowseUniversity, b: BrowseUniversity) => a.name.localeCompare(b.name);
  const byQs = (a: BrowseUniversity, b: BrowseUniversity) => (a.qsWorld ?? Number.MAX_SAFE_INTEGER) - (b.qsWorld ?? Number.MAX_SAFE_INTEGER) || byName(a, b);
  return all
    .filter((u) => u.dest === dest && (fieldId === null || u.fieldIds.includes(fieldId)) && (matches === null || matches.has(u.id)))
    .sort(sort === 'qs' ? byQs : byName);
}

/** What one university offers from the student's stage, by level: used by both the university list and the university's own screen. */
export interface UniOffer {
  /** The degree fields it teaches, and those only reached by a Diploma there plus a UK top-up. */
  degreeFields: string[];
  topUpFields: string[];
  /** Its courses short of a degree (or beyond one). */
  courses: CourseOffering[];
  levels: BrowseLevel[];
  /** From a school start: the degree fields it teaches that can be reached through each of Foundation and Diploma. */
  viaFields: Partial<Record<ViaLevel, string[]>>;
}

/** One offer per university and college in `all` (already limited to what can follow the stage). */
export function uniOffers(index: GraphIndex, options: StepOption[], all: readonly BrowseUniversity[], canDegree: boolean, fromSchool = false): Map<string, UniOffer> {
  const byUni = new Map<string, CourseOffering[]>();
  for (const o of courseOfferings(index, options)) if (o.instId) byUni.set(o.instId, [...(byUni.get(o.instId) ?? []), o]);
  const tops = topUpFieldIds(index);
  const reached = fromSchool && canDegree ? Object.fromEntries(VIA_LEVELS.map((l) => [l, viaFields(index, options, VIA_STAGE[l])])) as Record<ViaLevel, Set<string>> : null;
  return new Map(
    all.map((uni) => {
      const courses = byUni.get(uni.id) ?? [];
      const degreeFields = canDegree ? uni.fieldIds : [];
      const topUpFields = canDegree ? [...tops].filter((f) => !degreeFields.includes(f) && courses.some((c) => c.option.node.id === `diploma-${f}`)) : [];
      const present = new Set(courses.map((c) => c.level));
      // A Diploma leads on to a degree in two ways: a Malaysian university's own Diploma, then its degree in the same field; or a UK top-up year
      // (at the UK university where one ends, or at a college whose Diploma starts one). No other route starts with a Diploma.
      const diplomaLeads = (f: string) =>
        uni.dest === 'UK' ? tops.has(f) && (index.outgoing[`uk-degree-topup-${f}`] ?? []).some((e) => e.to === uni.id) : uni.dest === 'MY' && courses.some((c) => c.option.node.id === `diploma-${f}`);
      const viaHere: Partial<Record<ViaLevel, string[]>> = reached ? Object.fromEntries(VIA_LEVELS.map((l) => [l, degreeFields.filter((f) => reached[l].has(f) && (l !== 'diploma-degree' || diplomaLeads(f)))])) : {};
      const all: BrowseLevel[] = [...(degreeFields.length + topUpFields.length > 0 ? (['degree'] as const) : []), ...COURSE_LEVEL_ORDER.filter((l) => present.has(l))];
      const ladder = reached ? SCHOOL_LADDER.filter((l) => (isViaLevel(l) ? (viaHere[l]?.length ?? 0) + (l === 'diploma-degree' ? topUpFields.length : 0) > 0 : present.has(l as CourseLevel))) : [];
      const kept = all.filter((l) => !(l !== 'degree' && BUILD_ONLY_LEVELS.has(l as CourseLevel)));
      const levels = ladder.length > 0 ? ladder : kept.length > 0 ? kept : all;
      return [uni.id, { degreeFields, topUpFields, courses, levels, viaFields: viaHere }];
    }),
  );
}

/** The fields a university offers at a level, and its programmes there that belong to no single field. */
export function uniAtLevel(offer: UniOffer, level: BrowseLevel): { areas: FieldArea[]; programmes: BrowseProgramme[] } {
  const known = new Set(FIELD_CATALOG.map((f) => f.id));
  const field = (c: CourseOffering) => c.option.node.field;
  const pro = offer.courses.filter((c) => c.level === 'professional').flatMap((c) => (field(c) && known.has(field(c)!) ? [field(c)!] : []));
  if (level === 'degree') return { areas: inAreas(new Set([...offer.degreeFields, ...offer.topUpFields, ...pro])), programmes: [] };
  if (isViaLevel(level)) return { areas: inAreas(new Set([...(offer.viaFields[level] ?? []), ...(level === 'diploma-degree' ? offer.topUpFields : []), ...pro])), programmes: [] };
  const here = offer.courses.filter((c) => c.level === level);
  return {
    areas: inAreas(new Set([...here.flatMap((c) => (field(c) && known.has(field(c)!) ? [field(c)!] : [])), ])),
    programmes: byProgramme(here.filter((c) => !field(c) || !known.has(field(c)!)).map((c) => c.option)),
  };
}
