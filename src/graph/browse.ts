/**
 * "Pick and Choose": browsing instead of searching. By field (every field of study at a level) or by university (every university and
 * college in a country, narrowed by field or name). Pure, so it is easy to test.
 */
import { validNextSteps } from './traversal';
import type { GraphIndex, StepOption } from './traversal';
import { FIELD_CATALOG } from './fieldCatalog';
import { courseLevelOf, courseOfferings, courseOptions, COURSE_LEVEL_ORDER, NO_COLLEGE_PREU } from './programmeSearch';
import type { CourseLevel, CourseOffering } from './programmeSearch';
import { searchableFieldsFor } from './searchableFields';
import { searchUniversities, searchableUniversitiesFor } from './universitySearch';
import type { SearchableUniversity } from './universitySearch';
import { buildUniInfo } from './recommendCandidates';
import { isFieldSearch } from './fieldSearch';
import { FOS_GROUPS } from '../data/recommendPlaceholders';
import type { Dest } from '../engines/recommendTypes';

export type BrowseLevel = 'degree' | CourseLevel;

/** The levels a student can browse from here: a degree, and whichever shorter courses follow their starting point. */
export function browseLevels(options: StepOption[], canDegree = true): BrowseLevel[] {
  const present = new Set(courseOptions(options).map((o) => courseLevelOf(o)));
  return [...(canDegree ? (['degree'] as const) : []), ...COURSE_LEVEL_ORDER.filter((l) => present.has(l))];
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
  if (level === 'degree') return { programmes: [], countries: COUNTRY_ORDER, areas: inAreas(new Set(searchableFieldsFor(index).map((f) => f.id).filter((id) => !degreeFields || degreeFields.has(id)))) };
  const here = courseOptions(options).filter((o) => courseLevelOf(o) === level && !NO_COLLEGE_PREU.has(o.node.id));
  const known = new Set(FIELD_CATALOG.map((f) => f.id));
  return {
    programmes: byProgramme(here.filter((o) => !o.node.field || !known.has(o.node.field))),
    countries: COUNTRY_ORDER.filter((c) => here.some((o) => o.node.countryDestination === c)),
    areas: inAreas(new Set(here.flatMap((o) => (o.node.field && known.has(o.node.field) ? [o.node.field] : [])))),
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
}

/** One offer per university and college in `all` (already limited to what can follow the stage). */
export function uniOffers(index: GraphIndex, options: StepOption[], all: readonly BrowseUniversity[], canDegree: boolean): Map<string, UniOffer> {
  const byUni = new Map<string, CourseOffering[]>();
  for (const o of courseOfferings(index, options)) if (o.instId) byUni.set(o.instId, [...(byUni.get(o.instId) ?? []), o]);
  const tops = new Set(FIELD_CATALOG.filter((f) => validNextSteps(index, `diploma-${f.id}`).some((s) => s.node.id === `uk-degree-topup-${f.id}`)).map((f) => f.id));
  return new Map(
    all.map((uni) => {
      const courses = byUni.get(uni.id) ?? [];
      const degreeFields = canDegree ? uni.fieldIds : [];
      const topUpFields = canDegree ? [...tops].filter((f) => !degreeFields.includes(f) && courses.some((c) => c.option.node.id === `diploma-${f}`)) : [];
      const present = new Set(courses.map((c) => c.level));
      const levels: BrowseLevel[] = [...(degreeFields.length + topUpFields.length > 0 ? (['degree'] as const) : []), ...COURSE_LEVEL_ORDER.filter((l) => present.has(l))];
      return [uni.id, { degreeFields, topUpFields, courses, levels }];
    }),
  );
}

/** The fields a university offers at a level, and its programmes there that belong to no single field. */
export function uniAtLevel(offer: UniOffer, level: BrowseLevel): { areas: FieldArea[]; programmes: BrowseProgramme[] } {
  if (level === 'degree') return { areas: inAreas(new Set([...offer.degreeFields, ...offer.topUpFields])), programmes: [] };
  const here = offer.courses.filter((c) => c.level === level);
  const known = new Set(FIELD_CATALOG.map((f) => f.id));
  const field = (c: CourseOffering) => c.option.node.field;
  return {
    areas: inAreas(new Set(here.flatMap((c) => (field(c) && known.has(field(c)!) ? [field(c)!] : [])))),
    programmes: byProgramme(here.filter((c) => !field(c) || !known.has(field(c)!)).map((c) => c.option)),
  };
}
