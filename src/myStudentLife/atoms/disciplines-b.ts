// =============================================================================
// DISCIPLINE ATOMS — Part B: Business, Computing, Creative, Service, Science,
// Education
// =============================================================================
import type { DisciplineAtom } from './types';

export const disciplinesB: Record<string, DisciplineAtom> = {

// ---------------------------------------------------------------- BUSINESS
BUS: {
  label: "Business & Management",
  years: 3,
  chapterOne: {
    title: "Year 1 — the crowded room",
    body: "The first thing to understand about business is that it is the most popular degree in the country, which means the degree itself does not distinguish you. Everyone in your graduating year has one.\n\nFirst year is broad: accounting basics, marketing, organisational behaviour, economics, business statistics. Contact hours are lower than in engineering or health, which means a great deal of unstructured time. What you do with that time is the entire difference between graduates.\n\nGroup work starts immediately and it's where you learn the actual subject — that projects fail for human reasons, not analytical ones.",
    mediaSlots: [{ label: "VIDEO: final-year on what they'd do differently in year one" }]
  },
  theTurn: {
    title: "Year 2 — build the thing that isn't the degree",
    body: "Second year is when the students who will do well separate from the ones who won't, and it has almost nothing to do with grades.\n\nThe separators are: an internship, a case competition, a society you actually run rather than join, a small business you try, or a technical skill — SQL, Python, real Excel modelling — that most business graduates don't have.\n\nSpecialisation opens up: marketing, finance, HR, entrepreneurship, international business. Choose on what the daily work looks like rather than which sounds most impressive."
  },
  becoming: {
    title: "Final year — the portfolio of evidence",
    body: "Capstone and strategy modules. Graduate recruitment starts early in final year and it is competitive; assessment centres and case interviews reward people who have done things, not people who have studied things.\n\nThe honest question a recruiter is asking is: what have you actually run, sold, built or fixed?"
  },
  andThen: {
    title: "After graduation",
    body: "Graduate schemes, management trainee programmes, sales, operations, consulting, family business. Enormous variance in outcomes — wider than in any other degree on this list, and it correlates with what you did alongside the course."
  },
  realTalk: [
    "The most oversubscribed degree in Malaysia. The qualification alone does very little.",
    "Low contact hours mean you must self-direct. Students who don't, drift.",
    "Outcomes vary more than in any other field, and the variance is mostly your own doing."
  ]
},

ACCFIN: {
  label: "Accounting & Finance",
  years: 3,
  chapterOne: {
    title: "Year 1 — the mechanics",
    body: "Financial accounting is a language with rules, and first year is learning to speak it. Double entry either clicks in the first month or it takes a term of grinding; both are normal.\n\nThe unusual feature of this degree is that professional exemptions matter more than your degree classification. ACCA, CIMA, CPA or MICPA papers are what employers count. Understand your programme's exemption profile before you enrol — it is worth more than a ranking. // VERIFY exemptions per programme.",
    mediaSlots: [{ label: "VIDEO: student explaining the ACCA exemption structure" }]
  },
  theTurn: {
    title: "Year 2 — audit, tax and the professional exams",
    body: "Auditing and taxation arrive, and most students start professional papers alongside the degree. Doing both at once is heavy and it's the standard route.\n\nInternship season matters enormously here. The Big Four recruit early and their intern-to-offer conversion is high, which makes second-year summer one of the highest-stakes summers of the degree."
  },
  becoming: {
    title: "Final year — recruitment and specialisation",
    body: "Advanced financial reporting, corporate finance, governance. By now most students know whether they're heading to audit, tax, advisory, or into corporate finance and away from practice."
  },
  andThen: {
    title: "After graduation",
    body: "Audit firms, corporate finance, treasury, shared service centres. The professional qualification continues for years after graduation, and it is the thing that actually sets your ceiling."
  },
  realTalk: [
    "The degree is the smaller half. The professional papers are the real qualification.",
    "Audit years are long-hours years. Everyone in the profession will tell you the same thing.",
    "Shared service centres in KL hire large volumes, but the work can be narrow. Know what you're taking."
  ]
},

ECON: {
  label: "Economics",
  years: 3,
  chapterOne: {
    title: "Year 1 — more mathematical than advertised",
    body: "Students frequently choose economics as the less mathematical alternative to a quantitative degree and discover in week four that it isn't. Calculus, optimisation and statistics run through everything.\n\nMicro and macro are the twin pillars. Micro is tidy and satisfying; macro is contested and messy, and people usually prefer one strongly." },
  theTurn: {
    title: "Year 2 — econometrics",
    body: "Econometrics is the filter and the payoff. It's where economics becomes an empirical craft — you take real data and try to say something defensible about cause and effect. It's also the skill employers pay for.\n\nStudents who take econometrics seriously and learn R or Stata properly end up in a different job market from those who don't." },
  becoming: {
    title: "Final year — your own question",
    body: "A dissertation on a question you choose, with data you find. Fields open up: development, labour, monetary, behavioural, environmental." },
  andThen: {
    title: "After graduation",
    body: "Central banking, policy, consulting, financial analysis, data roles. Postgraduate study is common and often necessary for research economics." },
  realTalk: [
    "Genuinely mathematical. It is not the soft option next to finance.",
    "Econometrics plus a programming language is what makes the degree employable."
  ]
},

ACTSCI: {
  label: "Actuarial Science",
  years: 3,
  chapterOne: {
    title: "Year 1 — probability, hard",
    body: "Actuarial science is a mathematics degree wearing a business jacket. Probability, statistics and financial mathematics from the start, at a level that surprises students who were merely good at school maths.\n\nThe cohort is small and strong. Everyone here was excellent at mathematics, which resets the baseline immediately.",
    mediaSlots: [{ label: "VIDEO: student on the first professional exam attempt" }]
  },
  theTurn: {
    title: "Year 2 — the professional exams begin",
    body: "This is the defining feature of the field: professional exams from SOA, IFoA or equivalent run alongside and long beyond the degree. Pass rates are low by design — often around forty per cent per sitting. // VERIFY current pass rates.\n\nYou will fail one. Almost everyone does. The people who qualify are not the cleverest, they're the ones who sat it again." },
  becoming: {
    title: "Final year — exemptions and internships",
    body: "Exemptions earned through the degree reduce the professional exam load, which is why programme choice matters so much here. Internships at insurers and consultancies are the standard route in." },
  andThen: {
    title: "After graduation",
    body: "Insurance, reinsurance, pensions, risk consulting. Full qualification typically takes six to ten years after graduation, with study leave and exam pressure throughout." },
  realTalk: [
    "The exams continue for years after you graduate, alongside a full-time job.",
    "Well paid and stable, but the qualification grind is longer than almost anything else.",
    "Exemption structure varies by programme and is worth more than institutional prestige."
  ]
},

LOG: {
  label: "Logistics & Supply Chain",
  years: 3,
  chapterOne: {
    title: "Year 1 — how things actually move",
    body: "Operations, transport modes, inventory basics. The subject is more interesting than its name suggests: once you understand supply chains you cannot walk through a supermarket without seeing them." },
  theTurn: {
    title: "Year 2 — optimisation and disruption",
    body: "Network design, procurement, and the mathematics of stock. Post-pandemic, supply chain risk is a serious field rather than a back-office function, and it's a good time to be entering it." },
  becoming: {
    title: "Final year — placement and systems",
    body: "Placements in ports, freight forwarders, manufacturers or retailers. Familiarity with an ERP system is worth more on a CV than most modules." },
  andThen: {
    title: "After graduation",
    body: "Port Klang, Penang manufacturing, Singapore, and every multinational with a regional distribution centre. Quietly one of the strongest employment routes in the country." },
  realTalk: [
    "Unglamorous and consistently in demand — the trade-off is a fair one.",
    "Early roles can be operational and shift-based before they become strategic."
  ]
},

// --------------------------------------------------------------- COMPUTING
CS: {
  label: "Computer Science",
  years: 3,
  chapterOne: {
    title: "Year 1 — the six-week gap",
    body: "For the first six weeks, if you have never coded, it will feel like everyone else knows something you don't. Some of them do — they've been programming since they were fourteen. That gap is real and it is also temporary. It closes by second semester for people who practise between classes rather than only during them.\n\nProgramming is the filter subject, but not in the way maths filters engineers. It filters on habit. The students who write code most days pull ahead of cleverer students who write code only when it's due.\n\nData structures and algorithms arrive in the second half and are the first genuinely hard thing. This is also where discrete mathematics shows up and surprises people who thought computing meant avoiding maths.",
    mediaSlots: [
      { label: "VIDEO: first-year who had never coded before starting" },
      { label: "PHOTO: the lab at a normal hour, not a staged one" }
    ]
  },
  theTurn: {
    title: "Year 2 — building things that outlive the semester",
    body: "Second year is databases, operating systems, networks, software engineering. The projects get big enough that bad decisions in week two hurt in week ten, which is how you learn architecture.\n\nThe single highest-return habit: put everything on GitHub from year one, including the bad early work. Final-year students say this constantly and first-years never listen. The employer looking at your profile in two years wants to see a history, not a snapshot.\n\nThis is also when the branches appear — web, systems, machine learning, security, graphics — and when you should start doing one of them outside of coursework."
  },
  becoming: {
    title: "Final year — the project you'll talk about for two years",
    body: "The final-year project is the single artefact you'll discuss in every interview for the next two years. Choose something you can demonstrate rather than only describe.\n\nRecruiting starts earlier than students expect. Technical interviews test data structures and algorithms — the second-year material — so revising them in final year is normal and necessary."
  },
  andThen: {
    title: "After graduation",
    body: "Software engineering, data, cloud, product. Malaysian graduates are highly portable into Singapore, and remote work has widened the market further. The gap between the best-paid and median computing graduate is enormous and tracks demonstrable skill rather than transcript."
  },
  realTalk: [
    "The degree teaches fundamentals; the employable skills are largely built outside the syllabus.",
    "The first six weeks feel worse than they are. Almost nobody who practises daily stays behind.",
    "Median outcomes are good, top outcomes are excellent, and the difference is portfolio, not grades."
  ]
},

CYBER: {
  label: "Cyber Security",
  years: 3,
  chapterOne: {
    title: "Year 1 — computer science first",
    body: "Cyber security is computer science with a specialism, and the first year reflects that: programming, networks, operating systems. Students hoping to skip the fundamentals and go straight to hacking are disappointed, and they should be — you cannot defend a system you don't understand.\n\nNetworking fundamentals is the underestimated subject. It's more conceptual than it looks and it underpins everything that follows." },
  theTurn: {
    title: "Year 2 — the mental shift",
    body: "Cryptography, ethical hacking, digital forensics. The moment the field becomes real is usually the first successful exploit in a lab environment, because it requires a genuine change in how you think: you stop asking how a system works and start asking how it fails.\n\nThis is when the students who will do well start entering CTF competitions and turning up to security meetups. The gap between people who do this and people who don't is stark by final-year recruiting." },
  becoming: {
    title: "Final year — certifications alongside the degree",
    body: "In security, certifications carry weight comparable to the degree. Starting the right ones in final year rather than after graduation is the difference between a good first job and an ordinary one. // VERIFY which certifications currently carry most weight regionally." },
  andThen: {
    title: "After graduation",
    body: "SOC analyst, penetration tester, security consultant, governance and compliance. In Malaysia the demand clusters in banking, telco and the consulting firms. One of the most internationally portable computing specialisms." },
  realTalk: [
    "Certifications matter as much as the degree, and they cost money.",
    "Much of real security work is governance and documentation, not offensive work.",
    "You need genuine computer science fundamentals. This is not a shortcut around them."
  ]
},

AI: {
  label: "Artificial Intelligence",
  years: 3,
  chapterOne: {
    title: "Year 1 — the maths is the prerequisite",
    body: "Linear algebra, calculus, probability. AI degrees are mathematics degrees with programming attached, and students who chose the field because it sounded exciting sometimes find that out uncomfortably in the first semester.\n\nProgramming runs alongside — Python, and the habits of working with data." },
  theTurn: {
    title: "Year 2 — models stop being magic",
    body: "Machine learning proper: how models are trained, why they fail, what overfitting actually is. The genuinely useful shift is when you stop treating a model as a black box and start understanding the optimisation underneath.\n\nThis is also when the ethical questions become concrete rather than abstract — bias in training data isn't a lecture topic once you've built a model that exhibits it." },
  becoming: {
    title: "Final year — building and evaluating",
    body: "Deep learning, natural language processing, computer vision, and a substantial project. The skill that separates graduates is evaluation: anyone can train a model, far fewer can tell you honestly how well it works." },
  andThen: {
    title: "After graduation",
    body: "ML engineering, data science, research roles. The field moves fast enough that what you learn in year one may be dated by graduation, which makes the fundamentals more valuable, not less." },
  realTalk: [
    "Heavily mathematical. If you dislike linear algebra, this will be a hard three years.",
    "The field changes faster than curricula do. Expect the syllabus to lag.",
    "Many advertised AI roles want postgraduate qualifications."
  ]
},

DATA: {
  label: "Data Science",
  years: 3,
  chapterOne: {
    title: "Year 1 — statistics and code together",
    body: "The two halves arrive at once: statistical thinking and programming. Data science sits between computer science and statistics, and students usually arrive stronger in one than the other." },
  theTurn: {
    title: "Year 2 — the unglamorous truth",
    body: "The honest lesson of second year is that most data work is cleaning data. Messy, missing, wrongly-typed, duplicated data. Modelling is the small exciting fraction on top of a large tedious foundation.\n\nSQL is the single most useful thing you will learn and it is often the least emphasised. Learn it properly." },
  becoming: {
    title: "Final year — the end-to-end project",
    body: "A project that goes from raw data to a defensible conclusion, ideally with something deployed. Communication matters as much as technique: a correct analysis nobody understands has no value." },
  andThen: {
    title: "After graduation",
    body: "Analytics, business intelligence, data engineering, and progressively into machine learning. The most reliably employable of the computing specialisms at graduate level." },
  realTalk: [
    "Most of the job is data cleaning. Anyone who tells you otherwise is selling a course.",
    "SQL and clear communication get more people hired than advanced modelling does."
  ]
},

// ---------------------------------------------------------------- CREATIVE
ARTS: {
  label: "Arts, Design & Media",
  years: 3,
  chapterOne: {
    title: "Year 1 — the portfolio starts now",
    body: "Foundation skills, software, and the beginning of a body of work. The central fact of this field is that the portfolio is the qualification. The transcript is nearly irrelevant; the work is everything.\n\nCrits are the assessment culture here as in architecture — your work on a wall, discussed openly. It stings, and learning to separate the work from yourself is the real first-year curriculum.",
    mediaSlots: [
      { label: "PHOTO: student work on the studio wall" },
      { label: "VIDEO: alumni on how their portfolio got them hired" }
    ]
  },
  theTurn: {
    title: "Year 2 — a voice, and clients",
    body: "Specialisation into graphic design, film, animation, interior, fashion, advertising or games. Live briefs with real clients start, and they teach the thing school cannot: that a client will reject work you love for reasons that have nothing to do with quality.\n\nThe students who develop a recognisable point of view in second year are the ones with careers. Technical competence is table stakes." },
  becoming: {
    title: "Final year — the showcase",
    body: "Degree show and final portfolio. Industry attends these, and the work you show is your entry to the market. Everything in final year should be built for that." },
  andThen: {
    title: "After graduation",
    body: "Agencies, studios, in-house teams, freelance. Early pay is low across the board and freelance income is unstable for the first few years. Reputation compounds slowly and then quickly." },
  realTalk: [
    "The portfolio is the qualification. Nobody will ask about your grades.",
    "Early career pay is genuinely low and freelancing is unstable at first.",
    "Material costs, software and equipment add real money to the sticker price."
  ]
},

// ----------------------------------------------------------------- SERVICE
HOSP: {
  label: "Hospitality",
  years: 3,
  chapterOne: {
    title: "Year 1 — you will work a shift",
    body: "Hospitality programmes put you into operations early — training restaurants, front office simulations, real service. This is deliberate and it is the point: the industry is run by people who have done the jobs.\n\nStudents who expect a management degree and get a service shift sometimes bristle. The ones who take it seriously are the ones who get promoted fast later, because the industry can tell." },
  theTurn: {
    title: "Year 2 — the placement",
    body: "Industrial placement is the defining year — usually six months to a year, often overseas, sometimes unpaid or barely paid. It is where the degree stops being theory. Many students get their first job offer from their placement employer.\n\nThe hours are real: split shifts, weekends, festive periods when everyone else is celebrating." },
  becoming: {
    title: "Final year — revenue, not service",
    body: "The final year moves upstream into revenue management, asset management and strategy. Hospitality at senior level is a finance and operations job with a service culture." },
  andThen: {
    title: "After graduation",
    body: "Hotels, F&B groups, cruise lines, events, airlines, and increasingly hospitality-adjacent tech and real estate. Genuinely international — the qualification travels well." },
  realTalk: [
    "Unsociable hours are not a phase; they're the industry.",
    "Early pay is low and progression depends on mobility — usually meaning relocation.",
    "The placement year is the most important part of the degree. Choose it carefully."
  ]
},

CULIN: {
  label: "Culinary Arts",
  years: 3,
  chapterOne: {
    title: "Year 1 — knife skills and standing up",
    body: "Kitchen days start early and you are on your feet for all of them. The first term is fundamentals — knife work, stocks, sauces, mise en place — drilled until they're automatic.\n\nThe discipline of a professional kitchen is stricter than most students expect: uniform, timing, hierarchy, and no tolerance for lateness. That's not tradition for its own sake, it's how a service runs.",
    mediaSlots: [{ label: "PHOTO: the training kitchen mid-service" }]
  },
  theTurn: {
    title: "Year 2 — service under pressure",
    body: "Training restaurant service with real paying customers. The gap between cooking well and cooking well at speed, forty covers at once, is where people find out whether the kitchen is for them.\n\nCosting and food-cost control arrive too, and they're the difference between a good cook and someone who can run a business." },
  becoming: {
    title: "Final year — your own food",
    body: "Menu development, a specialism, and often a final showcase where you design and execute a full menu. This is the first time the work is genuinely yours." },
  andThen: {
    title: "After graduation",
    body: "Kitchens, hotel groups, F&B management, food product development, and eventually for many, their own place. The route from commis to head chef is long and it is not academic." },
  realTalk: [
    "Physically hard work with burns, cuts and long hours as ordinary features.",
    "Starting pay is low and the hierarchy is steep. Progression is on skill and stamina.",
    "One of the few fields where a degree is genuinely optional. Be clear why you want one."
  ]
},

// ----------------------------------------------------------------- SCIENCE
BIOMED: {
  label: "Biomedical Science",
  years: 3,
  chapterOne: {
    title: "Year 1 — lab hands",
    body: "Cell biology, biochemistry, physiology, and a great deal of lab time. Pipetting, aseptic technique, keeping a lab book that someone else could follow. These are craft skills and they take a year to become natural." },
  theTurn: {
    title: "Year 2 — specialising, and the honest question",
    body: "Immunology, microbiology, molecular biology, pathology. Second year is also when students should ask the honest question about this degree: what is it for?\n\nFor some it's a route into research. For many it's a graduate-entry stepping stone into medicine or allied health. For others it leads to diagnostic labs or the pharmaceutical industry. All three are legitimate — but they require different second-year decisions." },
  becoming: {
    title: "Final year — the research project",
    body: "A laboratory research project, which is the first time you generate original data. It's also the best signal of whether a research career suits you." },
  andThen: {
    title: "After graduation",
    body: "Diagnostic laboratories, pharmaceutical and device industry, research assistant roles, or postgraduate study. Many students use it as a bridge into a licensed profession." },
  realTalk: [
    "Not a licensed profession. Employment is narrower than the degree's popularity suggests.",
    "Medical Laboratory Science is often more directly employable for similar content.",
    "Research careers realistically require a postgraduate degree."
  ]
},

BIOTECH: {
  label: "Biotechnology",
  years: 3,
  chapterOne: { title: "Year 1 — biology with engineering intent",
    body: "Molecular biology, biochemistry, microbiology — and a framing that's different from pure science: the point is to make something. Fermentation, bioprocessing and product thinking appear early." },
  theTurn: { title: "Year 2 — scale-up",
    body: "The interesting problem in biotechnology is that things which work in a flask fail in a tank. Bioprocess engineering and scale-up are where the field becomes distinct from biomedical science." },
  becoming: { title: "Final year — project and industry",
    body: "A research or product-development project, often with industry input. Regulatory and IP awareness starts to matter." },
  andThen: { title: "After graduation",
    body: "Agri-biotech and palm oil research are the largest Malaysian employers; pharmaceutical manufacturing and food science follow. Many graduates go postgraduate or overseas." },
  realTalk: [
    "The Malaysian biotech industry is thinner than the number of graduates suggests.",
    "Postgraduate study is common and often necessary for the interesting roles."
  ]
},

MLS: {
  label: "Medical Laboratory Science",
  years: 4,
  chapterOne: { title: "Year 1 — precision as a habit",
    body: "Similar science to biomedical science, with a professional and regulated frame from the start. Accuracy is not a virtue here, it's a requirement — a wrong result changes someone's treatment." },
  theTurn: { title: "Years 2–3 — the disciplines",
    body: "Haematology, clinical chemistry, histopathology, microbiology, transfusion science. Each is a distinct craft with its own instruments and its own failure modes." },
  becoming: { title: "Final year — clinical placement",
    body: "Extended placement in a working diagnostic laboratory, doing real work on real samples under supervision." },
  andThen: { title: "After graduation",
    body: "Hospital and private diagnostic laboratories, research support, diagnostics industry. More directly employable than biomedical science because the role is professionally recognised." },
  realTalk: [
    "Invisible work — you rarely meet the patients whose care you change.",
    "Shift work in hospital laboratories is normal.",
    "Check professional recognition of the specific programme. // VERIFY current requirements."
  ]
},

PHYSIO: {
  label: "Physiotherapy",
  years: 4,
  chapterOne: { title: "Year 1 — anatomy through your hands",
    body: "Anatomy, but learned differently from medicine: you learn it by palpation, on each other. Practical classes involve touching and being touched, which is unfamiliar at first and normal within a month." },
  theTurn: { title: "Years 2–3 — placements begin",
    body: "Musculoskeletal, neurological, cardiorespiratory. Placements start and you treat real patients early. The hardest part isn't technique, it's motivating someone who is in pain and has stopped believing they'll improve." },
  becoming: { title: "Final year — autonomy",
    body: "Longer placements with a caseload of your own, and the shift from student to clinician happens in the last few months." },
  andThen: { title: "After graduation",
    body: "Hospitals, private clinics, sports teams, community and aged care. Stable demand and internationally portable with registration. // VERIFY registration requirements per country." },
  realTalk: [
    "Physically demanding work — you are on your feet and using your body all day.",
    "Emotionally taxing with chronic-pain and rehabilitation caseloads.",
    "Placement locations are allocated and are not always convenient."
  ]
},

VET: {
  label: "Veterinary Medicine",
  years: 5,
  chapterOne: { title: "Year 1 — many species at once",
    body: "The scale of the material is the shock: you're learning the anatomy and physiology of several species rather than one. Dogs, cats, cattle, horses, poultry, exotics.\n\nMost programmes require animal handling experience before you even apply, and extramural placements start early." },
  theTurn: { title: "Years 2–3 — clinical and farm",
    body: "Clinical rotations across small animal, farm, equine and wildlife. Farm work means early mornings, mud and physical strength. Many students discover their preference is nothing like what they assumed." },
  becoming: { title: "Final years — practice",
    body: "Clinical rotations with real cases and real owners. Euthanasia is part of the job and the course does not shield you from it." },
  andThen: { title: "After graduation",
    body: "Small animal practice, farm and production animal work, government veterinary services, research. Fewer schools than medicine and a long training route." },
  realTalk: [
    "Veterinary medicine has among the highest rates of occupational stress of any profession.",
    "Pay is substantially lower than medicine for comparable training length.",
    "Very few schools worldwide, so entry is extremely competitive."
  ]
},

// --------------------------------------------------------------- EDUCATION
EDU: {
  label: "Education",
  years: 4,
  chapterOne: { title: "Year 1 — theory before the classroom",
    body: "Learning theory, child development, curriculum design. It's more theoretical than students expect, and the gap between theory and a room of thirty children is the whole education of the degree." },
  theTurn: { title: "Years 2–3 — practicum",
    body: "School placements are the pivot. Standing in front of a class for the first time is genuinely frightening and it is also the moment most people find out whether they want this life.\n\nClassroom management, not subject knowledge, is what separates people who cope from people who struggle." },
  becoming: { title: "Final year — your own classroom",
    body: "Extended teaching practice with real responsibility for planning, assessment and a group of children who will remember you." },
  andThen: { title: "After graduation",
    body: "Government and private schools, international schools, tuition centres, curriculum and edtech. Registration rules differ by country and matter if you intend to move. // VERIFY current requirements." },
  realTalk: [
    "The workload extends well beyond school hours — planning and marking are the invisible half.",
    "International school roles pay considerably better than local ones and are competitive.",
    "It is a vocation. People who enter without one leave within a few years."
  ]
},

ECE: {
  label: "Early Childhood Education",
  years: 3,
  chapterOne: { title: "Year 1 — how small children actually learn",
    body: "Child development, play-based pedagogy, observation. The theory is genuinely interesting — the science of how a three-year-old builds a mind is more sophisticated than most people assume." },
  theTurn: { title: "Year 2 — placement and stamina",
    body: "Placements in nurseries and kindergartens. The realisation of this year is usually physical: this work takes enormous energy, and you'll be tired in a way that surprises you." },
  becoming: { title: "Final year — leading a setting",
    body: "Curriculum planning, working with parents, and the management side of running an early years setting." },
  andThen: { title: "After graduation",
    body: "Kindergartens, international preschools, early intervention, and increasingly running your own centre — a common and viable route in Malaysia." },
  realTalk: [
    "Strong demand, modest pay. The gap between the two is the honest headline.",
    "Physically and emotionally demanding in ways that don't show from outside.",
    "Ownership of a centre is where the earnings are, and that is a business skill as much as an educational one."
  ]
},

};
