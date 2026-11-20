import type { SpecialScholarship } from '../types/scholarship';

/**
 * Indicative non-academic scholarships and fee waivers — sports, community/co-curricular
 * scholarships (competitive: a trial, a selection process, documentation to verify), and
 * conditional fee waivers (`category: 'waiver'` — meet a plain, easily-checkable condition and
 * the discount just applies, no interview or selection involved; see FeesScholarshipsButton.tsx's
 * "Fee Waivers" section). Unlike scholarshipOpportunities (data/scholarships.ts), none of these
 * are evaluated against entered results — `criteria` is plain text for the student to read and
 * judge for themselves. Shown on any card whose stage matches `stages`, regardless of what (if
 * anything) has been entered, or which institution is selected — see hooks/useSpecialScholarships
 * .ts. Prototype / indicative — not an official offer from any named university.
 */
export const specialScholarships: SpecialScholarship[] = [
  {
    id: 'special-sports-national',
    name: 'National/State Athlete Scholarship',
    category: 'sports',
    description: "For students who represent their state or country (e.g. SUKMA, national squads).",
    criteria: "Current or recent state/national-level representation, usually verified by NSC or state sports council documents.",
    indicativeAmountMYR: { min: 5000, max: 40000 },
    stages: ['foundation', 'diploma', 'preu', 'degree'],
  },
  {
    id: 'special-sports-varsity',
    name: 'University Varsity Team Scholarship',
    category: 'sports',
    description: "Partial fee waiver for students picked for the university's varsity team after enrolling.",
    criteria: "Selected for the varsity team in a trial, usually after enrolment, so not guaranteed when you apply.",
    indicativeAmountMYR: { min: 2000, max: 15000 },
    stages: ['degree'],
  },
  {
    id: 'special-community-service',
    name: 'Community Service Scholarship',
    category: 'community',
    description: "Waiver for students with documented volunteering or community leadership.",
    criteria: "Documented volunteering hours or a leadership role in a registered NGO or community programme, usually with a reference letter.",
    indicativeAmountMYR: { min: 2000, max: 20000 },
    stages: ['foundation', 'diploma', 'preu', 'degree'],
  },
  {
    id: 'special-leadership-cca',
    name: 'Leadership & Co-Curricular Scholarship',
    category: 'community',
    description: "For school prefects, student council or club leaders, separate from academic merit.",
    criteria: "A named leadership role (e.g. head prefect, club president) in the two years before applying, usually with a school reference.",
    indicativeAmountMYR: { min: 1000, max: 10000 },
    stages: ['preu', 'degree'],
  },
  {
    id: 'special-waiver-alumni-sibling',
    name: 'Alumni/Sibling Fee Discount',
    category: 'waiver',
    description: "Modest discount if a family member studied or studies at the same institution.",
    criteria: "A sibling or parent who is a current student or graduate of the institution; proof of relationship usually required.",
    indicativeAmountMYR: { min: 500, max: 5000 },
    stages: ['foundation', 'diploma', 'preu', 'degree'],
  },
  {
    id: 'special-waiver-full-payment',
    name: 'Full Payment Fee Waiver',
    category: 'waiver',
    description: "Discount for paying a full year or the full programme upfront instead of by instalment.",
    criteria: "Full year's or full programme's tuition paid in one instalment by the payment deadline.",
    indicativeAmountMYR: { min: 500, max: 4000 },
    stages: ['foundation', 'diploma', 'preu', 'degree'],
  },
  {
    id: 'special-waiver-referral',
    name: 'Referral Fee Waiver',
    category: 'waiver',
    description: "Fixed discount for enrolling through the institution's referral programme.",
    criteria: "Application submitted with a valid referral code from a current student, alumnus or staff member.",
    indicativeAmountMYR: { min: 300, max: 2000 },
    stages: ['foundation', 'diploma', 'preu', 'degree'],
  },
  {
    id: 'special-waiver-direct-progression',
    name: 'Direct Progression Fee Waiver',
    category: 'waiver',
    description: "Loyalty discount for moving straight from the institution's own Foundation or Diploma into its Degree.",
    criteria: "Immediate progression (no gap semester) from the institution's own Foundation or Diploma into this Degree.",
    indicativeAmountMYR: { min: 500, max: 3000 },
    stages: ['degree'],
  },
  {
    id: 'special-waiver-open-day',
    name: 'Open Day Registration Waiver',
    category: 'waiver',
    description: "Small discount for registering after an official campus open day or education fair.",
    criteria: "Registration signed at an official open day or education fair, then enrolment within the promotion's validity period.",
    indicativeAmountMYR: { min: 200, max: 1500 },
    stages: ['foundation', 'diploma', 'preu', 'degree'],
  },
];
