/**
 * Sample data for the Student Profile, shown while the student has not given the app anything real yet, so every field and card can be
 * seen filled in. It is replaced, section by section, as the student registers, builds pathways and enters results (see
 * studentProfileView.ts). Entirely made up: the names, figures and progress here describe no real student.
 */
import type { Country } from '../types/graph';
import type { StudentProfileIdentity } from '../types/studentProfile';
import type { ApplicationType, ProfileCost, ProfilePathway, ProfileStage, SampleProfile } from './studentProfileView';

interface StageSpec {
  level: string;
  uni: string;
  course: string;
  /** Tuition for the stage, in RM. */
  gross: number;
  /** Scholarships and waivers for the stage, in RM. */
  scholarship?: number;
  /** PTPTN loan counted against the stage, in RM. */
  ptptn?: number;
}

function mockCost(specs: StageSpec[]): ProfileCost {
  const stages = specs.map((s) => {
    const ancillary = Math.round((s.gross * 0.04) / 100) * 100;
    const scholarship = s.scholarship ?? 0;
    const total = s.gross + ancillary;
    return { s, ancillary, scholarship, total, net: total - scholarship, ptptn: s.ptptn ?? 0 };
  });
  const sum = (pick: (x: (typeof stages)[number]) => number) => stages.reduce((n, x) => n + pick(x), 0);
  const scholarships = sum((x) => x.scholarship);
  const merit = Math.round(scholarships * 0.7);
  const instant = Math.round(scholarships * 0.05);
  const waivers = Math.round(scholarships * 0.15);
  const net = sum((x) => x.net);
  const ptptn = sum((x) => x.ptptn);
  return {
    stages: stages.map((x) => ({ label: x.s.course, university: x.s.uni, totalFeesMYR: x.total, scholarshipsMYR: x.scholarship, netFeesMYR: x.net })),
    grossTuitionMYR: sum((x) => x.s.gross),
    ancillaryMYR: sum((x) => x.ancillary),
    totalFeesMYR: sum((x) => x.total),
    meritMYR: merit,
    instantWaiversMYR: instant,
    feeWaiversMYR: waivers,
    otherScholarshipsMYR: scholarships - merit - instant - waivers,
    scholarshipsMYR: scholarships,
    netFeesMYR: net,
    ptptnMYR: ptptn,
    netAfterPtptnMYR: net - ptptn,
    unpricedCount: 0,
  };
}

const countryOf = (specCountry: Country, i: number, last: number, firstCountry: Country): Country => (i === last ? specCountry : firstCountry);

function mockPathway(o: {
  id: string;
  name: string;
  byCounsellor?: boolean;
  /** Where the last stage is; earlier stages are in Malaysia. */
  country: Country;
  specs: StageSpec[];
  duration: string;
  applied?: boolean;
  saved?: boolean;
}): ProfilePathway {
  const last = o.specs.length - 1;
  const stages: ProfileStage[] = o.specs.map((s, i) => ({
    levelLabel: s.level,
    university: s.uni,
    course: s.course,
    country: countryOf(o.country, i, last, 'MY'),
  }));
  return {
    id: o.id,
    name: o.name,
    byCounsellor: o.byCounsellor === true,
    country: o.country,
    stages,
    durationLabel: o.duration,
    applied: o.applied === true,
    saved: o.saved === true,
    cost: mockCost(o.specs),
  };
}

const AISYAH: StudentProfileIdentity = {
  fullName: 'Aisyah binti Rahman',
  mobile: '+60 12-345 6789',
  email: 'aisyah.rahman@example.com',
  country: 'MY',
  state: 'Selangor',
  school: 'SMK Seri Hartamas',
  bumiputeraStatus: 'Bumiputera',
  highestQualification: 'SPM',
  highestQualificationOther: '',
  studyStatus: 'Completed with results.',
  completionYear: '',
  institutionType: 'Private or Public',
  fieldOfStudy: 'compsci',
  university: 'apu',
  priorities: ['ranking', 'budget'],
  planningStage: 'I have basic info but still have questions',
};

const ARJUN: StudentProfileIdentity = {
  ...AISYAH,
  fullName: 'Arjun Mehta',
  mobile: '+91 98765 43210',
  email: 'arjun.mehta@example.com',
  country: 'IN',
  state: '',
  school: '',
  bumiputeraStatus: '',
  highestQualification: 'A-Level',
  studyStatus: '',
  institutionType: '',
  fieldOfStudy: 'business',
  university: 'taylors',
  priorities: ['budget', 'location'],
  planningStage: "I've decided. How to register?",
};

const SPM_RESULTS = { qualification: 'SPM', subjectCount: 9, credits: 7, best: ['Mathematics A', 'Additional Mathematics A-', 'Physics B+'] };
const ALEVEL_RESULTS = { qualification: 'A-LEVEL', subjectCount: 3, credits: null, best: ['Mathematics A', 'Economics A', 'Business B'] };

