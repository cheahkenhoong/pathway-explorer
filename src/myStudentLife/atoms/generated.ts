// =============================================================================
// GENERATED PLACEHOLDER ATOMS — every university and city in the data
// =============================================================================
// Only a handful of universities have hand-written atoms (institutions.ts / places.ts), so a pathway through any other university
// told its story with no university in it. These fill the gap: one institution atom per university in the Malaysia, UK and
// Australia lists, and one place atom per campus city, built from the data (name, city, state, sector, group) and a few
// plain template sentences, picked per university so neighbours do not all read the same.
//
// Everything here is a generic placeholder, not research, and is marked `confidence: 'low'` so the screens show their "not yet
// verified" note. `realTalk` is left empty on purpose: a made-up student quote would read as real. The hand-written atoms
// always win (see institutions.ts / places.ts); replace these with researched ones university by university.
import { universities } from '../../graph/pathwayData';
import { ukUniversities } from '../../graph/ukPathwayData';
import { auUniversities } from '../../graph/auPathwayData';
import { PUBLIC_UNI_CAMPUSES } from '../../data/recommendPlaceholders';
import type { InstitutionAtom, MediaSlot, PlaceAtom } from './types';

type Cc = 'MY' | 'UK' | 'AU';
const COUNTRY_NAME: Record<Cc, string> = { MY: 'Malaysia', UK: 'United Kingdom', AU: 'Australia' };

interface Source {
  cc: Cc;
  name: string;
  city: string;
  region: string;
  /** What kind of university it is, in the words the templates use. */
  kind: 'public' | 'private' | 'elite' | 'modern';
}

const slug = (s: string): string =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Small stable number from a string, to pick one of several template sentences. */
function hash(s: string): number {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}
const pick = <T>(options: T[], seed: string): T => options[hash(seed) % options.length];

export const institutionAtomIdFor = (cc: Cc, name: string): string => `gen-${cc.toLowerCase()}-${slug(name)}`;
export const placeAtomIdFor = (cc: Cc, city: string): string => `gen-place-${cc.toLowerCase()}-${slug(city)}`;

// ---- the universities, from the data -----------------------------------------------------------------------------------------
const SOURCES: Source[] = [
  ...universities.map((u): Source => {
    const campus = (u.campuses?.length ? u.campuses : PUBLIC_UNI_CAMPUSES[u.id])?.[0];
    return { cc: 'MY', name: u.name, city: campus?.city ?? 'Malaysia', region: campus?.state ?? 'Malaysia', kind: u.sector === 'Public' ? 'public' : 'private' };
  }),
  ...ukUniversities.map((u): Source => ({
    cc: 'UK',
    name: u.name,
    city: u.campuses?.[0]?.city ?? 'the UK',
    region: u.campuses?.[0]?.state ?? 'United Kingdom',
    kind: u.russell_group ? 'elite' : 'modern',
  })),
  ...auUniversities.map((u): Source => ({
    cc: 'AU',
    name: u.name,
    city: u.campuses?.[0]?.city ?? 'Australia',
    region: u.campuses?.[0]?.state ?? 'Australia',
    kind: u.go8 ? 'elite' : 'modern',
  })),
];

// ---- template sentences ----------------------------------------------------------------------------------------------------
const CAMPUS_FEEL: Record<Cc, Record<Source['kind'], string[]>> = {
  MY: {
    public: [
      'A large, established campus with lecture halls, residential colleges and sports grounds spread across a big site.',
      'A sprawling public-university campus where much of student life happens on site, from the cafeterias to the colleges.',
    ],
    private: [
      'A compact, modern campus built around teaching blocks, labs and student spaces, with food and transport close by.',
      'A newer private campus that is easy to get around, with most of what you need within a short walk.',
      'A contemporary campus with air-conditioned teaching spaces and a lively food-court and study-corner culture.',
    ],
    elite: [],
    modern: [],
  },
  UK: {
    elite: [
      'An old, research-heavy university where historic buildings sit alongside modern labs and libraries.',
      'A traditional campus-and-city mix, with long-established departments and a big library culture.',
    ],
    modern: [
      'A practical, career-minded university with modern teaching buildings close to the city centre.',
      'A smaller, friendlier university where class sizes and staff contact feel more personal.',
      'A modern campus with a strong focus on employability, placements and industry links.',
    ],
    public: [],
    private: [],
  },
  AU: {
    elite: [
      'A big, well-resourced research campus with grand older buildings, large lecture theatres and plenty of green space.',
      'A leading research university where lectures, labs and the student union are all on one large campus.',
    ],
    modern: [
      'A broad, practical university with several campuses and a focus on industry-ready courses.',
      'A modern campus with strong online and flexible-study support alongside on-campus life.',
      'A friendly, outdoorsy campus where students move easily between classes, cafés and the library.',
    ],
    public: [],
    private: [],
  },
};

