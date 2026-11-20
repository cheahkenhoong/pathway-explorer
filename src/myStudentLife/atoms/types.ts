// =============================================================================
// CONTENT ATOM SHAPES
// =============================================================================
// Types only — no content lives here. Matches the shapes disciplines-a.ts/
// disciplines-b.ts/transitions.ts/places.ts/institutions.ts/index.ts already use;
// added on top of the provided content rather than restructuring it.
// =============================================================================

export interface MediaSlot {
  label: string;
}

export type Confidence = 'high' | 'medium' | 'low';

export interface ChapterBeat {
  title: string;
  body: string;
  mediaSlots?: MediaSlot[];
}

export interface DisciplineAtom {
  label: string;
  years: number;
  chapterOne: ChapterBeat;
  theTurn: ChapterBeat;
  becoming: ChapterBeat;
  andThen: ChapterBeat;
  realTalk: string[];
}

export interface PreUAtom {
  /** Stamped on at import time from the preU map's own key (see assemblePathway.ts) — not part
   * of the original content shape, purely so MediaSlot has a stable id to key its export on. */
  id?: string;
  label: string;
  duration: string;
  body: string;
  mediaSlots?: MediaSlot[];
  realTalk: string[];
}

export interface TransitionAtom {
  /** Stamped on at import time from the transitions map's own key (see assemblePathway.ts) —
   * same reasoning as PreUAtom.id above. */
  id?: string;
  label: string;
  weight: string;
  body: string;
  mediaSlots?: MediaSlot[];
  realTalk: string[];
}

export interface PlaceAtom {
  id: string;
  city: string;
  country: string;
  region: string;
  feel: string;
  money: string;
  food: string;
  transport: string;
  weather: string;
  weekends: string;
  goingHome: string;
  realTalk: string[];
  mediaSlots: MediaSlot[];
  confidence: Confidence;
}

export interface InstitutionAtom {
  id: string;
  name: string;
  city: string;
  placeId: string;
  country: string;
  region: string;
  campusFeel: string;
  whoStudiesHere: string;
  culture: string;
  supportUsed: string;
  societies: string;
  awardPhrase: string;
  parentInstitutionId: string | null;
  dualAward: string | null;
  requiresRelocation: boolean;
  realTalk: string[];
  mediaSlots: MediaSlot[];
  confidence: Confidence;
}

/** stages[]: one entry per stage of study. `level` decides how index.ts's
 * assemblePathway reads `programmeCode` — a preU-map key for a "preU" stage's
 * FIRST entry, a disciplines-map key for the LAST entry regardless of level. */
export interface PathwayStage {
  institutionId: string | null;
  programmeCode: string | null;
  level: 'preU' | 'diploma' | 'degree';
  startYear: number;
  years: number;
}

export interface StudentAtomInfo {
  name?: string;
}

export interface OpenDoor {
  type: 'continuation' | 'dualAward';
  line: string;
  target?: string;
}

/** One university on the pathway, in order. Consecutive stages at the same university (a foundation then the degree there) are one stop. */
export interface StudyStop {
  institutionAtom: InstitutionAtom;
  /** The levels of study done here, in order. */
  levels: PathwayStage['level'][];
  startYear: number;
  years: number;
}

export interface ColdOpenScreen {
  /** Big inspirational headline, e.g. "Your journey to becoming a Computer Science expert starts
   * here with Curtin University" — the social-app-style redesign's primary hero text. Computed in
   * assemblePathway.ts's buildColdOpen from the same discipline/institution atoms `lines` uses. */
  title: string;
  lines: string[];
  totalYears: number;
  student: StudentAtomInfo;
  /** The degree-granting institution (same one `lines` already names) — lets the cold open lead
   * with a hero campus photo before any body copy, per explicit user request. Null when that
   * institution isn't in the atom set yet (the coverage()-driven graceful-degradation case). */
  institutionAtom: InstitutionAtom | null;
  /** Every university on the pathway, in order: the opening shows them all, not just the last. */
  stops: StudyStop[];
}

export interface CoverageInfo {
  level: 'full' | 'partial' | 'sparse';
  note?: string;
}

export interface ArrivingScreen {
  screen: 'Arriving';
  institutionAtom: InstitutionAtom | null;
  placeAtom: PlaceAtom | null;
  transitionAtom: TransitionAtom | null;
  preUAtom: PreUAtom | null;
  /** One block per university on the pathway (the first one's is what `institutionAtom` / `placeAtom` above hold). */
  stops: (StudyStop & { placeAtom: PlaceAtom | null })[];
}

export interface ChapterOneScreen {
  screen: 'Chapter One';
  disciplineBeat: ChapterBeat | undefined;
  coverage: CoverageInfo;
}

export interface TheTurnScreen {
  screen: 'The Turn';
  disciplineBeat: ChapterBeat | undefined;
  transitionAtom: TransitionAtom | null;
}

export interface BecomingScreen {
  screen: 'Becoming';
  disciplineBeat: ChapterBeat | undefined;
  transitionAtom: TransitionAtom | undefined;
}

export interface AndThenScreen {
  screen: 'And Then';
  disciplineBeat: ChapterBeat | undefined;
  transitionAtom: TransitionAtom | undefined;
  openDoors: OpenDoor[];
}

export interface AssembledPathway {
  coldOpen: ColdOpenScreen;
  arriving: ArrivingScreen;
  chapterOne: ChapterOneScreen;
  theTurn: TheTurnScreen;
  becoming: BecomingScreen;
  andThen: AndThenScreen;
  realTalk: string[];
}
