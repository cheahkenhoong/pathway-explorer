// =============================================================================
// PLACE ATOMS — minimal stub set
// =============================================================================
// Throwaway stubs so the app runs (see build-prompt.md's own instructions and
// generate-remaining-atoms.md, which describes the real 71-place generation
// task this is standing in for). Every field in every entry below is a
// plausible-but-unsourced placeholder, not researched — confidence is "low"
// throughout (see ArrivingScreen's own low-confidence note, driven by that
// field) and not a single figure or claim here should be treated as accurate.
// Replace with the real, student-sourced places.js once that's authored, and
// delete this file.
//
// Unverified claims are flagged once per atom in a comment, deliberately kept
// OUT of the field values themselves — a "// VERIFY" suffix baked into a
// string would render as literal text in the student-facing UI, which is
// worse than not flagging it at all.
// =============================================================================
import type { PlaceAtom } from './types';
import { generatedPlaces } from './generated';

// Every field below (feel, money, food, transport, weather, weekends, goingHome, realTalk) is
// unresearched and needs real verification before this ever reaches a student — see this file's
// header comment.
const handWrittenPlaces: Record<string, PlaceAtom> = {

'bandar-sunway': {
  id: 'bandar-sunway',
  city: 'Bandar Sunway',
  country: 'Malaysia',
  region: 'Selangor',
  feel: "A purpose-built township south-west of Kuala Lumpur, dense with student housing, malls and three campuses within walking distance of each other. It reads as busy and slightly artificial rather than a 'real' town with its own centre — everything here exists because of the students.",
  money: "A modest weekly food-and-transport budget covers hawker meals, the odd mall food-court trip and Grab rides between campus and the mall.",
  food: "Sunway Pyramid's food court and the mamak strips around the township cover most meals; halal options are everywhere. One dish worth knowing: nasi lemak from a nearby stall rather than the mall.",
  transport: "BRT Sunway Line connects to the Subang Jaya/USJ area and onward to KL via KTM/LRT interchange; most day-to-day movement within the township is on foot or by short Grab.",
  weather: "Equatorial and consistent year-round — hot, humid, with an afternoon downpour common most days. No 'season' shock the way leaving Malaysia would bring.",
  weekends: "Malls, cinema, the Sunway Lagoon theme park next door, and quick trips into KL. Less of a distinct weekend culture than a smaller town would have — most of it is indoor and air-conditioned.",
  goingHome: "For most Klang Valley students this is already close to home — often a drive rather than a flight.",
  realTalk: [
    "Very convenient, but it can feel like living inside a mall complex rather than a town.",
    "Cheaper than Sydney/Melbourne/London by a wide margin, which is the main reason families choose it.",
    "Being this close to KL is a plus and a minus — easy to go home most weekends, harder to build the independence a further-away campus forces."
  ],
  mediaSlots: [
    { label: 'PHOTO: the township at street level, not the mall interior' },
    { label: 'VIDEO: student on a normal weekday commute between campus and home' }
  ],
  confidence: 'low'
},

miri: {
  id: 'miri',
  city: 'Miri',
  country: 'Malaysia',
  region: 'Sarawak',
  feel: "A modest-sized oil town on Sarawak's coast, small enough that campus life dominates the social scene rather than competing with a big city's distractions.",
  money: "Noticeably cheaper day-to-day than the Klang Valley — rent, hawker food and transport all come in lower — though flights home add a cost the Klang Valley doesn't have.",
  food: "Kolo mee, Sarawak laksa and midin (jungle fern) are the dishes students get attached to; halal options exist but are less dense than in the Klang Valley.",
  transport: "A car-dependent town — Grab exists but is thinner than in the Klang Valley, so many students rely on carpooling with coursemates.",
  weather: "Equatorial, hot and humid year-round like the rest of Malaysia, with no real seasonal shift — the change students feel is geographic distance from home, not climate.",
  weekends: "Access to Mulu, Niah and Bako national parks, and Brunei is roughly an hour up the coast — weekend options a Klang Valley campus simply doesn't have.",
  goingHome: "A flight, not a drive — roughly two hours to KL, with Raya and Chinese New Year fares rising sharply if not booked early.",
  realTalk: [
    "You clear immigration to get here — Sarawak controls its own borders within Malaysia. Bring your MyKad or passport.",
    "Flights home are the real added cost of this move; book Raya/CNY travel early.",
    "Smaller-town life suits some students and isolates others — worth being honest with yourself about which."
  ],
  mediaSlots: [
    { label: 'PHOTO: the local food scene, not the campus' },
    { label: 'VIDEO: a weekend trip to Mulu, Niah or Bako' }
  ],
  confidence: 'low'
},

'subang-jaya': {
  id: 'subang-jaya',
  city: 'Subang Jaya',
  country: 'Malaysia',
  region: 'Selangor',
  feel: "An established Klang Valley suburb with a long-running college and university cluster (Taylor's, INTI, SEGi among others), older and more residential-feeling than the newer Sunway township next door.",
  money: "Comparable to the rest of the Klang Valley — hawker meals, mall food courts and short Grab rides make up most of a normal week's spend.",
  food: "SS15's dense courtyard of cafés and restaurants is the default student hangout; halal options are widely available.",
  transport: "KTM and LRT stations serve the area, plus extensive Grab coverage — one of the more transit-connected student areas in the Klang Valley.",
  weather: "Equatorial and consistent year-round, same as the rest of the Klang Valley.",
  weekends: "SS15's café strip, nearby malls, and easy access into KL proper for anything bigger.",
  goingHome: "Already within the Klang Valley for most local students — typically a drive rather than a flight.",
  realTalk: [
    "Older and more lived-in than some of the newer purpose-built student townships nearby.",
    "Very well connected by rail compared with most Malaysian campuses — worth factoring into a commute-vs-move-out decision.",
    "Being this close to home is convenient but can blur the 'living independently' experience other pathways force."
  ],
  mediaSlots: [
    { label: 'PHOTO: the SS15 courtyard at a normal hour' },
    { label: 'VIDEO: student on their normal weekday routine here' }
  ],
  confidence: 'low'
},

/** Only referenced as Curtin Perth's placeId (see institutions.ts) — never rendered by the demo
 * pathway itself (Perth is the escalator's continuation TARGET, not a stage a student is ever
 * shown living in here), kept for data consistency rather than left dangling. Every field is a
 * placeholder — this atom needs full research before it should ever be shown to a student. */
perth: {
  id: 'perth',
  city: 'Perth',
  country: 'Australia',
  region: 'Western Australia',
  feel: "Not yet researched.",
  money: "Not yet researched.",
  food: "Not yet researched.",
  transport: "Not yet researched.",
  weather: "Not yet researched.",
  weekends: "Not yet researched.",
  goingHome: "Not yet researched.",
  realTalk: [
    "This entire atom is an unresearched placeholder, added only so Curtin Perth's placeId resolves.",
  ],
  mediaSlots: [],
  confidence: 'low'
},

manchester: {
  id: 'manchester',
  city: 'Manchester',
  country: 'United Kingdom',
  region: 'North West England',
  feel: "A large, genuinely student-heavy city — one of the biggest single university campuses in Europe sits inside it — with a strong music and football culture that isn't manufactured for tourists.",
  money: "Cheaper than London by a real margin for rent and general living, though still a meaningful step up from Malaysian costs.",
  food: "The Curry Mile in Rusholme is the closest thing to a halal food destination in the city; an Asian supermarket run becomes a normal part of the weekly routine.",
  transport: "Buses and trams (Metrolink) cover most student areas; the city is compact enough that many things are walkable from student housing.",
  weather: "Grey and rainy for much of the year, properly dark by mid-afternoon in December — the specific shock for a Malaysian student is the darkness more than the cold.",
  weekends: "Trains reach most of the North and the Peak District easily, and the city itself has a dense live-music and match-day culture.",
  goingHome: "A long-haul flight, typically with a stopover, and a real cost — most students go home once or twice a year rather than for short breaks.",
  realTalk: [
    "December/January darkness affects most people, Malaysian or not. Plan for it rather than being ambushed.",
    "Look for the Malaysian society early — most UK universities have one and it matters more than it sounds like it would.",
    "Budget for the first month properly: deposit, bedding, a proper coat, before your local bank account is even set up."
  ],
  mediaSlots: [
    { label: 'VIDEO: Malaysian student on their first British winter here' },
    { label: 'PHOTO: the Malaysian society or a Malaysian Night event' }
  ],
  confidence: 'low'
},

};

/** Every place: the hand-written atoms above, then a generated placeholder for each other campus city in the data. */
export const places: Record<string, PlaceAtom> = { ...generatedPlaces, ...handWrittenPlaces };
