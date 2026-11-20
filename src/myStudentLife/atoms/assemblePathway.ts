// =============================================================================
// CONTENT ATOM INDEX + PATHWAY ASSEMBLY
// =============================================================================
// Assembles a "My Student Life" story from atoms rather than storing one story
// per pathway. Ported from the provided index.js — logic unchanged, typed.
// =============================================================================
import { disciplinesA } from './disciplines-a';
import { disciplinesB } from './disciplines-b';
import { preU, transitions } from './transitions';
import { places } from './places';
import { institutions } from './institutions';
import type {
  AssembledPathway,
  ColdOpenScreen,
  StudyStop,
  DisciplineAtom,
  InstitutionAtom,
  PathwayStage,
  PlaceAtom,
  StudentAtomInfo,
  TransitionAtom,
} from './types';

export const disciplines: Record<string, DisciplineAtom> = { ...disciplinesA, ...disciplinesB };

// Stamp each preU/transition atom with its own map key as `.id` — MediaSlot needs a stable id to
// key its "copy media config" export on, and these two atom shapes (unlike places/institutions)
// don't carry one natively in the provided content files.
for (const [key, atom] of Object.entries(preU)) atom.id = key;
for (const [key, atom] of Object.entries(transitions)) atom.id = key;

export { preU, transitions, places, institutions };

// -----------------------------------------------------------------------------
// assemblePathway
// -----------------------------------------------------------------------------
/** Every university on the pathway, in order. A stage with no university picked yet is skipped, and consecutive stages at the same
 * university become one stop. */
function buildStops(stages: PathwayStage[]): StudyStop[] {
  const stops: StudyStop[] = [];
  for (const stage of stages) {
    const institutionAtom = stage.institutionId ? institutions[stage.institutionId] : undefined;
    if (!institutionAtom) continue;
    const previous = stops[stops.length - 1];
    if (previous && previous.institutionAtom.id === institutionAtom.id) {
      previous.levels.push(stage.level);
      previous.years += stage.years;
    } else {
      stops.push({ institutionAtom, levels: [stage.level], startYear: stage.startYear, years: stage.years });
    }
  }
  return stops;
}

export function assemblePathway(stages: PathwayStage[], student: StudentAtomInfo = {}): AssembledPathway {
  const first = stages[0];
  const last = stages[stages.length - 1];

  const disc = last.programmeCode ? disciplines[last.programmeCode] : undefined;
  const inst = (first.institutionId && institutions[first.institutionId]) || null;
  const lastInst = (last.institutionId && institutions[last.institutionId]) || null;
  const lastPlace = (lastInst && places[lastInst.placeId]) || null;
  const stops = buildStops(stages);

  return {
    coldOpen: buildColdOpen(stages, student, disc, lastInst, stops),
    arriving: {
      screen: 'Arriving',
      institutionAtom: inst,
      placeAtom: (inst && places[inst.placeId]) || null,
      transitionAtom: pickArrivalTransition(stages),
      preUAtom: first.level === 'preU' && first.programmeCode ? (preU[first.programmeCode] ?? null) : null,
      stops: stops.map((s) => ({ ...s, placeAtom: places[s.institutionAtom.placeId] ?? null })),
    },
    chapterOne: { screen: 'Chapter One', disciplineBeat: disc?.chapterOne, coverage: coverage(disc, lastInst, lastPlace) },
    theTurn: { screen: 'The Turn', disciplineBeat: disc?.theTurn, transitionAtom: pickMidTransition(stages) },
    becoming: { screen: 'Becoming', disciplineBeat: disc?.becoming, transitionAtom: transitions['TRANS-INTERNSHIP'] },
    andThen: {
      screen: 'And Then',
      disciplineBeat: disc?.andThen,
      transitionAtom: transitions['TRANS-GRAD'],
      openDoors: openDoors(lastInst),
    },
    // Every university on the pathway and the city it is in, each once.
    realTalk: [
      ...(disc?.realTalk || []),
      ...(stops.length > 0 ? stops : lastInst ? [{ institutionAtom: lastInst }] : []).flatMap((s) => s.institutionAtom.realTalk),
      ...[...new Set((stops.length > 0 ? stops.map((s) => s.institutionAtom.placeId) : lastInst ? [lastInst.placeId] : []))].flatMap((id) => places[id]?.realTalk ?? []),
    ],
  };
}

// ---- cold open --------------------------------------------------------------
// Calendar years, never ages or semester numbers — "it's 2026, by 2031 you'll hold X" anchors the
// student against the real calendar they'll actually live through, rather than an age they'd have
// to do their own arithmetic to place. Future-self continuity is the mechanism; abstraction kills
// it. No specific graduation MONTH here (only "September" is real registration season, and even
// that varies by institution/intake) — this app tracks no intake-month data anywhere, and an
// invented one would be exactly the fabricated precision this codebase avoids elsewhere (see
// ChainSummary's own "indicative only, never presented as precise").
/** The social-app redesign's hero headline — "Your journey to becoming a {field} expert starts
 * here with {institution}", falling back gracefully through every combination of missing
 * discipline/institution atoms down to a bare "Your new chapter starts here." (never nothing). */
