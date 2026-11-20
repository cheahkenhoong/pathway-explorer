// =============================================================================
// DISCIPLINE ATOMS — Part A: Health, Social Science, Engineering, Built Env
// =============================================================================
// Each atom is institution-agnostic. It describes what studying this subject
// FEELS like, which is roughly 80% consistent across institutions and countries.
// The slider assembles: DISC atom + INST atom + PLACE atom + TRANS atom.
//
// Voice: second person, present tense. Mundane and specific over glossy.
// Every factual claim marked // VERIFY needs checking before publication.
// =============================================================================
import type { DisciplineAtom } from './types';

export const disciplinesA: Record<string, DisciplineAtom> = {

MED: {
  label: "Medicine",
  years: 5,
  chapterOne: {
    title: "Year 1 — the volume problem",
    body: "Nobody warns you that the hard part of first year isn't difficulty, it's volume. Anatomy alone will hand you more terminology in a semester than you learned in five years of school science. Everyone in the room was top of their class; that stops being a distinguishing feature by week three.\n\nThe students who cope are the ones who work out early that you cannot understand your way through this — you have to build a system. Spaced repetition, flashcards, a study group that meets whether or not anyone feels like it. The ones who struggle are usually still trying to study the way they did for SPM or A-Level, reading and re-reading, and finding it no longer works.\n\nDissection or prosection happens in the first months at most schools. People react in ways they didn't predict. Some who were sure they'd be fine aren't; some who dreaded it are steady. Neither reaction says anything about whether you'll be a good doctor.",
    mediaSlots: [
      { label: "VIDEO: first-year medic on the first anatomy session" },
      { label: "PHOTO: the anatomy lab or dissection room" }
    ]
  },
  theTurn: {
    title: "Years 2–3 — the first patient",
    body: "The pivot is the shift from pre-clinical to clinical, and it's the biggest change in the whole degree. You stop being a student who reads about disease and start being a student who stands in a room with someone who has it.\n\nThe first time you take a history on your own, you will forget half of what you meant to ask. Everyone does. The first time a patient asks you a question you can't answer is the moment most people say the job became real.\n\nWard rounds start early — genuinely early, in a way that reorganises your entire life. You'll be on your feet for hours. Consultants ask questions in front of the group and you will not know the answer sometimes. It's called pimping and it is a rite of passage rather than a judgment.",
    mediaSlots: [
      { label: "VIDEO: clinical-year student on their first ward round" }
    ]
  },
  becoming: {
    title: "Final years — the weight arrives",
    body: "By your final year you are doing much of what a junior doctor does, under supervision. Rotations move you every few weeks — surgery, paediatrics, psychiatry, obstetrics — and each one asks a different version of you.\n\nSomewhere in here you'll find out which specialty you're drawn to, often by surprise. The person who came in certain about surgery ends up in psychiatry. The rotation you dreaded turns out to be the one where you feel most like yourself.\n\nFinals are the last big academic hurdle and they are genuinely frightening. After that comes housemanship, and every doctor you meet will tell you that's where the real learning starts."
  },
  andThen: {
    title: "After graduation",
    body: "Housemanship — two years in Malaysia, foundation years in the UK, internship in Australia — is compulsory and hard, with long shifts and real responsibility. Specialty training runs for years beyond that. From starting pre-university to being a specialist is realistically twelve to fifteen years.\n\nRecognition is the thing to check before you enrol, not after. A medical degree qualifies you where it's recognised, and the rules differ by country and change. // VERIFY current MMC recognised-schools list."
  },
  realTalk: [
    "The longest and most expensive undergraduate route on the list, before housemanship pay begins.",
    "Attrition is real, and it's usually not academic. People leave because the life doesn't fit them.",
    "Do not do this because your family wants it. Five years is too long to spend on someone else's plan.",
    "Check recognition of the specific school in the country where you intend to practise, every year."
  ]
},

DENT: {
  label: "Dentistry",
  years: 5,
  chapterOne: {
    title: "Year 1 — hands as well as head",
    body: "Dentistry shares its early science with medicine, but with one addition that reshapes everything: you have to be good with your hands, and you find out quickly whether you are.\n\nPhantom head labs start early. You'll spend hours drilling and filling plastic teeth on a mannequin, and the work is assessed on millimetres. Some people who breezed through A-Level chemistry find this genuinely humbling. Manual skill improves with practice, but it improves slowly, and there's no way to cram it.\n\nCohorts are small — often under a hundred — which means you know everyone and everyone knows how you're doing. That cuts both ways.",
    mediaSlots: [
      { label: "PHOTO: the phantom head lab" },
      { label: "VIDEO: student on the first weeks of drilling practice" }
    ]
  },
  theTurn: {
    title: "Years 3–4 — real mouths",
    body: "Moving from the mannequin to a real patient is the moment. The head moves. The tongue is in the way. The person is nervous and you have to manage that while doing precise work under time pressure.\n\nYou'll need to find your own patients at many schools, which surprises people — a quota of cases to complete before you can qualify, and chasing them becomes a background stress for two years."
  },
  becoming: {
    title: "Final year — clinics and quotas",
    body: "Final year is clinics, quotas and the constant arithmetic of whether you'll have enough completed cases. The clinical skill you have by the end is genuinely impressive compared with where you started."
  },
  andThen: {
    title: "After graduation",
    body: "Compulsory service in Malaysia, foundation training in the UK, or supervised practice in Australia. Private practice is where most people end up, and it's a business as much as a clinical career — many dentists eventually run one."
  },
  realTalk: [
    "Physically demanding in a way people don't anticipate. Back and neck problems are an occupational hazard.",
    "Fewer schools than medicine, so competition for places is sharper.",
    "Manual dexterity matters and cannot be revised for."
  ]
},

PHARM: {
  label: "Pharmacy",
  years: 4,
  chapterOne: {
    title: "Year 1 — chemistry with consequences",
    body: "The first year is heavier on chemistry than most people expect. Organic and physical chemistry return, and this time the answer matters because the molecule is going into a person.\n\nCalculations are the quiet filter. Dosage arithmetic is not hard mathematics, but it must be right every single time, and courses assess it with zero tolerance for error. People who are usually 'close enough' find this uncomfortable.",
    mediaSlots: [{ label: "PHOTO: the dispensing lab" }]
  },
  theTurn: {
    title: "Year 2–3 — from molecule to patient",
    body: "Pharmacology and therapeutics shift the frame. You stop learning what drugs are and start learning what they do to people, which drugs fight each other, and how to spot a prescription that's going to hurt someone.\n\nThis is when most students realise the job is clinical, not retail — pharmacists are the last check before a medicine reaches a patient, and they catch errors constantly."
  },
  becoming: {
    title: "Final year — placements",
    body: "Hospital and community placements dominate. You counsel real patients, and you discover that a large part of the job is explaining things clearly to someone who is frightened or not listening."
  },
  andThen: {
    title: "After graduation",
    body: "A pre-registration or provisionally registered year is required almost everywhere before you can practise independently. Routes split into hospital, community, industry and regulatory, and they are quite different lives."
  },
  realTalk: [
    "More chemistry than students expect, and it doesn't stop after first year.",
    "The pre-registration year is compulsory and its placement is not always where you want it.",
    "Community pharmacy pay in Malaysia is modest relative to the length of training. // VERIFY current ranges."
  ]
},

NURS: {
  label: "Nursing",
  years: 3,
  chapterOne: {
    title: "Year 1 — placements start almost immediately",
    body: "Nursing is unusual: you are on a ward within months, not years. That is thrilling and it is a shock. You'll be nervous, in the way, and useful all at once.\n\nShift work begins early. Nights, weekends, and a rota that doesn't care about your social life. Friends on other courses are going out on a Friday; you're starting a shift at seven the next morning.\n\nThe first time you see something distressing, you'll go home and not know what to do with it. Every nurse has a version of that story."
  },
  theTurn: {
    title: "Year 2 — competence arrives",
    body: "Somewhere in second year you stop being a person who is watching and start being a person who is doing. Skills that terrified you become routine.\n\nYou'll rotate through specialities — surgical, medical, paediatric, mental health — and most people find the one that fits them by elimination rather than by plan."
  },
  becoming: {
    title: "Final year — management and the step up",
    body: "Final placements come with real responsibility and a small caseload of your own. The gap between student and registered nurse closes fast, and the last few months are mostly about confidence."
  },
  andThen: {
    title: "After graduation",
    body: "Employment is reliable and internationally portable — nursing qualifications travel better than almost any other degree, and Malaysian-trained nurses work across the Gulf, UK, Australia and Singapore. // VERIFY current registration requirements per country."
  },
  realTalk: [
    "Emotionally heavy work, and the course does not shield you from that.",
    "Shift patterns start in year one and shape your entire student life.",
    "Pay does not match the difficulty of the work anywhere in the world."
  ]
},

HSCI: {
  label: "Health Sciences",
  years: 3,
  chapterOne: { title: "Year 1 — the broad base",
    body: "A wide first year across physiology, public health, nutrition and research methods. It's a genuinely useful survey, and it's also the year to work out what you actually want, because health sciences is a corridor with many doors rather than a room." },
  theTurn: { title: "Year 2 — choosing a door",
    body: "Specialisation options open. This is the decision that determines whether the degree becomes a career or a stepping stone, and it deserves more thought than most students give it." },
  becoming: { title: "Final year — evidence and research",
    body: "A research project and a heavier emphasis on evidence. Many students use this year to build the case for a postgraduate route into a licensed profession." },
  andThen: { title: "After graduation",
    body: "Common destinations: public health roles, health administration, pharmaceutical and device industry, or postgraduate entry into physiotherapy, dietetics or medicine." },
  realTalk: [
    "Not a licensed profession on its own. Be clear about what you'll do next before you enrol.",
    "Frequently used as a graduate-entry stepping stone. That's a legitimate plan — but plan it deliberately."
  ]
},

PSY: {
  label: "Psychology",
  years: 3,
  chapterOne: {
    title: "Year 1 — statistics ambush",
    body: "The single most common surprise in psychology is how much statistics there is. Students arrive expecting to study people and find themselves learning SPSS, p-values and research design in the first semester.\n\nThis is not a detour. Psychology is an empirical science and the statistics are the discipline's backbone. But it catches out students who chose it as the arts-side science, and it's where the first drop-outs happen.\n\nThe reading is heavy and the writing style is specific — APA format, evidence-led, no rhetorical flourish. Learning to write like a psychologist takes most of first year.",
    mediaSlots: [{ label: "VIDEO: second-year on the statistics shock" }]
  },
  theTurn: {
    title: "Year 2 — the branches separate",
    body: "Clinical, cognitive, developmental, forensic, organisational. Second year is where the field stops being one subject and becomes several, and most students find their affinity here.\n\nIt's also where the hard truth lands: the undergraduate degree does not make you a psychologist. It makes you eligible to train as one. Anyone serious about clinical practice should be planning the postgraduate route from year two, not year three."
  },
  becoming: {
    title: "Final year — your own research",
    body: "The final-year project is a real piece of research you design, run and defend. It's the first time you'll produce knowledge rather than consume it, and for a lot of people it's the best thing they do at university."
  },
  andThen: {
    title: "After graduation",
    body: "A minority go on to clinical or counselling training — competitive, and several more years. The majority take the degree into HR, marketing, UX research, education or social services, where the research and statistics training is genuinely valued. // VERIFY current registration routes in Malaysia."
  },
  realTalk: [
    "Far more statistics than students expect. If you dislike maths, know this going in.",
    "The undergraduate degree alone does not qualify you to practise, anywhere.",
    "One of the most oversubscribed degrees in the market. Differentiate through the research you do."
  ]
},

LAW: {
  label: "Law",
  years: 3,
  chapterOne: {
    title: "Year 1 — reading like a lawyer",
    body: "The volume of reading is the first shock, and the second is that it isn't reading in the ordinary sense. A judgment is thirty pages of dense prose and you're expected to extract the ratio, the reasoning and the dissent from it.\n\nContract and tort are usually the first-year staples and they're the ones that teach you the method. The students who do well early are the ones who learn to read for structure rather than for story.\n\nMoots start early and are terrifying. Standing up to argue in front of a room, being interrupted, being asked something you hadn't prepared for — it's the closest the degree gets to the job.",
    mediaSlots: [{ label: "VIDEO: first-year on their first moot" }]
  },
  theTurn: {
    title: "Year 2 — jurisdiction becomes real",
    body: "Second year is when the question of where you intend to practise stops being abstract. A UK LLB is not automatically a licence to practise in Malaysia; the CLP or the Bar route sits between the two. Students who work this out in year two make better choices than those who discover it after graduating.\n\nSpecialisations open up — commercial, criminal, human rights, IP — and internships in this year matter more than in most degrees."
  },
  becoming: {
    title: "Final year — and the exams after the exams",
    body: "Final year is dissertations and electives, but the real work is the qualification route beyond it. Very few law students walk into practice straight from graduation; almost everyone has another set of professional exams ahead."
  },
  andThen: {
    title: "After graduation",
    body: "Chambering or pupillage, then practice. Many law graduates never practise at all and go into compliance, corporate advisory, policy or business — the degree is respected well beyond the profession. // VERIFY current LPQB recognised-degree list."
  },
  realTalk: [
    "Jurisdiction matters enormously and students underestimate it. Decide where you want to practise first.",
    "The route to practising takes years beyond the degree and costs more money.",
    "Reading load is relentless. If you don't like reading, this will be miserable."
  ]
},

// ------------------------------------------------------------- ENGINEERING
ENGGEN: {
  label: "Engineering (General)",
  years: 4,
  chapterOne: {
    title: "Year 1 — the common year",
    body: "Most engineering programmes run a shared first year: mathematics, mechanics, materials, some programming, and a design project. The maths is the filter. It is not harder than A-Level Further Maths, but it comes faster and it doesn't stop.\n\nThe design project is where people find out whether they like engineering or just liked physics. Building something that has to actually work, in a team, to a deadline, with a budget, is a different activity from solving problems on paper.\n\nThe workshop and lab hours are long. Engineering has more contact hours than almost any other degree, and the timetable is full in a way that business or humanities students find hard to believe.",
    mediaSlots: [
      { label: "PHOTO: the engineering workshop or makerspace" },
      { label: "VIDEO: first-year team on their design project" }
    ]
  },
  theTurn: {
    title: "Year 2 — choosing your branch",
    body: "Specialisation splits the cohort. Choose on what the work actually involves rather than on job titles: mechanical is thermodynamics and machines, electrical is signals and power, civil is structures and site work.\n\nSecond year is also when accreditation starts to matter. Whether the programme is accredited by the Board of Engineers Malaysia, or holds IET or Engineers Australia recognition, determines whether you can register as a professional engineer later. Check this before you enrol, not in final year. // VERIFY BEM accreditation status per programme."
  },
  becoming: {
    title: "Final years — the capstone and industrial training",
    body: "Industrial training is compulsory in Malaysian engineering programmes and it's often the first time the degree connects to a real job. // VERIFY current duration requirements.\n\nThe final-year project is a substantial piece of engineering you'll talk about in every interview for the next two years. Choose it for what it teaches you, not for what sounds impressive."
  },
  andThen: {
    title: "After graduation",
    body: "Graduate engineer, then several years of logged experience before professional registration. Malaysian engineering graduates are portable into Singapore and the Gulf in large numbers."
  },
  realTalk: [
    "Highest contact hours of any degree family. Your timetable will be full.",
    "Accreditation is the single most important thing to verify before enrolling.",
    "Professional registration takes years of documented post-graduate experience."
  ]
},

MECH: {
  label: "Mechanical Engineering",
  years: 4,
  chapterOne: {
    title: "Year 1 — statics, materials, and drawing",
    body: "Mechanics and materials dominate, along with CAD. Learning to draw properly — to communicate a part so precisely that someone else could machine it — is an underrated skill you'll pick up here." },
  theTurn: {
    title: "Year 2 — thermodynamics",
    body: "Thermodynamics is the filter subject in mechanical engineering, and it filters hard. It's abstract in a way the rest of the degree isn't; entropy in particular does not yield to intuition.\n\nFluid mechanics arrives alongside it. Students who work in groups get through these two; students who try to do it alone often don't.\n\nThis is also where the machines start feeling real — engine labs, wind tunnels, materials testing. The moment mechanical engineering clicks is usually the first time a thing you calculated behaves the way you predicted." },
  becoming: {
    title: "Final years — design and manufacture",
    body: "Whole-system design, manufacturing processes, control. The capstone is usually a physical build, and the honest lesson of it is that fabrication takes three times longer than the plan." },
  andThen: {
    title: "After graduation",
    body: "Manufacturing, oil and gas, automotive, HVAC, plant engineering, and increasingly renewables. The most transferable engineering discipline geographically." },
  realTalk: [
    "Thermodynamics is where people fail. Get help in week three, not week ten.",
    "Malaysian mechanical graduates cluster in oil and gas and manufacturing; both are cyclical."
  ]
},

EEE: {
  label: "Electrical & Electronic Engineering",
  years: 4,
  chapterOne: {
    title: "Year 1 — circuits and code",
    body: "Circuit theory, basic electronics, and more programming than students expect. Modern EEE is half software, and anyone hoping to avoid coding is in the wrong degree." },
  theTurn: {
    title: "Year 2 — signals and systems",
    body: "Signals and systems is the wall. Fourier transforms, convolution, the frequency domain — it's the most abstract mathematics in the degree and it arrives all at once.\n\nThe compensation is that this is also when embedded systems and control start, and those are tangible. Making a microcontroller do something in the physical world is the moment a lot of EEE students fall for the subject." },
  becoming: {
    title: "Final years — power or electronics",
    body: "The field splits: power systems and energy on one side, electronics, communications and embedded on the other. They lead to different industries and it's worth choosing deliberately." },
  andThen: {
    title: "After graduation",
    body: "Semiconductors, power utilities, telecommunications, automation. Penang's semiconductor cluster is the largest single employer of Malaysian EEE graduates. // VERIFY current employer landscape." },
  realTalk: [
    "Signals and systems is the filter. It is abstract and it does not wait for you.",
    "If you dislike programming, this is not the escape route from computer science."
  ]
},

CIVIL: {
  label: "Civil Engineering",
  years: 4,
  chapterOne: {
    title: "Year 1 — statics and the site visit",
    body: "Structural mechanics, surveying, materials. The first site visit — hard hat, boots, standing under something enormous being built — is when most civil students confirm they chose right.\n\nSurveying practicals put you outdoors in Malaysian heat with an instrument and a target and a partner who is also sweating. It's oddly memorable." },
  theTurn: {
    title: "Year 2 — structures and soil",
    body: "Structural analysis and geotechnics. Soil mechanics is the surprise difficulty — the ground turns out to be far less predictable than the concrete on top of it, and the mathematics reflects that.\n\nDesign codes enter the picture. A large part of professional civil engineering is knowing and applying codes correctly, and it starts here." },
  becoming: {
    title: "Final years — real projects",
    body: "Large design projects, often modelled on real infrastructure. Industrial training on an actual construction site is where the theory and the mud meet." },
  andThen: {
    title: "After graduation",
    body: "Consultancies, contractors, government infrastructure. The most visible engineering discipline — you can point at your work from a car." },
  realTalk: [
    "Soil mechanics is harder than it looks, and the ground is the riskiest part of any project.",
    "Site work means heat, early starts and steel-toe boots. Some people love it and some really don't.",
    "Employment tracks the construction cycle closely."
  ]
},

ARCH: {
  label: "Architecture",
  years: 3,
  chapterOne: {
    title: "Year 1 — studio culture",
    body: "Studio is not a class, it's a place you live. You'll have a desk, and you'll be at it at times that would alarm your parents. The all-nighter before a crit is a genuine tradition rather than a myth, and it's worth deciding early whether you want that life.\n\nThe crit is architecture's distinctive ritual: you pin up your work and defend it to tutors and guests, in front of everyone. The first one is brutal. Learning not to take criticism of the work as criticism of yourself is most of first year.\n\nModel-making eats time and money. Card, glue, foam, laser cutter queues at 2am.",
    mediaSlots: [
      { label: "PHOTO: the studio at night, models on desks" },
      { label: "VIDEO: student on surviving their first crit" }
    ]
  },
  theTurn: {
    title: "Year 2 — technology meets design",
    body: "Structures, environmental design and construction technology arrive and complicate the pretty drawings. Buildings have to stand up, drain, and not cook their occupants — in the Malaysian climate, the last one is a serious design constraint and a genuinely interesting one." },
  becoming: {
    title: "Year 3 — the portfolio is the point",
    body: "Final year is a major design thesis and the assembly of a portfolio. The portfolio, not the transcript, is what gets you into Part 2 and into practice." },
  andThen: {
    title: "After graduation",
    body: "Part 1 is only the first third. A year in practice, then Part 2, then more practice, then Part 3. Realistically seven years from starting to registering as an architect. // VERIFY current LAM requirements." },
  realTalk: [
    "The longest route to professional registration outside medicine.",
    "Studio hours are extreme and the culture normalises them. Know what you're signing up for.",
    "Architectural salaries are low relative to the training length, especially in the early years."
  ]
},

QS: {
  label: "Quantity Surveying",
  years: 4,
  chapterOne: {
    title: "Year 1 — measurement",
    body: "Construction technology and measurement. Taking off quantities from drawings is the core craft and it is exacting, repetitive work that rewards people who are careful.\n\nQS attracts students who like construction but prefer the commercial side to the design side, and that self-selection makes for a practical, grounded cohort." },
  theTurn: {
    title: "Year 2 — contracts and money",
    body: "Contract law and cost planning. This is where QS becomes interesting: you're the person who knows what things cost and who is liable when they go wrong. On a real project that makes you central rather than peripheral." },
  becoming: {
    title: "Final years — practice and accreditation",
    body: "Industrial placement and a final project. RICS or BQSM accreditation is the whole commercial value of the degree — verify it before you enrol. // VERIFY accreditation status per programme." },
  andThen: {
    title: "After graduation",
    body: "Consultancies, contractors, developers. Quietly one of the most reliably employable built-environment routes in Malaysia and Singapore." },
  realTalk: [
    "Unglamorous and well paid — the opposite trade-off to architecture.",
    "Accreditation is everything. An unaccredited QS degree is a much weaker product."
  ]
},

};
