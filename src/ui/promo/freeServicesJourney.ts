/** PROPOSED list of the free services for the "How Our Services Work" pop-up: one flow in three stages (choose, apply, get ready), each service with a short description and
 * how it works in practice. Placeholder wording for review, not confirmed service terms. Kept apart from the pop-up so the content is
 * easy to edit and test. */

/** The three stages the services are grouped into, in order: a flow from choosing to being ready to go. */
export type Phase = 'choose' | 'apply' | 'ready';

export const PHASES: { id: Phase; number: number; title: string; blurb: string }[] = [
  { id: 'choose', number: 1, title: 'Choose', blurb: 'We help you pick' },
  { id: 'apply', number: 2, title: 'Apply with Uni Enrol', blurb: 'We submit and follow up' },
  { id: 'ready', number: 3, title: 'Get ready', blurb: 'Extras for your situation' },
];

export interface FreeService {
  phase: Phase;
  icon: string;
  /** Short enough to read at a glance. */
  title: string;
  /** One sentence on what the service is, shown when it is opened. */
  detail: string;
  /** How it works in practice, as short points shown under the sentence. */
  how: string[];
}

export const FREE_SERVICES: FreeService[] = [
  {
    icon: '🧑‍💼',
    phase: 'choose',
    title: 'Counselling & pathway match',
    detail: 'Tell us your goals. We check your results against entry requirements and shortlist the pathways and universities that fit you.',
    how: [
      'Chat with a counsellor on WhatsApp, any time',
      'Or book a video call (virtual) at a time that suits you',
      'Or meet a counsellor in person by appointment',
      'We check your results and give you a shortlist of pathways, with fees',
    ],
  },
  {
    icon: '🎓',
    phase: 'choose',
    title: 'Scholarship advice',
    detail: 'We tell you which scholarships and fee waivers you may qualify for, and help you apply for them.',
    how: [
      'We match your results to merit scholarships and fee waivers for your shortlisted universities',
      'You see what each would save you before you decide',
      'We tell you the deadlines and which documents to prepare',
      'We help you fill in and submit the scholarship forms',
    ],
  },
  {
    icon: '🏫',
    phase: 'choose',
    title: 'Campus visits & tours',
    detail: 'See the campus before you decide.',
    how: [
      'We book campus tours and open-day visits for you, or a private one by appointment',
      'We can set up a chat with a current student or lecturer',
      'Can’t travel? Join a virtual tour or a video session with the admissions team',
    ],
  },
  {
    icon: '📝',
    phase: 'apply',
    title: 'University application',
    detail: 'We prepare and submit your application, then follow it up with the university for you.',
    how: [
      'Tick the courses you are ready to apply for, and press Submit',
      'We check your documents and fill in the application with you',
      'We submit it for you',
      'We chase the university and keep you updated on WhatsApp',
    ],
  },
  {
    icon: '📬',
    phase: 'apply',
    title: 'Offer & acceptance',
    detail: 'We help you read the offer and its conditions, and accept it on time.',
    how: [
      'We explain your offer letter in plain words, including any conditions',
      'We help you compare it with your other offers',
      'We remind you of the acceptance deadline and any deposit',
      'We help you accept and pay, then confirm with the university',
    ],
  },
  {
    icon: '🛂',
    phase: 'ready',
    title: 'Visa & student pass',
    detail: 'If you are studying overseas or coming to Malaysia from abroad, we help with your student visa or pass.',
    how: [
      'We list exactly which documents your visa or pass needs',
      'We check them before you submit, to avoid delays',
      'We guide you through the online form and the fee',
      'We prepare you for any interview or biometrics appointment',
    ],
  },
  {
    icon: '💳',
    phase: 'ready',
    title: 'Fees, loans & health cover',
    detail: 'Understand how you can pay for your course, and what you need to show or buy.',
    how: [
      'Studying in Malaysia: we walk you through PTPTN and other study-loan options',
      'Studying overseas: we tell you the proof of funds your visa needs, and help with the UK health surcharge or Australian OSHC',
      'Coming to Malaysia: we help you with the medical check and student insurance',
      'We give you a simple monthly budget for living costs',
    ],
  },
  {
    icon: '🏠',
    phase: 'ready',
    title: 'Accommodation',
    detail: 'Find a place to live near campus.',
    how: [
      'We show you university halls and private student housing, with prices',
      'We help you apply for the hostel or contact the landlord',
      'We explain deposits, contracts and what to watch out for',
    ],
  },
  {
    icon: '✈️',
    phase: 'ready',
    title: 'Pre-departure briefing',
    detail: 'Get ready for your first weeks, whether you are moving abroad or to a new city.',
    how: [
      'A live online briefing, with time for your questions',
      'What to pack, how to bring money, and how to set up a phone and bank account',
      'What to expect in your first week, and who to call if you need help',
    ],
  },
];
