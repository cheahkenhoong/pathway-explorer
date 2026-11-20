/**
 * SAMPLE programme listing for a University Showcase screen (APU, Universiti Malaya, Taylor's …), per field
 * of study and study level (Foundation, Diploma, Degree, Master). Degree and Master's get three programmes:
 * the university's own offering as recorded in the fee data plus two named variants from the mock course
 * catalogue (graph/courses.ts). As on the canvas, a course is a display-only refinement of the university's
 * offering, so every programme at a level carries the recorded fee and duration. Foundation and Diploma have
 * no course catalogue, so each shows the single recorded programme.
 */
import fields from '../pathway-data/fields.json';
import { intakeMonthsFor } from '../data/recommendPlaceholders';
import { intakeMonthsLabel } from '../data/intake';
import type { UniShowcase } from '../data/uniShowcases';
import { buildCourseId, coursesFor } from './courses';
import { universities } from './pathwayData';
import type { GraphIndex } from './traversal';

export type ShowcaseLevel = 'foundation' | 'diploma' | 'degree' | 'master';

export const SHOWCASE_LEVELS: ShowcaseLevel[] = ['foundation', 'diploma', 'degree', 'master'];

export const SHOWCASE_LEVEL_LABEL: Record<ShowcaseLevel, string> = {
  foundation: 'Foundation',
  diploma: 'Diploma',
  degree: 'Degree',
  master: 'Master',
};

/** How a programme's level reads on its card. */
export const SHOWCASE_LEVEL_DESCRIPTION: Record<ShowcaseLevel, string> = {
  foundation: 'Foundation programme',
  diploma: 'Diploma',
  degree: "Bachelor's degree",
  master: "Master's degree",
};

export interface ShowcaseProgramme {
  id: string;
  level: ShowcaseLevel;
  name: string;
  /** The specialisation this variant leans into; null for the university's own general programme. */
  focus: string | null;
  /** Round-trips through the canvas's course picker (graph/courses.ts buildCourseId); null where the
   * canvas has no course choice (Foundation, Diploma). */
  courseId: string | null;
  months: number;
  feeMYR: number;
  entry: string;
  intro: string;
  intakes: string;
}

export interface ShowcaseEntryRoute {
  kind: 'Foundation' | 'Diploma';
  name: string;
  months: number;
  feeMYR: number;
}

export interface ShowcaseFieldListing {
  fieldId: string;
  fieldName: string;
  level: ShowcaseLevel;
  programmes: ShowcaseProgramme[];
  /** Foundation/Diploma ways in, shown beside Degree programmes only. */
  entryRoutes: ShowcaseEntryRoute[];
}

const FIELD_NAME = new Map(fields.map((f) => [f.id, f.name]));

const nodeFor = (level: ShowcaseLevel, fieldId: string) => `${level}-${fieldId}`;

export function showcaseOffering(index: GraphIndex, instId: string, level: ShowcaseLevel, fieldId: string) {
  const edge = (index.outgoing[nodeFor(level, fieldId)] ?? []).find((e) => e.to === instId);
  if (!edge || edge.offeringCostMYR === undefined || edge.offeringDurationMonths === undefined) return null;
  return { edge, feeMYR: edge.offeringCostMYR, months: edge.offeringDurationMonths };
}

/** The study levels the university teaches this field at, lowest first. */
export function showcaseLevelsFor(index: GraphIndex, instId: string, fieldId: string): ShowcaseLevel[] {
  return SHOWCASE_LEVELS.filter((level) => showcaseOffering(index, instId, level, fieldId) !== null);
}

/** Fields the university teaches at any level, in the app's own order. */
export function showcaseFieldIds(index: GraphIndex, instId: string): string[] {
  return fields.map((f) => f.id).filter((id) => showcaseLevelsFor(index, instId, id).length > 0);
}

const BASIC_ENTRY: Record<'foundation' | 'diploma', string> = {
  foundation: 'SPM or equivalent with at least 5 credits including English and Mathematics (some tracks also need a science subject).',
  diploma: 'SPM or equivalent with at least 3 credits including English and Mathematics.',
};

export function showcaseListingFor(
  index: GraphIndex,
  uni: Pick<UniShowcase, 'instId' | 'intakeKey' | 'shortName'>,
  fieldId: string,
  level: ShowcaseLevel,
): ShowcaseFieldListing | null {
  const { instId } = uni;
  const offer = showcaseOffering(index, instId, level, fieldId);
  if (!offer) return null;
  const fieldName = FIELD_NAME.get(fieldId) ?? fieldId;
  const sector = universities.find((u) => `inst-${u.id}` === instId)?.scholarship_profile === 'PUBLIC' ? 'public' : 'private';
  const intakes = intakeMonthsLabel(intakeMonthsFor('MY', uni.intakeKey, sector));
  const institutionName = index.graph.nodes[instId]?.name ?? uni.shortName;

  let programmes: ShowcaseProgramme[];
  if (level === 'foundation' || level === 'diploma') {
    const name = offer.edge.offeringCourseName ?? `${SHOWCASE_LEVEL_LABEL[level]} in ${fieldName}`;
    const lead = level === 'foundation' ? 'A one-year foundation' : 'A diploma';
    programmes = [
      {
        id: `${level}:${fieldId}`,
        level,
        name,
        focus: null,
        courseId: null,
        months: offer.months,
        feeMYR: offer.feeMYR,
        entry: BASIC_ENTRY[level],
        intro: `${lead} at ${institutionName} that prepares you for degree programmes in ${fieldName.toLowerCase()}.`,
        intakes,
      },
    ];
  } else {
    const options = coursesFor({
      fieldId,
      fieldDisplayName: fieldName,
      level,
      institutionGraphNodeId: instId,
      institutionName,
      offeringCourseName: offer.edge.offeringCourseName ?? null,
    });
    programmes = options.slice(0, 3).map((o) => ({
      id: `${level}:${fieldId}:${o.slot}`,
      level,
      name: o.name,
      focus: o.modifier,
      courseId: buildCourseId(nodeFor(level, fieldId), instId, o.slot),
      months: offer.months,
      feeMYR: offer.feeMYR,
      entry: o.entryRequirements,
      intro: o.intro,
      intakes,
    }));
  }

  const entryRoutes: ShowcaseEntryRoute[] = [];
  if (level === 'degree') {
    for (const kind of ['foundation', 'diploma'] as const) {
      const o = showcaseOffering(index, instId, kind, fieldId);
      if (o) entryRoutes.push({ kind: kind === 'foundation' ? 'Foundation' : 'Diploma', name: o.edge.offeringCourseName ?? SHOWCASE_LEVEL_LABEL[kind], months: o.months, feeMYR: o.feeMYR });
    }
  }
  return { fieldId, fieldName, level, programmes, entryRoutes };
}