const WHO_STUDIES_HERE: Record<Cc, string[]> = {
  MY: [
    'A mostly Malaysian cohort with a growing international mix, many from the same state or region.',
    'A broad cohort of Malaysian students, with international students adding variety on most courses.',
  ],
  UK: [
    'A mix of UK students and a large international cohort, so you will meet people from many countries in your first week.',
    'A varied cohort of home and international students, with Malaysian and wider Asian communities well represented.',
  ],
  AU: [
    'A large, multicultural cohort where international students, many from Asia, are a big part of campus life.',
    'A mix of Australian and international students, with active cultural societies for students from Malaysia and the region.',
  ],
};

const CULTURE: Record<Source['kind'], string[]> = {
  public: ['Busy and community-minded, with college life and big events shaping the social calendar.'],
  private: ['Friendly and convenient, with clubs, societies and events fitting around a timetable-driven week.'],
  elite: ['Academically driven, with a strong societies scene and plenty to join beyond the course.'],
  modern: ['Down-to-earth and supportive, with a focus on practical skills and getting job-ready.'],
};

const SUPPORT: Record<Cc, string> = {
  MY: 'Student affairs, counselling, careers and academic advising are usually on campus.',
  UK: 'Wellbeing, disability, careers and international-student support are normally run centrally by the university.',
  AU: 'Student services typically cover counselling, academic skills, careers and an international-student support team.',
};

const SOCIETIES: Record<Cc, string> = {
  MY: 'A mix of academic, sports, cultural and volunteering clubs, usually run through the students’ council.',
  UK: 'A students’ union with a long list of societies and sports clubs, including cultural societies from Malaysia and Asia.',
  AU: 'A student association or union running clubs, orientation events and cultural societies, including Malaysian ones.',
};

const AWARD: Record<Cc, string> = { MY: 'a Malaysian degree', UK: 'a UK degree', AU: 'an Australian degree' };

const INSTITUTION_PHOTOS: MediaSlot[] = [
  { label: 'PHOTO: the campus at a normal hour, not a prospectus shot' },
  { label: 'PHOTO: students on campus between classes' },
];

// ---- places ---------------------------------------------------------------------------------------------------------------------
const AU_WARM = ['Queensland', 'Northern Territory'];
const AU_COOL = ['Victoria', 'Tasmania'];