function buildColdOpenTitle(disc: DisciplineAtom | undefined, inst: InstitutionAtom | null, stops: StudyStop[]): string {
  // A pathway through several universities names them all, in order, rather than only the last.
  if (stops.length > 1) {
    const route = stops.map((s) => s.institutionAtom.name).join(', then ');
    return disc ? `Your journey to becoming a ${disc.label} expert starts here with ${route}` : `Your new chapter starts here with ${route}`;
  }
  if (disc && inst) return `Your journey to becoming a ${disc.label} expert starts here with ${inst.name}`;
  if (inst) return `Your new chapter starts here with ${inst.name}`;
  if (disc) return `Your journey to becoming a ${disc.label} expert starts here`;
  return 'Your new chapter starts here';
}

function buildColdOpen(stages: PathwayStage[], student: StudentAtomInfo, disc: DisciplineAtom | undefined, inst: InstitutionAtom | null, stops: StudyStop[]): ColdOpenScreen {
  const first = stages[0];
  const last = stages[stages.length - 1];
  const graduationYear = last.startYear + last.years;
  const cities = [...new Set(stages.map((s) => (s.institutionId && institutions[s.institutionId]?.city) || null).filter((c): c is string => Boolean(c)))];
  const lines = [
    `It's ${first.startYear}.`,
    `By ${graduationYear}, you'll hold ${inst?.awardPhrase || `a degree in ${disc?.label ?? 'your field'}`}.`,
  ];
  if (cities.length > 1) {
    lines.push(`You'll have lived in ${cities.length} cities to get there — ${cities.join(', ')}.`);
  }
  return { title: buildColdOpenTitle(disc, inst, stops), lines, totalYears: stages.reduce((n, s) => n + s.years, 0), student, institutionAtom: inst, stops };
}

// ---- transition selection ---------------------------------------------------
// Always resolves to a real transition — living away from home is the one universal experience
// almost every pathway shares (see TRANS-HOME-CAMPUS's own "P1 — highest emotional weight in most
// Malaysian pathways" doc comment), so an unmapped institution (this stub set only covers a
// handful of real ones) falls back to it rather than leaving Arriving with nothing at all.
function pickArrivalTransition(stages: PathwayStage[]): TransitionAtom | null {
  const s = stages[0];
  const inst = s.institutionId ? institutions[s.institutionId] : undefined;
  if (inst?.requiresRelocation && (inst.region === 'Sarawak' || inst.region === 'Sabah')) {
    return transitions['TRANS-PEN-SWK'];
  }
  return transitions['TRANS-HOME-CAMPUS'];
}

// Same "always resolve to something" reasoning as pickArrivalTransition above — when either end's
// institution isn't in this stub set, TRANS-PREU-DEGREE (same-country, generic) is the safest
// default rather than an empty "The Turn" screen.
function pickMidTransition(stages: PathwayStage[]): TransitionAtom | null {
  if (stages.length < 2) return transitions['TRANS-PREU-DEGREE'];
  const firstInstitutionId = stages[0].institutionId;
  const lastInstitutionId = stages[stages.length - 1].institutionId;
  const a = firstInstitutionId ? institutions[firstInstitutionId] : undefined;
  const b = lastInstitutionId ? institutions[lastInstitutionId] : undefined;
  if (!a || !b) return transitions['TRANS-PREU-DEGREE'];
  if (a.country === b.country) return transitions['TRANS-PREU-DEGREE'];
  if (a.parentInstitutionId === b.id || b.parentInstitutionId === a.id) {
    return transitions['TRANS-BRANCH-PARENT'];
  }
  if (b.country === 'United Kingdom') return transitions['TRANS-KL-UK'];
  if (b.country === 'Australia') return transitions['TRANS-KL-AU'];
  return transitions['TRANS-2PLUS1'];
}

// ---- the escalator ----------------------------------------------------------
// The aspiration in a modest-looking pathway is often the door it opens, not
// the destination chosen. Surface it at the end of the last chapter.
function openDoors(inst: InstitutionAtom | null): AssembledPathway['andThen']['openDoors'] {
  if (!inst) return [];
  const doors: AssembledPathway['andThen']['openDoors'] = [];
  if (inst.parentInstitutionId) {
    const parent = institutions[inst.parentInstitutionId];
    if (parent) {
      doors.push({
        type: 'continuation',
        line:
          `This is ${parent.country === 'Australia' ? 'an Australian' : `a ${parent.country}`} degree. ` +
          `${parent.city} is a continuation, not a new application.`,
        target: parent.id,
      });
    }
  }
  if (inst.dualAward) doors.push({ type: 'dualAward', line: inst.dualAward });
  return doors;
}

// ---- graceful degradation ---------------------------------------------------
// Sparse coverage must look deliberate, not broken. Never render an empty state.
function coverage(
  disc: DisciplineAtom | undefined,
  inst: InstitutionAtom | null,
  place: PlaceAtom | null,
): AssembledPathway['chapterOne']['coverage'] {
  const have = [disc, inst, place].filter(Boolean).length;
  if (have === 3) return { level: 'full' };
  if (have === 2) {
    return { level: 'partial', note: 'Fewer students have walked this exact route, so some of this is general to the field.' };
  }
  return {
    level: 'sparse',
    note:
      "This is a less-travelled pathway. Here's what we know about the field — " +
      "and if you've studied here, we'd like to hear from you.",
  };
}
