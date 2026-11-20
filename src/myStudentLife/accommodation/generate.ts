import type { AccommodationCountry, RentRange, RentalArea, RoomOption, UniAccommodation } from './types';
import type { AreaKind, AreaSeed, PlaceSeed, TravelMode } from './places';
import { AU_METROS, AU_METRO_OF, MY_PLACES, UK_PLACES } from './places';

interface CountryConfig {
  currency: UniAccommodation['currency'];
  symbol: string;
  toMyr: number;
  /** Typical monthly rent at level 1.0. */
  sharedRoom: RentRange;
  privateRoom: RentRange;
  studio: RentRange;
  /** Monthly food, travel and extras, before the rent level is applied (food and travel only scale a little). */
  food: RentRange;
  travel: RentRange;
  extras: RentRange;
  /** On-campus rooms at level 1.0. */
  campusRooms: { type: string; monthly: RentRange; note: string }[];
}

const CONFIG: Record<AccommodationCountry, CountryConfig> = {
  MY: {
    currency: 'MYR', symbol: 'RM', toMyr: 1,
    sharedRoom: { min: 350, max: 550 }, privateRoom: { min: 650, max: 1000 }, studio: { min: 1200, max: 1800 },
    food: { min: 600, max: 900 }, travel: { min: 80, max: 200 }, extras: { min: 200, max: 400 },
    campusRooms: [
      { type: 'Twin-sharing room', monthly: { min: 350, max: 650 }, note: 'Two to a room, shared bathroom on the floor.' },
      { type: 'Single room', monthly: { min: 700, max: 1200 }, note: 'Your own room, shared bathroom.' },
      { type: 'Studio / en-suite', monthly: { min: 1300, max: 2000 }, note: 'Own bathroom and a small kitchenette.' },
    ],
  },
  UK: {
    currency: 'GBP', symbol: '£', toMyr: 5.9,
    sharedRoom: { min: 480, max: 650 }, privateRoom: { min: 650, max: 900 }, studio: { min: 950, max: 1300 },
    food: { min: 200, max: 320 }, travel: { min: 40, max: 90 }, extras: { min: 100, max: 180 },
    campusRooms: [
      { type: 'Standard single', monthly: { min: 560, max: 760 }, note: 'Shared bathroom and kitchen with a flat of 4–8.' },
      { type: 'En-suite single', monthly: { min: 700, max: 1050 }, note: 'Own bathroom, shared kitchen.' },
      { type: 'Studio', monthly: { min: 950, max: 1350 }, note: 'Own bathroom and kitchenette.' },
    ],
  },
  AU: {
    currency: 'AUD', symbol: 'A$', toMyr: 3.0,
    sharedRoom: { min: 650, max: 950 }, privateRoom: { min: 900, max: 1300 }, studio: { min: 1500, max: 2100 },
    food: { min: 400, max: 600 }, travel: { min: 100, max: 180 }, extras: { min: 150, max: 300 },
    campusRooms: [
      { type: 'Shared room', monthly: { min: 800, max: 1100 }, note: 'Share a bedroom, bathroom and kitchen.' },
      { type: 'Single room', monthly: { min: 1000, max: 1500 }, note: 'Own bedroom, shared bathroom and kitchen.' },
      { type: 'Studio', monthly: { min: 1500, max: 2200 }, note: 'Own bathroom and kitchenette.' },
    ],
  },
};

const KIND_FACTOR: Record<AreaKind, number> = { hub: 1.08, township: 1.0, centre: 1.18, quiet: 0.86, regional: 0.82, premium: 1.28 };

const KIND_VIBE: Record<AreaKind, string> = {
  hub: 'Packed with students: cheap eats, study spots and housemates a message away.',
  township: 'A self-contained township with shops, gyms and food on your doorstep.',
  centre: 'Right in the middle of things: more to do, but busier and pricier.',
  quiet: 'Quieter and cheaper; a longer commute and a calmer evening.',
  regional: 'Small-town pace with lower rents and easy parking.',
  premium: 'Leafy and well kept, popular with postgraduates; you pay for the address.',
};

