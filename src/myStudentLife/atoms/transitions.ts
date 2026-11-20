// =============================================================================
// PRE-UNIVERSITY + TRANSITION ATOMS
// =============================================================================
// Transitions carry most of the emotional weight in a pathway and are the most
// reusable content in the system. The "first time leaving home" atom serves
// hundreds of pathways. Prioritise these over institution atoms.
// =============================================================================
import type { PreUAtom, TransitionAtom } from './types';

export const preU: Record<string, PreUAtom> = {

ALEVEL: {
  label: "A-Level",
  duration: "18–24 months",
  body: "Two years, three or four subjects, and almost everything riding on exams at the end. A-Level is the most portable pre-university qualification in the world — it opens the UK, Australia, Singapore, Hong Kong and Malaysia without needing translation — and it asks for a specific kind of nerve.\n\nThe first shock is how little structure there is compared with school. Fewer contact hours, more independent study, and nobody chasing you. Students who were carried by weekly homework find the first term uncomfortably quiet, and then find January terrifying.\n\nThe second shock is depth. A-Level goes further into fewer subjects than SPM went into many. It is genuinely harder, and the jump is real.\n\nWho it suits: people who perform under exam pressure and can self-direct for long stretches. Who it doesn't: people who work steadily but freeze in exam halls — SACE or a foundation year may serve them better, and choosing on that basis is not a failure of ambition.",
  mediaSlots: [
    { label: "VIDEO: A-Level student on the jump from SPM" },
    { label: "PHOTO: the college common room on a normal weekday" }
  ],
  realTalk: [
    "Almost all of the grade rests on final exams. There is very little coursework cushion.",
    "Two years is longer than most foundation routes and delays your degree start.",
    "Universally recognised, which is exactly why it's worth the extra time for anyone considering abroad."
  ]
},

SACE: {
  label: "SACE / AUSMAT",
  duration: "10–12 months",
  body: "The South Australian and Western Australian matriculation routes are coursework-heavy and shorter than A-Level, usually finishing inside a year.\n\nThe difference is temperamental more than academic. Assignments, projects and continuous assessment count for a large share of the final result, so a bad day in an exam hall doesn't undo a year. It rewards students who work steadily and punishes students who leave things until the deadline, which is the exact opposite of the A-Level profile.\n\nIt's built as an Australian entry route and is strongest there, though it's accepted widely elsewhere. // VERIFY current UK acceptance by university.\n\nThe pace is the trade-off: less time means less slack. Falling behind in a twelve-month programme is harder to recover from than falling behind in a twenty-four month one.",
  realTalk: [
    "Coursework-heavy, so procrastination hurts more here than in A-Level.",
    "Shortest common route to a degree, which saves a year of fees and living costs.",
    "Strongest for Australian entry. Check acceptance carefully if the UK is the goal."
  ]
},

MUFY: {
  label: "MUFY (Monash University Foundation Year)",
  duration: "10–12 months",
  body: "Built specifically as an entry route into Monash, and accepted by a wide range of other Australian and international universities. In Malaysia it's delivered at Sunway College and Taylor's College rather than at Monash itself. // VERIFY current provider list.\n\nThe advantage is directness: it's designed backwards from what a Monash first-year needs, so the transition into the degree is smoother than from a general qualification. Students on a clear Monash pathway often find it the most efficient route available.\n\nThe cost is optionality. A qualification designed for one destination is a narrower instrument than A-Level, and changing your mind late is more expensive.",
  realTalk: [
    "Efficient if Monash is genuinely the plan. Constraining if it isn't.",
    "Delivered at partner colleges in Malaysia, not on a Monash campus.",
    "Compare guaranteed-entry conditions carefully — they're the real value of the route."
  ]
}

};

