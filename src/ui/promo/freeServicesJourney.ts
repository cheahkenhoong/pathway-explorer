/** PROPOSED journeys for the "How Our Services Work" pop-up: the steps a student goes through with Uni Enrol, by where they come from and where
 * they study. Placeholder wording for review, not confirmed service terms. Kept apart from the pop-up so the content is easy to edit and test. */

export type ScenarioId = 'my-local' | 'my-overseas' | 'intl-my';

/** The three stages every journey is grouped into. */
export type Phase = 'choose' | 'apply' | 'ready';

export const PHASES: { id: Phase; number: number; title: string; blurb: string }[] = [
  { id: 'choose', number: 1, title: 'Choose', blurb: 'We help you pick' },
  { id: 'apply', number: 2, title: 'Apply with Uni Enrol', blurb: 'We submit and follow up' },
  { id: 'ready', number: 3, title: 'Get ready', blurb: 'Extras for your situation' },
];

export interface JourneyStep {
  icon: string;
  /** Short enough to read at a glance. */
  title: string;
  /** One sentence on what the step is, shown when it is opened. */
  detail: string;
  /** How it works in practice, as short points shown under the sentence. */
  how: string[];
  phase: Phase;
}

export interface Scenario {
  id: ScenarioId;
  /** The first choice in the tree: where the student is from. */
  from: 'my' | 'intl';
  /** The leaf: where they study. */
  label: string;
  sub: string;
  icon: string;
  /** Names the branch above the journey, e.g. "Malaysian student → studying in Malaysia". */
  heading: string;
  steps: JourneyStep[];
}

export const FROM_OPTIONS = {
  my: { icon: '🇲🇾', label: 'I’m a Malaysian student' },
  intl: { icon: '🌏', label: 'I’m an international student' },
} as const;

const counselling: JourneyStep = {
  icon: '🧑‍💼',
  title: 'Counselling & pathway match',
  phase: 'choose',
  detail: 'Tell us your goals. We check your results against entry requirements and shortlist the pathways and universities that fit you.',
  how: [
    'Chat with a counsellor on WhatsApp, any time',
    'Or book a video call (virtual) at a time that suits you',
    'Or meet a counsellor in person by appointment',
    'We check your results and give you a shortlist of pathways, with fees',
  ],
};

const scholarships: JourneyStep = {
  icon: '🎓',
  title: 'Scholarship advice',
  phase: 'choose',
  detail: 'We tell you which scholarships and fee waivers you may qualify for, and help you apply for them.',
  how: [
    'We match your results to merit scholarships and fee waivers for your shortlisted universities',
    'You see what each would save you before you decide',
    'We tell you the deadlines and which documents to prepare',
    'We help you fill in and submit the scholarship forms',
  ],
};

const application: JourneyStep = {
  icon: '📝',
  title: 'University application',
  phase: 'apply',
  detail: 'We prepare and submit your application, then follow it up with the university for you.',
  how: [
    'Tick the courses you are ready to apply for, and press Submit',
    'We check your documents and fill in the application with you',
    'We submit it for you',
    'We chase the university and keep you updated on WhatsApp',
  ],
};

const offer: JourneyStep = {
  icon: '📬',
  title: 'Offer & acceptance',
  phase: 'apply',
  detail: 'We help you read the offer and its conditions, and accept it on time.',
  how: [
    'We explain your offer letter in plain words, including any conditions',
    'We help you compare it with your other offers',
    'We remind you of the acceptance deadline and any deposit',
    'We help you accept and pay, then confirm with the university',
  ],
};