const MODE_LABEL: Record<AccommodationCountry, Record<TravelMode, string>> = {
  MY: { walk: 'walk', bus: 'by shuttle or bus', rail: 'by LRT / MRT', drive: 'by car or e-hailing' },
  UK: { walk: 'walk', bus: 'by bus', rail: 'by train or tram', drive: 'by car' },
  AU: { walk: 'walk', bus: 'by bus', rail: 'by train or tram', drive: 'by car' },
};

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function pick<T>(seed: string, options: readonly T[]): T {
  return options[hashString(seed) % options.length];
}

const round10 = (n: number) => Math.round(n / 10) * 10;
function scale(range: RentRange, factor: number): RentRange {
  return { min: round10(range.min * factor), max: round10(range.max * factor) };
}

/** Where a campus is, in the terms the tables above use. */
function placeSeedFor(country: AccommodationCountry, city: string): PlaceSeed {
  const table = country === 'MY' ? MY_PLACES[city] : country === 'UK' ? UK_PLACES[city] : AU_METROS[AU_METRO_OF[city] ?? ''];
  if (table) return table;
  // Not listed: a small town built from the campus's own name, a little cheaper than a typical city.
  return {
    level: country === 'AU' ? 0.7 : country === 'UK' ? 0.8 : 0.7,
    areas: [[`${city} town centre`, 10, 'bus', 'regional'], [`Suburbs near ${city} campus`, 8, 'walk', 'hub'], [`${city} outskirts`, 20, 'drive', 'quiet']],
  };
}

function rentalArea(seed: AreaSeed, level: number, country: AccommodationCountry): RentalArea {
  const [name, minutes, mode, kind] = seed;
  const factor = level * KIND_FACTOR[kind];
  const cfg = CONFIG[country];
  return {
    name,
    travel: mode === 'walk' ? `${minutes} min walk` : `${minutes} min ${MODE_LABEL[country][mode]}`,
    vibe: KIND_VIBE[kind],
    sharedRoom: scale(cfg.sharedRoom, factor),
    privateRoom: scale(cfg.privateRoom, factor),
    studio: scale(cfg.studio, factor),
  };
}

const CAMPUS_NOTES = {
  MY: ['Apply through the university housing office as soon as you accept your offer; rooms fill by orientation.', 'Most halls have curfews and visitor rules; check them before you commit.', 'A few halls are run by partner operators with their own contracts.', 'Meals are usually not included; there are cafés and a food court nearby.'],
  UK: ['Most universities guarantee a first-year place if you apply before the deadline and make the university your firm choice.', 'Catered and self-catered halls cost differently; check what the weekly price includes.', 'Contracts usually run 40–51 weeks; ask about early release.', 'Bills and Wi-Fi are normally included in hall rent.'],
  AU: ['Apply early: on-campus beds are limited and often go to first-year and international students first.', 'Some residences are catered, which can save time but cost more than self-catering.', 'Contracts commonly follow the academic year, with a fee to hold the room over breaks.', 'Wi-Fi and utilities are usually included in residence fees.'],
} as const;

const MOVE_IN = {
  MY: {
    deposit: 'Usually two months’ rent plus one month in advance, so plan for about three months’ rent up front.',
    bills: 'Water, electricity and internet add roughly RM100–250 a month per room if not included.',
    transport: 'A Touch ’n Go card and e-hailing cover most trips; many private campuses run shuttle buses to nearby areas.',
    contract: 'Rooms are often 6–12 months; a student-friendly landlord may allow a shorter term.',
    howToFind: ['University housing office noticeboard', 'Student and alumni social-media groups', 'Property portals such as iProperty or Mudah'],
    tips: ['Visit in person or ask for a live video tour before paying anything.', 'Ask what is covered: aircon, washing machine and Wi-Fi vary a lot.', 'Walking distance saves more than a cheaper room far away.'],
    scamWarning: 'Never pay a deposit to someone you have not met or who will not show you the room; ask for a written tenancy agreement.',
  },
  UK: {
    deposit: 'A deposit is capped at five weeks’ rent, and a good landlord protects it in a government scheme.',
    bills: 'Gas, electricity, water and broadband add about £50–90 a month if they are not included.',
    transport: 'A student railcard and a term bus pass cut costs; many students walk or cycle.',
    contract: 'Student lets commonly run 12 months in shared houses, or 40–51 weeks in purpose-built blocks.',
    howToFind: ['University accommodation office list', 'Rightmove, Zoopla and SpareRoom', 'Letting agents that advertise to students'],
    tips: ['Most international students need a UK guarantor or a guarantor service; ask early.', 'Book viewings in the new year for the following September.', 'Check the contract for who pays bills and how repairs are handled.'],
    scamWarning: 'Never send money before a viewing or for a listing that looks too cheap; use a registered agent or the university list.',
  },
  AU: {
    deposit: 'A bond of about four weeks’ rent is held by a state authority, plus the first two to four weeks’ rent in advance.',
    bills: 'Electricity, gas and internet add roughly A$80–150 a month in a shared house if not included.',
    transport: 'A student concession card gives cheaper public transport in most states; some campuses are best reached by tram or train.',
    contract: 'Leases are often 6 or 12 months; many shared rooms are month to month.',
    howToFind: ['University accommodation service', 'Flatmates.com.au, Domain and realestate.com.au', 'Student community groups'],
    tips: ['Arrange a short stay for the first two weeks, then inspect rooms in person.', 'Take photos of the room on move-in and keep the condition report.', 'Share houses often split bills evenly; agree how before you move in.'],
    scamWarning: 'Never pay a bond or rent to someone you have not met; ask for an inspection and a signed lease.',
  },
} as const;

