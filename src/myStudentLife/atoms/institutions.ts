// =============================================================================
// INSTITUTION ATOMS — minimal stub set
// =============================================================================
// Throwaway stubs so the app runs (see build-prompt.md's own instructions and
// generate-remaining-atoms.md, which describes the real 109-institution
// generation task this is standing in for). Every field in every entry below
// is a plausible-but-unsourced placeholder, not researched — confidence is
// "low" throughout (see ArrivingScreen's own low-confidence note, driven by
// that field) and NOT a single claim here should be treated as accurate.
// Replace with the real, student-sourced institutions.js once that's
// authored, and delete this file.
//
// Unverified claims are flagged once per atom in a comment, deliberately kept
// OUT of the field values themselves — a "// VERIFY" suffix baked into a
// string would render as literal text in the student-facing UI, which is
// worse than not flagging it at all.
//
// build-prompt.md names 4 base entries (Sunway University, Curtin University
// Malaysia, Taylor's University, University of Manchester). Two more are added
// here — Curtin University (the Perth parent) and Taylor's College (the
// A-Level provider, distinct from Taylor's University) — because the same
// document's own demo pathway ("Taylor's College A-Level → Curtin University
// Malaysia" with "a non-empty openDoors array pointing at Curtin Perth")
// cannot run without them. "So the app runs" governs over the literal count.
// =============================================================================
import type { InstitutionAtom } from './types';
import { generatedInstitutions } from './generated';