export const transitions: Record<string, TransitionAtom> = {

"TRANS-HOME-CAMPUS": {
  label: "Living at home to living on campus",
  weight: "P1 — highest emotional weight in most Malaysian pathways",
  body: "This is the largest change in most pathways and it is almost never the one students are focused on. They're thinking about the course. The thing that will actually reorganise their life is that nobody is going to wake them up.\n\nThe first two weeks are logistics and adrenaline. Where the laundry is, how the water heater works, which shop is open late. Then around week four, when the novelty thins and the first assignment lands, is when it hits. This is so consistent that it's worth telling students in advance: the low point is week four, it happens to almost everyone, and it passes.\n\nFood is the specific and underrated thing. Not having someone else's cooking available is a daily small loss that accumulates. Most students eat badly for the first month and then work it out.\n\nThe compensation arrives later and it's large. The independence you build in the first semester is permanent. Almost everyone who moves out says, a year on, that they would not go back.",
  mediaSlots: [
    { label: "VIDEO: three students on their first month living away from home" },
    { label: "PHOTO: a real student room, unstaged" }
  ],
  realTalk: [
    "Week four is the hard week. Knowing that in advance genuinely helps.",
    "Budget for the boring things: bedding, a fan, a rice cooker, transport, the first month of eating badly.",
    "Homesickness is not a sign you chose wrong."
  ]
},

"TRANS-PEN-SWK": {
  label: "Peninsular Malaysia to Sarawak or Sabah",
  weight: "P1 — the underrated big move",
  body: "Moving from the Klang Valley to Kuching or Miri is treated in most planning as a domestic move. It is not. It is 1,000km across the South China Sea, and you clear immigration entering your own country — Sarawak controls its own borders, which surprises nearly everyone the first time.\n\nGoing home stops being a drive and becomes a flight. That single change reshapes the year: Raya and Chinese New Year now require booking ahead and paying airfares, and a spontaneous weekend at home stops being possible.\n\nWhat you get in exchange is a different Malaysia. The food alone justifies the move — kolo mee, Sarawak laksa, midin. Campus life is more intense precisely because the town is smaller and there's less city to disappear into, so cohorts become close in a way Klang Valley campuses rarely manage.\n\nAnd the weekends are extraordinary. Mulu, Niah, Bako. Brunei is an hour up the road from Miri. Students who make use of this come back with a version of university that their friends in Subang simply did not have.",
  mediaSlots: [
    { label: "VIDEO: Peninsular student on their first semester in Sarawak" },
    { label: "PHOTO: the local food scene, not the campus" },
    { label: "VIDEO: a weekend trip — Mulu, Niah or Bako" }
  ],
  realTalk: [
    "You need your passport or MyKad and you go through immigration. Plan for it.",
    "Flights home at Raya and CNY are expensive and sell out. Book in August.",
    "Living costs are meaningfully lower than the Klang Valley, but airfares eat some of the saving."
  ]
},

"TRANS-KL-UK": {
  label: "Klang Valley to the United Kingdom",
  weight: "P1",
  body: "The visa and the flight are the parts students prepare for. The parts that actually land are the weather, the money and the quiet.\n\nCold is not the problem — the dark is. In December it is properly dark by four in the afternoon, and for someone who has lived their whole life at the equator with twelve hours of daylight every single day, that does something. It's worth knowing in advance that the January slump is a real, widely-shared experience and not a personal failing.\n\nMoney recalibrates painfully. Converting every price back to ringgit for the first month is normal and unhelpful; most people stop by November. Cooking becomes a survival skill fast, and the Asian supermarket in your city becomes important in a way you didn't expect.\n\nThe good part: the UK is small and trains go everywhere. Weekends in other cities, and Europe genuinely reachable on a budget flight. And you will find Malaysians — most UK universities have a Malaysian society and the first Malaysian Night you attend will feel like an enormous relief.",
  mediaSlots: [
    { label: "VIDEO: Malaysian student on their first British winter" },
    { label: "PHOTO: the Malaysian society or Malaysian Night" },
    { label: "VIDEO: what a week's food shop actually costs" }
  ],
  realTalk: [
    "Darkness in December and January affects most people. Plan for it rather than being ambushed.",
    "Budget for the first month properly: deposit, bedding, a winter coat, and food before your account is set up.",
    "Check current visa work rights and post-study rules — they change frequently. // VERIFY."
  ]
},

"TRANS-KL-AU": {
  label: "Klang Valley to Australia",
  weight: "P1",
  body: "Australia is the easier transition of the two big overseas routes, and the reasons are practical. Perth is in the same time zone as KL, so calling home doesn't require arithmetic. The food is familiar — Malaysian restaurants in Melbourne and Sydney are numerous and good. And the climate doesn't ambush you the way a British winter does, though Melbourne in July is colder than Malaysians expect.\n\nThe genuine shock is cost. Sydney and Melbourne are among the most expensive cities in the world for accommodation, and rent will be the single biggest line in your budget by a wide margin. Adelaide, Perth, Wollongong and the regional cities are dramatically cheaper and this deserves more weight in the decision than it usually gets.\n\nWork rights make a material difference here in a way they don't everywhere. Part-time work while studying is normal and expected. // VERIFY current student visa work-hour limits.\n\nAustralian teaching is less formal than students expect. Calling a professor by their first name feels wrong for about a month.",
  mediaSlots: [
    { label: "VIDEO: Malaysian student on the cost of living in Sydney or Melbourne" },
    { label: "PHOTO: the Malaysian food scene in the destination city" }
  ],
  realTalk: [
    "Accommodation cost is the dominant variable. Choosing a cheaper city changes the total by a lot.",
    "Same time zone as Malaysia in Perth; two to three hours ahead on the east coast.",
    "Check post-study work rights for your specific qualification level. // VERIFY."
  ]
},

"TRANS-2PLUS1": {
  label: "The 2+1 transfer year",
  weight: "P1 — the emotional peak of most transfer pathways",
  body: "You arrive somewhere new for your final year, and everyone there has already had two years to form their friendships.\n\nThis is the part of a 2+1 that nobody puts in the brochure and it is the part that matters most. Transfer students consistently say the academic transition was manageable and the social one was hard. The people around you aren't unfriendly; they're just already sorted.\n\nWhat works, according to people who've done it: find the other transfer students immediately, because they're in the same position and they're looking too. Join something in the first fortnight, before the term gets heavy. Accept that the first month will be lonelier than the second.\n\nThe academic side has its own texture. Assessment style often differs from what you're used to, and the final-year modules assume knowledge from a second year you did somewhere else, so there will be gaps. Ask early rather than hoping.\n\nAnd the compensation is real: you get the overseas degree, the overseas graduation, and the cost of two years at home rather than three away. For a lot of families, that arithmetic is the entire reason the pathway exists.",
  mediaSlots: [
    { label: "VIDEO: transfer student on their first month at the destination campus" },
    { label: "VIDEO: what they wish they'd known before transferring" }
  ],
  realTalk: [
    "Socially the hardest single move in any pathway. Prepare for it rather than assuming it'll be fine.",
    "Confirm credit transfer in writing before you commit. Do not rely on a verbal assurance.",
    "You graduate with the destination university's degree — check exactly how the transcript reads."
  ]
},

"TRANS-BRANCH-PARENT": {
  label: "Branch campus to the parent campus overseas",
  weight: "P1",
  body: "The smoothest transfer available, because it isn't really a transfer — same university, same unit codes, often the same materials. Students moving from Monash Malaysia to Clayton, Curtin Malaysia to Perth, or Southampton Malaysia to Southampton are continuing rather than switching.\n\nThe administrative ease is genuine and worth a lot. Credit is not in question. Your student record follows you.\n\nWhat still changes is everything social and geographical. A branch campus in Malaysia and its parent are different institutions in every way that isn't on paper — scale, weather, cost, culture, cohort. Students sometimes underestimate this precisely because the academic continuity is so seamless.\n\nThe strategic point worth surfacing: a branch campus pathway has a door built into it. A student choosing Curtin Miri or Swinburne Sarawak is not choosing a domestic degree — they're choosing a route with Perth or Melbourne available at the end of it. That's a very different proposition from an unaffiliated local degree, and it's often the most compelling thing about the pathway.",
  mediaSlots: [
    { label: "VIDEO: student who moved from the Malaysia campus to the parent campus" }
  ],
  realTalk: [
    "Academically the easiest transfer. Socially it is still a full international move.",
    "Costs rise substantially in the overseas years. Model the whole pathway, not the first part.",
    "The transfer is usually conditional on results. Know the threshold from year one."
  ]
},

"TRANS-PREU-DEGREE": {
  label: "Pre-university to first year of a degree",
  weight: "P1",
  body: "The step people underestimate, because it looks small on a timeline. Same campus sometimes, same city usually, just the next box along.\n\nWhat changes is the structure. Pre-U is small classes and someone noticing when you don't turn up. First year of a degree is large cohorts, more independence, and a real possibility of drifting for six weeks before anyone says anything.\n\nThe friendship group usually breaks up here too. Your pre-U cohort scatters to different universities and different countries, and this is often the first serious loss students experience in the pathway. Group chats stay busy for a term and then thin out.\n\nThe useful reframe: first year of a degree is where you rebuild, and everyone else in the room is doing the same thing at the same time. It's the one moment in university when everybody is equally new.",
  realTalk: [
    "Contact hours drop and self-direction matters much more. That catches people out.",
    "Your pre-U friendship group will scatter. That's normal and it's still a loss.",
    "First-year grades often count less than later years, but the habits you form in it count enormously."
  ]
},

"TRANS-INTERNSHIP": {
  label: "The industrial placement",
  weight: "P1",
  body: "Compulsory in Malaysian engineering, hospitality and many computing programmes, and optional-but-decisive elsewhere. It's the first time the degree touches a real job, and it changes how students see the rest of the course.\n\nThe common experience: the first two weeks you're useless and know it. By week six you're doing real work. By the end you understand what the industry actually does all day, which is usually different from what the syllabus implied.\n\nPlacement quality varies enormously and it's worth being strategic. A well-chosen placement converts to a job offer at a meaningful rate; a badly chosen one is three months of photocopying. Ask final-year students where they went and whether it was worth it — they'll tell you honestly.\n\nPay varies from nothing to a reasonable allowance. // VERIFY typical ranges by sector.",
  mediaSlots: [
    { label: "VIDEO: student on what their placement was actually like day to day" }
  ],
  realTalk: [
    "Placement quality varies wildly. Choose deliberately rather than taking the first offer.",
    "Many placements convert to graduate offers — that's the real value.",
    "Some are unpaid or barely paid. Factor it into the year's budget."
  ]
},

"TRANS-GRAD": {
  label: "Final semester to first job",
  weight: "P1",
  body: "The last stretch is stranger than students expect. You're finishing a dissertation or a capstone while applying for jobs, and the two demand completely different kinds of attention.\n\nRecruiting starts earlier than most students realise — for the competitive graduate schemes, applications open the autumn before graduation, which means final-year semester one, not semester two. Students who find this out in March have missed the cycle.\n\nThe genuine emotional feature of this period is anticlimax. There's a long gap between the last exam and any sense of arrival, and a lot of people feel flat rather than triumphant. That's ordinary.\n\nAnd then there's the scattering. The people you've lived beside for three or four years move to different cities and different countries within weeks of graduating. Almost everyone says this was harder than they expected.",
  mediaSlots: [
    { label: "VIDEO: recent graduate on their first six months of work" }
  ],
  realTalk: [
    "Graduate scheme applications open a year before you start. Find the dates in your penultimate year.",
    "The first job is not the last job. It matters less than final-year students believe.",
    "Post-graduation flatness is common and rarely discussed."
  ]
}

};