export const SAMPLES: Record<ApplicationType, SampleProfile> = {
  local: {
    identity: AISYAH,
    results: SPM_RESULTS,
    progress: { explored: true, shortlisted: true, applied: true },
    own: [
      mockPathway({
        id: 'sample-own-1',
        name: 'Pathway 1',
        country: 'MY',
        duration: '~4y',
        applied: true,
        saved: true,
        specs: [
          { level: 'Foundation', uni: 'APU (Asia Pacific University)', course: 'Foundation in Information Technology', gross: 21000, scholarship: 3000 },
          { level: "Bachelor's", uni: 'APU (Asia Pacific University)', course: 'BSc (Hons) Computer Science', gross: 62000, scholarship: 12000, ptptn: 20000 },
        ],
      }),
      mockPathway({
        id: 'sample-own-2',
        name: 'Pathway 2',
        country: 'MY',
        duration: '~4y',
        saved: true,
        specs: [
          { level: 'Foundation', uni: "Taylor's University", course: 'Foundation in Computing', gross: 24000 },
          { level: "Bachelor's", uni: 'Sunway University', course: 'BSc (Hons) Computer Science', gross: 68000, scholarship: 9000, ptptn: 20000 },
        ],
      }),
    ],
    counsellor: [
      mockPathway({
        id: 'sample-counsellor-1',
        name: 'Pathway 1 (by counsellor)',
        byCounsellor: true,
        country: 'MY',
        duration: '~4y 6mo',
        specs: [
          { level: 'Diploma', uni: 'HELP University', course: 'Diploma in Information Technology', gross: 28000, scholarship: 2000 },
          { level: "Bachelor's", uni: "Taylor's University", course: 'BSc (Hons) Software Engineering', gross: 52000, scholarship: 6000, ptptn: 20000 },
        ],
      }),
    ],
  },
  abroad: {
    identity: AISYAH,
    results: SPM_RESULTS,
    progress: { explored: true, shortlisted: true, applied: true, offer: true },
    own: [
      mockPathway({
        id: 'sample-own-1',
        name: 'Pathway 1',
        country: 'UK',
        duration: '~4y',
        applied: true,
        saved: true,
        specs: [
          { level: 'Foundation', uni: 'Sunway University', course: 'Foundation in Computing', gross: 22000 },
          { level: "Bachelor's", uni: 'University of Leeds', course: 'BSc Computer Science', gross: 138000, scholarship: 12000 },
        ],
      }),
      mockPathway({
        id: 'sample-own-2',
        name: 'Pathway 2',
        country: 'AU',
        duration: '~4y',
        saved: true,
        specs: [
          { level: 'Foundation', uni: "Taylor's University", course: 'Foundation in Computing', gross: 24000 },
          { level: "Bachelor's", uni: 'Monash University', course: 'Bachelor of Computer Science', gross: 152000, scholarship: 15000 },
        ],
      }),
    ],
    counsellor: [
      mockPathway({
        id: 'sample-counsellor-1',
        name: 'Pathway 1 (by counsellor)',
        byCounsellor: true,
        country: 'UK',
        duration: '~4y',
        specs: [
          { level: 'Foundation', uni: 'APU (Asia Pacific University)', course: 'Foundation in Information Technology', gross: 21000, scholarship: 3000 },
          { level: "Bachelor's", uni: 'University of Manchester', course: 'BSc Computer Science', gross: 145000, scholarship: 10000 },
        ],
      }),
    ],
  },
  inbound: {
    identity: ARJUN,
    results: ALEVEL_RESULTS,
    progress: { explored: true, shortlisted: true, applied: true },
    own: [
      mockPathway({
        id: 'sample-own-1',
        name: 'Pathway 1',
        country: 'MY',
        duration: '~4y',
        applied: true,
        saved: true,
        specs: [
          { level: 'Foundation', uni: "Taylor's University", course: 'Foundation in Business', gross: 20000, scholarship: 2500 },
          { level: "Bachelor's", uni: "Taylor's University", course: 'Bachelor of Business (Hons)', gross: 70000, scholarship: 10000 },
        ],
      }),
      mockPathway({
        id: 'sample-own-2',
        name: 'Pathway 2',
        country: 'MY',
        duration: '~3y',
        saved: true,
        specs: [{ level: "Bachelor's", uni: 'Sunway University', course: 'Bachelor of Business Administration', gross: 66000, scholarship: 8000 }],
      }),
    ],
    counsellor: [
      mockPathway({
        id: 'sample-counsellor-1',
        name: 'Pathway 1 (by counsellor)',
        byCounsellor: true,
        country: 'MY',
        duration: '~4y',
        specs: [
          { level: 'Foundation', uni: 'Monash University Malaysia', course: 'Foundation Year', gross: 30000 },
          { level: "Bachelor's", uni: 'Monash University Malaysia', course: 'Bachelor of Business', gross: 88000, scholarship: 12000 },
        ],
      }),
    ],
  },
};