// Every field below (campusFeel, whoStudiesHere, culture, supportUsed, societies, awardPhrase,
// realTalk) is unresearched and needs real verification before this ever reaches a student — see
// this file's header comment.
const handWrittenInstitutions: Record<string, InstitutionAtom> = {

'sunway-university': {
  id: 'sunway-university',
  name: 'Sunway University',
  city: 'Bandar Sunway',
  placeId: 'bandar-sunway',
  country: 'Malaysia',
  region: 'Selangor',
  campusFeel: "A compact, vertical campus woven into the wider Sunway township rather than a self-contained green campus — you're never more than a short walk from a mall food court.",
  whoStudiesHere: "A largely Malaysian cohort with a meaningful international mix, drawn heavily from the Klang Valley given the location.",
  culture: "Convenient and comfortable rather than intense — the township setting shapes a lot of the social life.",
  supportUsed: "Student affairs and counselling services exist on campus.",
  societies: "A range of student societies, from academic to cultural.",
  awardPhrase: "a Malaysian degree from Sunway University",
  parentInstitutionId: null,
  dualAward: null,
  requiresRelocation: false,
  realTalk: [
    "This atom is an unverified placeholder — gather real student/alumni quotes per generate-remaining-atoms.md before publishing it.",
  ],
  mediaSlots: [
    { label: 'PHOTO: the campus at a normal hour, not a prospectus shot' },
    { label: 'VIDEO: current student on what a normal week here looks like' }
  ],
  confidence: 'low'
},

'curtin-malaysia': {
  id: 'curtin-malaysia',
  name: 'Curtin University Malaysia',
  city: 'Miri',
  placeId: 'miri',
  country: 'Malaysia',
  region: 'Sarawak',
  campusFeel: "A single, self-contained campus in Miri — smaller and more tightly-knit than the Perth parent campus, with most student life happening on or immediately around the grounds.",
  whoStudiesHere: "A mix of Sarawakian and Peninsular Malaysian students, plus a smaller international cohort; the Peninsular students are the ones making the bigger relocation.",
  culture: "Close-knit by necessity — the town is small enough that cohorts get to know each other quickly.",
  supportUsed: "An international student office and counselling services on campus.",
  societies: "A range of student societies, from academic to cultural.",
  awardPhrase: "an Australian degree from Curtin University, delivered in Malaysia",
  parentInstitutionId: 'curtin-perth',
  dualAward: null,
  requiresRelocation: true,
  realTalk: [
    "This atom is an unverified placeholder — gather real student/alumni quotes per generate-remaining-atoms.md before publishing it.",
  ],
  mediaSlots: [
    { label: 'PHOTO: the campus grounds' },
    { label: 'VIDEO: Peninsular student on relocating to Miri for this campus' }
  ],
  confidence: 'low'
},

/** The Perth parent campus — exists in this stub set purely so the demo pathway's escalator
 * (openDoors) has something real to point at. Not one of build-prompt.md's 4 named stub entries;
 * see this file's header comment. Every field is a placeholder — this atom needs full research
 * before it should ever be shown to a student. */
'curtin-perth': {
  id: 'curtin-perth',
  name: 'Curtin University',
  city: 'Perth',
  placeId: 'perth',
  country: 'Australia',
  region: 'Western Australia',
  campusFeel: "Not yet researched.",
  whoStudiesHere: "Not yet researched.",
  culture: "Not yet researched.",
  supportUsed: "Not yet researched.",
  societies: "Not yet researched.",
  awardPhrase: "an Australian degree from Curtin University",
  parentInstitutionId: null,
  dualAward: null,
  requiresRelocation: true,
  realTalk: [
    "This entire atom is an unresearched placeholder, added only to make the Curtin Malaysia escalator door resolvable in the demo pathway.",
  ],
  mediaSlots: [
    { label: 'VIDEO: student who moved from Curtin Malaysia to the Perth campus' }
  ],
  confidence: 'low'
},

'taylors-university': {
  id: 'taylors-university',
  name: "Taylor's University",
  city: 'Subang Jaya',
  placeId: 'subang-jaya',
  country: 'Malaysia',
  region: 'Selangor',
  campusFeel: "A large, purpose-built Lakeside campus with a lot of green space by Klang Valley standards.",
  whoStudiesHere: "A large, broad Malaysian cohort across many programmes, with an international student presence.",
  culture: "Not yet researched.",
  supportUsed: "Not yet researched.",
  societies: "Not yet researched.",
  awardPhrase: "a Malaysian degree from Taylor's University",
  parentInstitutionId: null,
  dualAward: null,
  requiresRelocation: false,
  realTalk: [
    "This atom is an unverified placeholder — gather real student/alumni quotes per generate-remaining-atoms.md before publishing it.",
  ],
  mediaSlots: [
    { label: 'PHOTO: the Lakeside campus' },
    { label: 'VIDEO: current student on a normal week here' }
  ],
  confidence: 'low'
},

/** Taylor's College — the A-Level/pre-university arm, legally and physically distinct from
 * Taylor's University above. Not one of build-prompt.md's 4 named stub entries; added because the
 * demo pathway's first stage ("Taylor's College A-Level") needs a real institution id to resolve
 * against. Every field is a placeholder — this atom needs full research before it should ever be
 * shown to a student. */
'taylors-college': {
  id: 'taylors-college',
  name: "Taylor's College",
  city: 'Subang Jaya',
  placeId: 'subang-jaya',
  country: 'Malaysia',
  region: 'Selangor',
  campusFeel: "Not yet researched.",
  whoStudiesHere: "Not yet researched.",
  culture: "Not yet researched.",
  supportUsed: "Not yet researched.",
  societies: "Not yet researched.",
  awardPhrase: "A-Level, awarded by the relevant UK exam board",
  parentInstitutionId: null,
  dualAward: null,
  requiresRelocation: false,
  realTalk: [
    "This entire atom is an unresearched placeholder, added only to make the demo pathway's pre-U stage resolvable.",
  ],
  mediaSlots: [
    { label: 'PHOTO: the college common room on a normal weekday' }
  ],
  confidence: 'low'
},

'university-of-manchester': {
  id: 'university-of-manchester',
  name: 'University of Manchester',
  city: 'Manchester',
  placeId: 'manchester',
  country: 'United Kingdom',
  region: 'North West England',
  campusFeel: "A large, city-woven campus rather than a self-contained one — university buildings sit inside the working city rather than apart from it.",
  whoStudiesHere: "A large, genuinely international cohort — one of the biggest single university populations in the UK.",
  culture: "Not yet researched.",
  supportUsed: "An international student office and counselling services.",
  societies: "The Malaysian society is worth knowing about early.",
  awardPhrase: "a British degree from the University of Manchester, a Russell Group university",
  parentInstitutionId: null,
  dualAward: null,
  requiresRelocation: true,
  realTalk: [
    "This atom is an unverified placeholder — gather real student/alumni quotes per generate-remaining-atoms.md before publishing it.",
  ],
  mediaSlots: [
    { label: 'PHOTO: campus street level, not a prospectus shot' },
    { label: 'VIDEO: Malaysian student on finding the Malaysian society here' }
  ],
  confidence: 'low'
},

};

/** Every university: the hand-written atoms above, then a generated placeholder for each other university in the data. */
export const institutions: Record<string, InstitutionAtom> = { ...generatedInstitutions, ...handWrittenInstitutions };