function placeFor(cc: Cc, city: string, region: string): PlaceAtom {
  const warm = cc === 'AU' && AU_WARM.includes(region);
  const cool = cc === 'AU' && AU_COOL.includes(region);
  const weather =
    cc === 'MY'
      ? 'Hot and humid all year, with regular afternoon rain. There is no cold season to get used to.'
      : cc === 'UK'
        ? 'Mild but changeable, often grey and wet, with short winter days. Pack a proper waterproof and layers.'
        : warm
          ? 'Warm to hot for much of the year, with a wetter summer. Seasons are the other way round to the Northern Hemisphere.'
          : cool
            ? 'Four distinct seasons, with cool winters and changeable days. Seasons are the other way round to the Northern Hemisphere.'
            : 'Sunny for much of the year with mild winters. Seasons are the other way round to the Northern Hemisphere.';
  const seed = `${cc}:${city}`;
  return {
    id: placeAtomIdFor(cc, city),
    city,
    country: COUNTRY_NAME[cc],
    region,
    feel:
      cc === 'MY'
        ? pick([`${city} is where your campus life will be based, with the shops, food and transport you need close to hand.`, `Living in ${city} means a campus-centred routine, with the wider area for food and weekends.`], seed)
        : pick([`${city} will be home for the length of your course: a new routine, new streets and a lot of independence.`, `Studying in ${city} means building a life from scratch: finding your places, your routes and your people.`], seed),
    money:
      cc === 'MY'
        ? 'Day-to-day costs are modest compared with studying abroad. Food, transport and rent are the main weekly spends.'
        : 'Living costs are a real part of the budget abroad. Rent is the biggest item, followed by food and transport.',
    food:
      cc === 'MY'
        ? 'Hawker stalls, mamaks and food courts cover most meals cheaply, with halal options everywhere.'
        : cc === 'UK'
          ? 'Supermarket meal deals and cooking in shared halls kitchens are the student norm, with takeaways and Asian groceries nearby.'
          : 'Cooking at home keeps costs down, with cafés and food courts for treats and Asian grocery stores close by.',
    transport:
      cc === 'MY'
        ? 'Most students use ride-hailing, buses or a short drive; check how well your area is connected before choosing where to live.'
        : cc === 'UK'
          ? 'Buses and trains do most of the work, and student travel cards help. Many students walk or cycle to campus.'
          : 'Trams, trains and buses link campus and city, with student concession fares on most networks.',
    weather,
    weekends:
      cc === 'MY'
        ? 'Malls, cafés, short trips and catching up with friends, with the option of getting home.'
        : 'Exploring the city and region, society events, part-time work and the occasional day trip with friends.',
    goingHome:
      cc === 'MY'
        ? region === 'Sarawak' || region === 'Sabah'
          ? 'A flight home to the peninsula, so trips tend to be saved for the breaks.'
          : 'Close enough for many students to go home for weekends and festivals.'
        : 'A long-haul flight home, so most students go back once or twice a year, during the long breaks.',
    realTalk: [],
    mediaSlots: [{ label: `PHOTO: street level in ${city}` }, { label: `PHOTO: a typical student meal in ${city}` }],
    confidence: 'low',
  };
}

// ---- assembly -----------------------------------------------------------------------------------------------------------------
function institutionFor(s: Source): InstitutionAtom {
  const seed = `${s.cc}:${s.name}`;
  const feel = CAMPUS_FEEL[s.cc][s.kind];
  return {
    id: institutionAtomIdFor(s.cc, s.name),
    name: s.name,
    city: s.city,
    placeId: placeAtomIdFor(s.cc, s.city),
    country: COUNTRY_NAME[s.cc],
    region: s.region,
    campusFeel: `${pick(feel, seed)} The main campus is in ${s.city}.`,
    whoStudiesHere: pick(WHO_STUDIES_HERE[s.cc], seed),
    culture: pick(CULTURE[s.kind], seed),
    supportUsed: SUPPORT[s.cc],
    societies: SOCIETIES[s.cc],
    awardPhrase: `${AWARD[s.cc]} from ${s.name}`,
    parentInstitutionId: null,
    dualAward: null,
    requiresRelocation: s.cc !== 'MY' || s.region === 'Sarawak' || s.region === 'Sabah',
    realTalk: [],
    mediaSlots: INSTITUTION_PHOTOS,
    confidence: 'low',
  };
}

export const generatedInstitutions: Record<string, InstitutionAtom> = Object.fromEntries(SOURCES.map((s) => [institutionAtomIdFor(s.cc, s.name), institutionFor(s)]));

export const generatedPlaces: Record<string, PlaceAtom> = Object.fromEntries(
  SOURCES.map((s) => [placeAtomIdFor(s.cc, s.city), placeFor(s.cc, s.city, s.region)] as const),
);

/** The atom id for a university by its name in the data, or null when it is not one of them. */
export function generatedInstitutionIdForName(name: string): string | null {
  const source = SOURCES.find((s) => s.name === name);
  return source ? institutionAtomIdFor(source.cc, source.name) : null;
}