export function accommodationFor(
  country: AccommodationCountry,
  universityName: string,
  city: string,
  region: string,
  hasHalls = true,
): UniAccommodation {
  const cfg = CONFIG[country];
  const seed = placeSeedFor(country, city);
  const level = seed.level;
  const areas = seed.areas.map((a) => rentalArea(a, level, country));

  const rooms: RoomOption[] = hasHalls ? cfg.campusRooms.map((r) => ({ type: r.type, monthly: scale(r.monthly, level), note: r.note })) : [];
  // The cheapest and the dearest ordinary room: in the halls when there are some, else in the rented areas.
  const roomLow = hasHalls ? rooms[0].monthly.min : Math.min(...areas.map((a) => a.sharedRoom.min));
  const roomHigh = hasHalls ? rooms[1].monthly.max : Math.max(...areas.map((a) => a.privateRoom.max));
  const livingLow = roomLow + cfg.food.min + cfg.travel.min + cfg.extras.min;
  const livingHigh = roomHigh + cfg.food.max + cfg.travel.max + cfg.extras.max;

  const campusName =
    country === 'MY'
      ? pick(`${universityName}:hall`, [`${universityName} Student Residence`, `${universityName} Halls`, `${universityName} Residential Village`])
      : country === 'UK'
        ? pick(`${universityName}:hall`, [`${universityName} Halls of Residence`, `${universityName} Student Village`, `${universityName} University Halls`])
        : pick(`${universityName}:hall`, [`${universityName} Residential Colleges`, `${universityName} Student Village`, `${universityName} On-campus Residences`]);
  const availability = !hasHalls
    ? 'No halls of its own: students rent nearby (see Renting nearby)'
    : country === 'MY'
      ? pick(`${universityName}:avail`, ['On campus, with a few hundred beds', 'Next to campus, run with a partner operator', 'On campus, with limited beds'])
      : country === 'UK'
        ? 'On and near campus, with a first-year guarantee when you apply on time'
        : 'On and near campus, with limited beds that go quickly';
  const notes = [0, 1, 2].map((i) => CAMPUS_NOTES[country][(hashString(`${universityName}:note`) + i) % CAMPUS_NOTES[country].length]);

  const moveIn = MOVE_IN[country];
  return {
    universityName,
    country,
    city,
    region,
    photoPlace: country === 'MY' ? region : country === 'UK' ? city : (AU_METRO_OF[city] ?? city),
    currency: cfg.currency,
    symbol: cfg.symbol,
    toMyr: cfg.toMyr,
    headline: hasHalls
      ? `Most students at ${universityName} either take a room in the university’s housing or share a flat in ${areas[0].name} or nearby.`
      : `${universityName} has no halls of its own, so most students share a flat in ${areas[0].name} or nearby.`,
    monthlyBudget: { min: round10(livingLow), max: round10(livingHigh) },
    onCampus: { name: campusName, availability, rooms, notes: [...new Set(notes)] },
    areas,
    moveIn: { ...moveIn, howToFind: [...moveIn.howToFind], tips: [...moveIn.tips] },
  };
}