export const SCENARIOS: Scenario[] = [
  {
    id: 'my-local',
    from: 'my',
    label: 'Study in Malaysia',
    sub: 'Local university or college',
    icon: '🏫',
    heading: 'Malaysian student → studying in Malaysia',
    steps: [
      counselling,
      scholarships,
      {
        icon: '🏫',
        title: 'Campus visit',
        phase: 'choose',
        detail: 'See the campus before you decide.',
        how: [
          'We book campus tours and open-day visits for you',
          'Join a group visit, or ask for a private one by appointment',
          'We can set up a chat with a current student or lecturer',
          'Can’t travel? Ask for a virtual tour instead',
        ],
      },
      application,
      offer,
      {
        icon: '💳',
        title: 'PTPTN & loan guidance',
        phase: 'ready',
        detail: 'Understand how you can pay for your course.',
        how: [
          'We walk you through PTPTN and what it covers for your course',
          'We show you other study-loan options and a rough monthly repayment',
          'We tell you when to apply and what to prepare',
        ],
      },
      {
        icon: '🏠',
        title: 'Accommodation',
        phase: 'ready',
        detail: 'Find a place to live near your campus.',
        how: [
          'We show you campus halls and nearby private rooms, with prices',
          'We help you apply for the hostel or contact the landlord',
          'We help you compare cost, distance and what is included',
        ],
      },
    ],
  },
  {
    id: 'my-overseas',
    from: 'my',
    label: 'Study overseas',
    sub: 'UK or Australia',
    icon: '✈️',
    heading: 'Malaysian student → studying overseas (UK / Australia)',
    steps: [
      counselling,
      scholarships,
      {
        icon: '💻',
        title: 'Virtual campus tour',
        phase: 'choose',
        detail: 'See the campus and meet the university online before you travel.',
        how: [
          'Join an online campus tour with the university',
          'Book a video session with the admissions team or a current student',
          'Ask us for photos, videos and a map of the area around campus',
        ],
      },
      application,
      offer,
      {
        icon: '🛂',
        title: 'Student visa',
        phase: 'ready',
        detail: 'Step-by-step help with your UK or Australian student visa.',
        how: [
          'We list exactly which documents your visa needs',
          'We check them before you submit, to avoid delays',
          'We guide you through the online form and the visa fee',
          'We prepare you for any interview or biometrics appointment',
        ],
      },
      {
        icon: '💷',
        title: 'Funds & health cover',
        phase: 'ready',
        detail: 'Know how much money to show and which health cover to buy.',
        how: [
          'We tell you the proof of funds your visa needs, in ringgit as well',
          'We explain the UK health surcharge or Australian OSHC and help you buy it',
          'We give you a simple monthly budget for living costs',
        ],
      },
      {
        icon: '🏠',
        title: 'Accommodation',
        phase: 'ready',
        detail: 'Find a place to live near campus before you fly.',
        how: [
          'We show you university halls and private student housing, with prices',
          'We help you apply and book before you fly',
          'We explain deposits, contracts and what to watch out for',
        ],
      },
      {
        icon: '✈️',
        title: 'Pre-departure briefing',
        phase: 'ready',
        detail: 'Get ready for your first weeks abroad.',
        how: [
          'A live online briefing, with time for your questions',
          'What to pack, how to bring money, and how to set up a phone and bank account',
          'What to expect in your first week, and who to call if you need help',
        ],
      },
    ],
  },
  {
    id: 'intl-my',
    from: 'intl',
    label: 'Study in Malaysia',
    sub: 'Coming from abroad',
    icon: '🏫',
    heading: 'International student → studying in Malaysia',
    steps: [
      counselling,
      scholarships,
      {
        icon: '💻',
        title: 'Virtual campus tour',
        phase: 'choose',
        detail: 'See the campus and meet the university online before you arrive.',
        how: [
          'Join an online campus tour with the university',
          'Book a video session with the admissions team or a current international student',
          'Ask us for photos, videos and a map of the area around campus',
        ],
      },
      application,
      offer,
      {
        icon: '🛂',
        title: 'Student pass & visa',
        phase: 'ready',
        detail: 'Help with your Malaysian student pass and visa.',
        how: [
          'We explain the student pass steps, which the university applies for with you',
          'We check your documents before they go in',
          'We help you with the visa approval letter and your entry to Malaysia',
        ],
      },
      {
        icon: '🏥',
        title: 'Medical & insurance',
        phase: 'ready',
        detail: 'Sort out the health checks and insurance your student pass needs.',
        how: [
          'We tell you which medical screening is needed, and where to do it',
          'We help you choose the right student health insurance',
          'We remind you of the dates so nothing delays your pass',
        ],
      },
      {
        icon: '🏠',
        title: 'Accommodation',
        phase: 'ready',
        detail: 'Find a place to live near campus before you arrive.',
        how: [
          'We show you campus halls and private student housing, with prices',
          'We help you apply and book before you arrive',
          'We explain deposits, contracts and what is included',
        ],
      },
      {
        icon: '✈️',
        title: 'Pre-arrival briefing',
        phase: 'ready',
        detail: 'Get ready for your first weeks in Malaysia.',
        how: [
          'A live online briefing, with time for your questions',
          'What to pack, what life costs in Malaysia, and how to set up a phone and bank account',
          'What to expect in your first week, and who to call if you need help',
        ],
      },
    ],
  },
];

export const scenarioById = (id: ScenarioId): Scenario => SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0];
