# Malaysia Higher Education Pathway Graph — Academic Prerequisite Knowledge Base
Version: 1.0
Date: 2026-08-13
Purpose: Phase 1 knowledge base for a career-led higher-education pathway graph

---

## 1. Purpose and scope

This document defines the academic prerequisite knowledge that the pathway graph should use to determine whether a student can progress from a current school or pre-university qualification into a future field of study.

The system must distinguish between:

1. **Hard eligibility requirements** — the student must satisfy these to enter a programme/pathway.
2. **University-specific requirements** — requirements that differ by institution or programme.
3. **Professional-body requirements** — requirements imposed or governed by bodies such as the Malaysian Medical Council.
4. **Readiness indicators** — useful indicators of academic preparedness, but not formal admission requirements.
5. **Recommended/competitive thresholds** — stronger results that improve competitiveness but should never be presented as universal minimums.

IMPORTANT:
- MQA programme standards are minimum standards and individual universities may impose additional requirements.
- Requirements must ultimately be stored at programme/institution/qualification-route level for production use.
- Do not hard-code one universal rule such as "Medicine always requires B in Biology, Chemistry and Physics" without recording the exact qualification route and source.
- Requirements change. Store `effective_from`, `effective_to` where available, `source_url`, `source_type`, and `last_verified_at`.

MQA states that programme standards establish minimum acceptable requirements for programmes and are compulsory for the respective programmes, while institutions may have their own admission requirements.

---

# 2. Core graph principle

The pathway graph should reason backwards from the destination.

Example:

Career: Doctor
→ Degree: Medicine
→ Pre-U entry requirements
→ School-level prerequisite
→ Student's current academic profile

The graph should not merely ask whether the student has a qualification. It must inspect:

- qualification type
- qualification route
- overall result, where applicable
- subjects taken
- subject level, where applicable
- individual subject result
- missing prerequisite subjects
- professional requirements
- institution-specific requirements

The graph must be able to return:

- `ELIGIBLE`
- `LIKELY_ELIGIBLE`
- `CONDITIONALLY_ELIGIBLE`
- `NOT_ELIGIBLE`
- `INSUFFICIENT_DATA`
- `READINESS_ONLY` (for qualifications such as IB MYP that are not normally direct university-entry qualifications)

---

# 3. Qualification layers

## School-level qualifications

- SPM
- IGCSE
- IB MYP

## Pre-university qualifications

- A-Level
- STPM
- AUSMAT
- SACE
- CIMP
- MUFY
- IB Diploma Programme (IBDP)
- UEC
- Foundation
- Matrikulasi Malaysia

---

# 4. School-level prerequisite matrix

## 4.1 Important interpretation

For SPM and IGCSE, the graph can use actual subject prerequisites and grades.

For IB MYP, the graph should NOT treat MYP as a direct university-entry qualification. MYP is a middle-years programme designed for ages approximately 11–16 and prepares students for later study such as IB Diploma or other post-16 pathways.

Therefore, MYP rules in this document are **academic-readiness / future-pathway indicators**, not direct degree admission requirements.

MYP uses eight subject groups:

- Language and literature
- Language acquisition
- Individuals and societies
- Sciences
- Mathematics
- Arts
- Physical and health education
- Design

MYP course results are graded 1–7, with 7 highest. The MYP certificate has a maximum of 56 points and requires at least 28 points with at least grade 3 in each required eAssessment component.

---

## 4.2 Medicine

### SPM / IGCSE

Typical prerequisite profile:

- Biology
- Chemistry
- Physics
- Mathematics or Additional Mathematics

Typical minimum benchmark for many Malaysian medical routes:
- relevant science subjects generally at B level or equivalent

However, exact requirements depend on:
- medical school
- qualification route
- professional/regulatory requirements
- year of admission

### IB MYP

Not a direct admission requirement.

Recommended readiness profile for a future Medicine pathway:

- Sciences: preferably 5–6+
- Mathematics: preferably 5–6+
- Strong Language and Literature / English performance

MYP should trigger a future subject-selection recommendation such as:

MYP → IBDP/A-Level/Science Foundation → Biology + Chemistry + Physics/Maths → Medicine

Do NOT label "MYP Science 5" as "Medicine eligible".

---

## 4.3 Dentistry

### SPM / IGCSE

Typical prerequisite profile:

- Biology
- Chemistry
- Physics
- Mathematics / Additional Mathematics

Typical benchmark:
- relevant science/mathematics subjects commonly around B level or equivalent, depending on institution.

### IB MYP

Readiness profile:

- Sciences: 5–6+
- Mathematics: 5+
- Strong language performance

Future recommended subjects:
- Biology
- Chemistry
- Physics and/or Mathematics

---

## 4.4 Pharmacy

### SPM / IGCSE

Typical prerequisite profile:

- Chemistry
- Biology
- Physics and/or Mathematics

Chemistry is especially important.

Typical benchmark:
- relevant science subjects commonly around B level or equivalent.

### IB MYP

Readiness profile:
- Sciences: 5–6+
- Mathematics: 5+
- Strong performance in science, particularly chemistry-oriented learning where available.

---

## 4.5 Veterinary Medicine

### SPM / IGCSE

Typical prerequisite profile:

- Biology
- Chemistry
- Mathematics
- Physics/science may be required depending on route

Strong science results are expected.

### IB MYP

Readiness profile:
- Sciences: 5–6+
- Mathematics: 5+
- Strong academic performance overall

Future recommended subjects:
- Biology
- Chemistry
- Physics/Mathematics

---

## 4.6 Biomedical Science

### SPM / IGCSE

Typical prerequisite:
- Biology
- Chemistry
- Physics and/or Mathematics

Typical benchmark:
- relevant science subjects around B/Credit or above depending programme.

### IB MYP

Readiness:
- Sciences: 5+
- Mathematics: 5+

---

## 4.7 Biotechnology

### SPM / IGCSE

Typical prerequisite:
- Biology
- Chemistry
- Mathematics/Science

### IB MYP

Readiness:
- Sciences: 5+
- Mathematics: 5+

---

## 4.8 Medical Laboratory Science

### SPM / IGCSE

Typical prerequisite:
- Biology
- Chemistry
- Mathematics/Physics/Science

### IB MYP

Readiness:
- Sciences: 5+
- Mathematics: 5+

---

## 4.9 Physiotherapy

### SPM / IGCSE

Typical prerequisite:
- Biology/Science
- Mathematics

Physics may be relevant for certain programmes.

### IB MYP

Readiness:
- Sciences: 5+
- Mathematics: 5+

---

## 4.10 Occupational Therapy

### SPM / IGCSE

Typical prerequisite:
- Biology/Science
- Mathematics

### IB MYP

Readiness:
- Sciences: 5+
- Mathematics: 5+

---

## 4.11 Nursing

### SPM / IGCSE

Typical prerequisite:
- Science
- Mathematics
- Biology/Chemistry/Physics or equivalent depending programme

### IB MYP

Readiness:
- Sciences: 4–5+
- Mathematics: 4–5+

---

## 4.12 Radiography / Medical Imaging

### SPM / IGCSE

Typical prerequisite:
- Physics
- Mathematics
- Science

### IB MYP

Readiness:
- Sciences: 5+
- Mathematics: 5+

Physics should become an explicit future subject recommendation.

---

## 4.13 Engineering

### SPM / IGCSE

Typical prerequisite:
- Mathematics
- Additional Mathematics preferred/required by some routes
- Physics/Science

Discipline-specific additions:

Mechanical:
- Mathematics
- Physics

Electrical/Electronic:
- Mathematics
- Physics

Civil:
- Mathematics
- Physics/Science

Chemical:
- Mathematics
- Chemistry
- Physics

Mechatronics:
- Mathematics
- Physics

Computer Engineering:
- Mathematics
- Physics/Computing depending programme

### IB MYP

Readiness:
- Mathematics: 5–6+
- Sciences: 5+

For future Engineering:
- Mathematics
- Physics
- Chemistry where relevant

---

## 4.14 Computer Science

### SPM / IGCSE

Typical prerequisite:
- Mathematics

Additional Mathematics may be required/preferred for some programmes.

### IB MYP

Readiness:
- Mathematics: 5+
- Design/Computing exposure is beneficial but should not be treated as universally mandatory.

---

## 4.15 Data Science / Statistics

### SPM / IGCSE

Typical prerequisite:
- Mathematics
- Additional Mathematics preferred/required for some programmes

### IB MYP

Readiness:
- Mathematics: 6+ preferred

---

## 4.16 Actuarial Science

### SPM / IGCSE

Typical prerequisite:
- Mathematics
- Additional Mathematics strongly preferred

### IB MYP

Readiness:
- Mathematics: 6–7 preferred

This is a particularly math-intensive pathway.

---

## 4.17 Architecture

### SPM / IGCSE

Typical:
- Mathematics
- Science/technical/design subjects may be useful
- portfolio/interview may apply

### IB MYP

Readiness:
- Mathematics: 5+
- Design and/or Arts performance is useful
- portfolio/creative ability may become relevant later

---

## 4.18 Quantity Surveying

### SPM / IGCSE

Typical:
- Mathematics
- Science/technical subjects useful

### IB MYP

Readiness:
- Mathematics: 5+

---

## 4.19 Building Surveying

### SPM / IGCSE

Typical:
- Mathematics
- Science/technical subject

### IB MYP

Readiness:
- Mathematics: 5+
- Sciences: 4–5+

---

## 4.20 Geomatics / Land Surveying

### SPM / IGCSE

Typical:
- Mathematics
- Physics/Science

### IB MYP

Readiness:
- Mathematics: 5+
- Sciences: 5+

---

## 4.21 Accounting

### SPM / IGCSE

Typical:
- Mathematics
- Accounting useful but not universally mandatory

### IB MYP

Readiness:
- Mathematics: 4–5+
- Individuals & Societies useful

---

## 4.22 Economics

### SPM / IGCSE

Typical:
- Mathematics recommended
- Economics useful but not universally mandatory

### IB MYP

Readiness:
- Mathematics: 5+
- Individuals & Societies useful

---

## 4.23 Law

### SPM / IGCSE

Typical:
- Strong English
- Bahasa Melayu may be relevant depending route/institution
- No universal science prerequisite

### IB MYP

Readiness:
- Language and Literature: 5–6+
- Individuals & Societies useful
- Strong communication skills

MYP should not be represented as direct LLB eligibility.

---

## 4.24 Psychology

### SPM / IGCSE

Typical:
- No universal science prerequisite
- Science may be useful/preferred for certain psychology programmes

### IB MYP

Readiness:
- Sciences: 5+
- Language and Literature: 5+

---

## 4.25 Education — Mathematics

### SPM / IGCSE

- Mathematics
- Additional Mathematics may be required for certain programmes

### IB MYP

- Mathematics: 5–6+

---

## 4.26 Education — Science

### SPM / IGCSE

- Relevant science subject(s)

### IB MYP

- Sciences: 5+

---

# 5. School-level rule categories

The graph should not use a single "required subject" field.

Use:

```text
required_subject
preferred_subject
alternative_subject
minimum_grade
recommended_grade
subject_group
hard_gate
```

Example:

```yaml
destination: medicine
qualification: SPM
requirements:
  - subject: Biology
    minimum_grade: B
    hard_gate: true
  - subject: Chemistry
    minimum_grade: B
    hard_gate: true
  - subject: Physics
    minimum_grade: B
    hard_gate: true
  - any_of:
      - Mathematics
      - Additional Mathematics
    minimum_grade: B
    hard_gate: true
```

For MYP:

```yaml
destination: medicine
qualification: IB_MYP
status: readiness_only
requirements:
  - subject_group: Sciences
    recommended_minimum: 5
  - subject_group: Mathematics
    recommended_minimum: 5
```

---

# 6. Pre-university prerequisite matrix

The following is a planning-level matrix. It is NOT a universal admission table.

For production, each university/programme should have its own rule record.

---

## 6.1 Medicine

### A-Level
Typical:
- Biology
- Chemistry
- Physics OR Mathematics

Common Malaysian minimum patterns:
- BBB / ABC / AAC or equivalent under applicable medical-entry rules

### STPM
Typical:
- Biology
- Chemistry
- Physics OR Mathematics

Common medical-entry benchmark:
- BBB / ABC / AAC or CGPA 3.0 route, subject to current MMC rules

### AUSMAT / SACE
Typical:
- Biology
- Chemistry
- Physics OR Mathematics
- ATAR commonly around 80 for examples of Malaysian medical programmes

### CIMP
Typical:
- Biology
- Chemistry
- Physics OR Mathematics
- programme-specific overall percentage requirement

### MUFY
Typical:
- Biology
- Chemistry
- Physics OR Mathematics
- programme/provider-specific overall requirement

### IB Diploma
Typical:
- Biology
- Chemistry
- Physics OR Mathematics
- overall score commonly around 30 for some Malaysian medical programmes
- HL/SL requirements are programme-specific

### UEC
For some Malaysian medical-entry routes:
- Biology
- Chemistry
- Physics
- Mathematics
- Additional Mathematics
- often B4-level results in the specified subjects

### Foundation
Typical:
- Foundation in Science / equivalent
- Biology
- Chemistry
- Physics/Mathematics
- CGPA often around 3.0 or higher depending programme

### Matrikulasi
Typical:
- Science stream
- Biology
- Chemistry
- Physics/Mathematics
- competitive CGPA may be substantially higher than minimum

Professional-body rules must be checked against the current Malaysian Medical Council requirements.

---

## 6.2 Dentistry

Typical pre-U profile:

- Biology
- Chemistry
- Physics and/or Mathematics

Common benchmark:
- approximately BBB/equivalent for relevant subjects, depending institution

Routes:
- A-Level
- STPM
- AUSMAT/SACE
- CIMP
- MUFY
- IBDP
- UEC
- Foundation
- Matrikulasi where accepted

Dentistry must be checked against programme-specific and professional requirements.

---

## 6.3 Pharmacy

Typical:

- Chemistry
- Biology
- Physics/Mathematics

Chemistry is a particularly important hard gate.

Typical planning benchmark:
- relevant science subjects around B level
- overall result around 3.0/BBB/30 IB points or equivalent depending route and programme

Pharmacy requirements should be checked against the Pharmacy Board/MOH framework and university-specific requirements.

---

## 6.4 Veterinary Medicine

Typical:

- Biology
- Chemistry
- Mathematics/Physics

For competitive Malaysian public-university examples, requirements can be significantly higher than generic science-degree requirements.

Example planning rule:
- CGPA 3.5+ for competitive routes
- Biology and Chemistry strong grades

Do not make 3.5 a universal national rule.

---

## 6.5 Engineering

### A-Level
- Mathematics
- Physics
- Chemistry for Chemical Engineering
- typical minimum around C in relevant subjects, with B/B+ competitive

### STPM
- Mathematics
- Physics/Chemistry
- CGPA often around 2.5–3.0+ depending programme

### AUSMAT/SACE
- Mathematics
- Physics
- Chemistry for Chemical Engineering
- ATAR/programme-specific result

### CIMP
- Mathematics
- Physics/Chemistry as relevant
- percentage requirement

### MUFY
- Mathematics
- Physics/Chemistry as relevant
- programme-specific result

### IB
- Mathematics
- Physics
- Chemistry for Chemical Engineering
- typically 24–30+ depending programme

### UEC
- Mathematics / Additional Mathematics
- Physics/Chemistry as relevant
- programme-specific grade requirements

### Foundation
- Engineering/Science Foundation
- Mathematics
- Physics
- CGPA typically 2.5–3.0+ depending programme

### Matrikulasi
- Engineering/Science stream
- Mathematics
- Physics
- Chemistry as relevant
- CGPA typically 2.5–3.0+ minimum depending programme

---

## 6.6 Architecture

Typical:
- Mathematics
- relevant design/science subject
- portfolio/interview may apply

Pre-U:
- A-Level: relevant subjects, commonly Mathematics useful
- STPM: relevant subjects
- AUSMAT/SACE/CIMP/MUFY: relevant academic profile
- IB: Mathematics useful
- UEC: Mathematics useful
- Foundation: Architecture/Arts/Foundation in relevant discipline
- Matrikulasi: not normally the primary route

Academic requirements are highly university-specific.

---

## 6.7 Quantity Surveying / Building Surveying / Construction

Typical:
- Mathematics
- relevant science/technical subjects

Pre-U:
- Mathematics generally useful/required
- Foundation in Built Environment/Science/Engineering may be accepted
- STPM/A-Level/IB/UEC etc. subject requirements vary by programme

---

## 6.8 Allied Health

Includes:
- Nursing
- Physiotherapy
- Occupational Therapy
- Medical Imaging/Radiography
- Medical Laboratory Science
- Optometry
- Biomedical Science

Common science profile:
- Biology and/or General Science
- Chemistry and/or Physics
- Mathematics

Specific combinations differ substantially by profession and university.

---

## 6.9 Biomedical Science / Biotechnology / Food Science

Typical:
- Biology
- Chemistry
- Mathematics and/or Physics

Typical planning benchmark:
- A-Level/STPM: around B/C to B-level depending programme
- IB: around 24–30+ depending programme
- Foundation/Matrikulasi: science stream with CGPA commonly around 2.5–3.0+
- UEC: relevant science subjects with institution-specific grades

---

## 6.10 Computer Science

Typical:
- Mathematics

Some programmes:
- Additional Mathematics preferred/required
- Computing/Physics useful

Pre-U:
- A-Level: Mathematics
- STPM: Mathematics
- IB: Mathematics, with AA often preferred for quantitative programmes
- Foundation: Computing/Science/Mathematics
- Matrikulasi: Mathematics/Science/Accounting depending university
- UEC: Mathematics/Add Maths depending programme

---

## 6.11 Data Science / Statistics / Actuarial Science

Mathematics is the primary gate.

### Data Science
- Mathematics
- Additional Mathematics preferred
- IB Mathematics preferred at appropriate level

### Statistics
- Mathematics

### Actuarial Science
- Mathematics strongly required
- Additional Mathematics strongly preferred at school level
- stronger grades expected

Planning benchmark:
- A-Level/STPM: B or better in Mathematics for competitive routes
- IB: Mathematics AA, preferably HL for highly quantitative programmes
- Foundation/Matrikulasi: strong Mathematics and CGPA

Do not encode these as universal national minimums.

---

## 6.12 Accounting

Typical:
- Mathematics
- Accounting useful
- Economics useful

Pre-U routes:
- A-Level
- STPM
- UEC
- CIMP
- MUFY
- IB
- Foundation
- Matrikulasi Accounting/Business routes where accepted

Requirements vary widely.

---

## 6.13 Economics

Typical:
- Mathematics recommended
- Economics useful

Quantitative Economics programmes may require stronger Mathematics.

IB:
- Mathematics may be required depending university/programme.

---

## 6.14 Law

Typical pre-U requirements are less subject-specific.

Common:
- English/language proficiency
- overall pre-U qualification
- university-specific minimum

IB:
- no universal "Law subject"
- English/language performance important

UEC:
- English performance important

Foundation:
- Foundation in Law/Arts/Business may be accepted depending university.

IMPORTANT:
An LLB is not automatically equivalent to professional qualification to practise law in Malaysia. The graph must distinguish:
- academic law degree
- professional qualification
- admission to legal practice

---

# 7. Academic qualification scoring systems

This section defines the native result system that the student profile engine must support.

---

## 7.1 SPM

### Native subject grades

```text
A+
A
A-
B+
B
C+
C
D
E
G
```

### Overall

No universal CGPA.

Store individual subject grades.

### Required data

```yaml
qualification: SPM
overall:
  type: none
subjects:
  - subject
  - grade
```

---

## 7.2 IGCSE

### Native grading

Cambridge IGCSE commonly uses:

```text
A*
A
B
C
D
E
F
G
U
```

Some IGCSE syllabuses use the 9–1 scale:

```text
9
8
7
6
5
4
3
2
1
U
```

### Overall

No universal aggregate.

### Required data

Also store:
- exam board
- syllabus
- subject
- grade scale

---

## 7.3 IB MYP

### Subject grade

```text
1–7
```

7 = highest.

### MYP Certificate

Maximum:
- 56 points

Certificate threshold:
- at least 28 points
- at least grade 3 in each required eAssessment component

### Important

MYP is not a direct university-entry qualification.

Store:

```yaml
qualification: IB_MYP
result_type: readiness
subject_scale: 1-7
certificate_total: 0-56
```

---

## 7.4 A-Level

### Subject grade

```text
A*
A
B
C
D
E
U
```

### Overall

No universal official aggregate score.

Universities generally assess:
- number of subjects
- individual grades
- required subjects

Do not create a fake A-Level CGPA.

---

## 7.5 STPM

### Overall

CGPA.

Store numeric value:
```text
0.00–4.00
```

### Subject grades

Support:
```text
A
A-
B+
B
B-
C+
C
C-
D+
D
F
```

Also store:
- subject name
- subject code
- grade
- if available, numerical mark

MUET should be stored separately as an English-language proficiency result.

---

## 7.6 AUSMAT

Store:
- ATAR
- subject results
- subject names
- relevant school/provider details

### ATAR

Numeric ranking:
```text
0.00–99.95
```

Do not treat ATAR as a percentage.

Subject results should preserve their native result format where available.

---

## 7.7 SACE

Store:
- ATAR
- Stage 1 / Stage 2
- subject results
- credits where relevant

Stage 2 grade scale includes:
```text
A+
A
A-
B+
B
B-
C+
C
C-
D+
D
D-
E+
E
E-
```

Stage 1:
```text
A
B
C
D
E
```

---

## 7.8 CIMP / Ontario OSSD pathway

Store:
- overall average percentage where available
- individual course percentage
- course code
- course level

Example:
```text
Calculus: 91%
Chemistry: 88%
Physics: 85%
```

Do not convert raw percentage into A/B/C permanently.

---

## 7.9 MUFY

Because MUFY is provider-specific, store:
- provider
- MUFY version/intake
- overall result in native form
- subject results
- numerical result if provided
- grade if provided

Possible result fields:
```text
CGPA
percentage
grade
```

Do not assume one universal MUFY scoring scale without provider/version verification.

---

## 7.10 IB Diploma Programme

### Individual subjects

```text
1
2
3
4
5
6
7
```

7 = highest.

### Overall

```text
0–45
```

Six subjects contribute up to:
```text
6 × 7 = 42
```

Core:
```text
TOK + EE = up to 3 points
CAS = completion requirement, no points
```

### Diploma minimum

At least:
```text
24/45
```

subject to the IB's additional diploma conditions.

### Required data

```yaml
qualification: IBDP
overall_points: 38
subjects:
  - name: Mathematics AA
    level: HL
    grade: 6
  - name: Chemistry
    level: HL
    grade: 5
core:
  tok_grade: B
  ee_grade: C
  core_points: 2
  cas_completed: true
```

HL/SL must be stored separately.

---

## 7.11 UEC

Store native UEC grades exactly as reported.

Typical senior-middle result labels:

```text
1A
2A
3B
4B
5C
6C
7D
8D
9F
```

Do not automatically map these to SPM or A-Level grades.

Store:
- subject
- grade
- subject code if available

---

## 7.12 Foundation

Foundation is NOT one universal qualification.

Store:

```yaml
qualification: Foundation
provider: required
foundation_type: required
programme_name: required
overall:
  type: CGPA | percentage | grade | other
subjects:
  - name
  - result
```

Examples:
- Foundation in Science
- Foundation in Engineering
- Foundation in Arts
- Foundation in Business
- Foundation in Computing
- Foundation in Law
- Foundation in Health Sciences

A foundation should only be considered a valid route into a target degree if that target institution/programme accepts that specific foundation.

---

## 7.13 Matrikulasi Malaysia

Store:

- programme/stream
- CGPA
- subjects
- individual results

Possible streams include:
- Science
- Engineering
- Accounting
- other current programmes as applicable

Do not treat "Matrikulasi" as one homogeneous subject profile.

Example:

```yaml
qualification: Matrikulasi
stream: Science
cgpa: 3.83
subjects:
  Mathematics: A
  Chemistry: A
  Physics: A-
  Biology: A
```

For public-university programmes, distinguish:
- published minimum eligibility
- competitive selection reality

A minimum CGPA is not the same as a realistic admission probability.

---

# 8. Normalisation layer

NEVER destroy the student's native result.

Store both:

1. Native result
2. Optional normalized academic indicator

Example:

```yaml
native:
  qualification: IGCSE
  subject: Chemistry
  result: A*

normalized:
  academic_band: very_high
```

Another:

```yaml
native:
  qualification: IBDP
  subject: Chemistry
  level: HL
  result: 5

normalized:
  academic_band: strong
```

The normalized layer should be used for broad pathway recommendations, NOT for making formal admissions decisions where the institution requires a specific native result.

---

# 9. Rule engine structure

Every destination programme should have rules like:

```yaml
destination:
  country: Malaysia
  institution: University X
  programme: Bachelor of Medicine

entry_route:
  qualification: A_Level

requirements:
  all:
    - subject: Biology
      minimum: B

    - subject: Chemistry
      minimum: B

    - any:
        - subject: Physics
          minimum: B
        - subject: Mathematics
          minimum: B

  overall:
    type: grade_pattern
    minimum: BBB

  additional:
    - English requirement
    - interview
```

The graph should support:

### AND

```text
Biology AND Chemistry AND Physics
```

### OR

```text
Physics OR Mathematics
```

### ANY-N-OF

```text
Any 3 of:
Physics
Chemistry
Biology
Mathematics
```

### MINIMUM SUBJECT COUNT

```text
At least 3 A-Level subjects
```

### OVERALL + SUBJECT

```text
CGPA >= 3.00
AND Chemistry >= B
AND Biology >= B
```

### QUALIFICATION-SPECIFIC

```text
IF qualification = IBDP
THEN use IB 1–7 scale
```

---

# 10. Status calculation

The engine should calculate:

## Eligible

All hard gates satisfied.

## Not eligible

At least one hard gate definitely fails.

Example:

```text
Medicine
Chemistry required >= B
Student Chemistry = C

STATUS = NOT_ELIGIBLE
```

## Conditionally eligible

A requirement depends on:
- university
- interview
- portfolio
- English result
- professional assessment
- pending result

## Insufficient data

Example:

```text
Student:
A-Level
Biology A
Chemistry A
Physics A

But no information about university/programme-specific English requirement.

STATUS = INSUFFICIENT_DATA
```

## Readiness only

For MYP:

```text
MYP Science = 6
MYP Maths = 6

STATUS = READINESS_ONLY

Next recommended qualification:
IBDP / A-Level / Science Foundation / etc.
```

---

# 11. Pathway recovery logic

The graph should not stop at a failed prerequisite.

Example:

Student:
- SPM Biology A
- Chemistry A
- Mathematics A
- Physics not taken

Career:
Medicine

Graph:

```text
MEDICINE
   ↓
SPM prerequisite gate
   ↓
Physics missing
   ↓
PATHWAY BLOCKED
```

Then search for recovery:

```text
Possible recovery:
1. Take/retake Physics through an accepted route
2. Select a different pre-U route if it restores eligibility
3. Identify institutions with an alternative accepted combination
4. Explore adjacent healthcare careers
```

The AI must clearly distinguish:
- "not eligible now"
- "not eligible through this route"
- "not eligible for this institution"
- "career still potentially reachable through another route"

---

# 12. Career-led graph behaviour

The graph should support both directions.

## Student-led

```text
Current qualification
→ Subjects
→ Results
→ Available next qualifications
→ Degree choices
→ Careers
```

## Career-led

```text
Career
→ Required degree
→ Required pre-U profile
→ Required school profile
→ Student's current profile
→ Gap analysis
→ Recovery pathways
```

The second mode is critical to the product.

Example:

```text
"I want to become a doctor."

            ↓

        MEDICINE

            ↓

   Pre-U requirements

            ↓

   Biology + Chemistry
   + Physics/Maths

            ↓

   Student profile check

            ↓

   ✓ Biology
   ✓ Chemistry
   ✗ Physics

            ↓

       GAP DETECTED

            ↓

  "Here are the pathways
   that can still get you there."
```

---

# 13. Do not hard-code "field of study" as one destination

Use a hierarchy:

```text
Career
  ↓
Career family
  ↓
Degree family
  ↓
Specific degree
  ↓
Institution
  ↓
Programme
  ↓
Entry qualification route
  ↓
Prerequisite rules
```

Example:

```text
Doctor
→ Healthcare
→ Medicine
→ MBBS
→ University X
→ A-Level
→ Biology + Chemistry + Physics/Maths
→ BBB
```

This allows the same career to have multiple degree and institution routes.

---

# 14. Minimum vs competitive

Every rule should have separate fields:

```yaml
minimum:
  subject: B

competitive:
  subject: A

status:
  minimum_satisfied: true
  competitive_satisfied: false
```

The AI should say:

> "You meet the published minimum."

not:

> "You are guaranteed admission."

And if a student exceeds the minimum:

> "You meet the academic minimum, but admission is competitive."

---

# 15. Sources and verification

For production data, prioritize:

1. Malaysian professional/regulatory bodies
2. MQA
3. Malaysian Ministry of Higher Education / UPU where applicable
4. University official admissions pages
5. Qualification awarding bodies
6. Other reputable sources only as secondary verification

Examples:

- MQA programme standards
- Malaysian Medical Council medical-entry requirements
- Pharmacy Board/MOH
- Engineering Accreditation Council / BEM where relevant
- Legal/professional regulatory sources
- IB official documentation
- Cambridge official documentation
- SACE official documentation
- relevant Australian qualification bodies

Never treat an aggregator as authoritative when the university or professional body publishes a current requirement.

---

# 16. Recommended database entities

Claude Code should implement at least these conceptual entities:

```text
Qualification
QualificationVariant
QualificationSubject
SubjectResultScale
StudentQualification
StudentSubject
Programme
DegreeFamily
Career
Institution
EntryRoute
RequirementRule
RequirementCondition
ProfessionalRequirement
Source
```

Relationships:

```text
Student
  ↓
StudentQualification
  ↓
StudentSubject
  ↓
RequirementEngine
  ↓
EntryRoute
  ↓
Programme
  ↓
DegreeFamily
  ↓
Career
```

---

# 17. Minimum data schema

```typescript
type StudentQualification = {
  qualificationType: QualificationType;
  qualificationVariant?: string;
  provider?: string;
  status: "studying" | "completed" | "awaiting_results";

  overall?: {
    type:
      | "none"
      | "cgpa"
      | "percentage"
      | "atar"
      | "ib_points"
      | "total_points"
      | "average"
      | "other";
    value?: number;
    max?: number;
  };

  subjects: StudentSubject[];
};

type StudentSubject = {
  subjectId: string;
  subjectName: string;

  level?: "HL" | "SL" | "A2" | "AS" | "Stage1" | "Stage2" | string;

  result: {
    rawValue: string;
    numericValue?: number;
    scale?: number;
    resultType:
      | "letter"
      | "numeric"
      | "percentage"
      | "grade"
      | "uec_grade"
      | "other";
  };
};
```

---

# 18. Critical implementation rule

Do not create a single global grade-conversion table such as:

```text
A = 4.0
B = 3.0
C = 2.0
```

and then use that to decide eligibility.

This would produce incorrect admissions logic.

Instead:

```text
Native qualification result
        ↓
Qualification-specific interpretation
        ↓
Programme-specific requirement rule
        ↓
Eligibility
```

Normalization can be used for recommendations, but native results must remain authoritative.

---

# 19. Phase 1 implementation priority

For the first prototype, prioritize these fields:

### Highest priority

1. SPM
2. IGCSE
3. A-Level
4. STPM
5. IB Diploma
6. UEC
7. Foundation
8. Matrikulasi

### Second priority

9. AUSMAT
10. SACE
11. CIMP
12. MUFY
13. IB MYP

However, IB MYP should be implemented early if the target audience includes international-school students because it affects the student's future subject choices and pre-university pathway.

---

# 20. Initial destination families for Phase 1

Build rules first for:

### Professional / regulated
- Medicine
- Dentistry
- Pharmacy
- Veterinary Medicine
- Nursing
- Optometry
- Physiotherapy
- Occupational Therapy
- Medical Imaging
- Medical Laboratory Science
- Engineering
- Architecture
- Quantity Surveying
- Law

### Science / technology
- Biomedical Science
- Biotechnology
- Food Science
- Biological Sciences
- Chemistry
- Physics
- Environmental Science
- Computer Science
- Data Science
- Statistics
- Actuarial Science

### Business / social science
- Accounting
- Finance
- Economics
- Business
- Psychology
- Education
- Communications

The system can expand from degree families to individual programmes later.

---

# 21. Important distinction for Claude Code

The developer should NOT interpret this document as saying:

> "These are the exact admission requirements for every Malaysian university."

Instead, interpret it as:

> "These are the prerequisite concepts, qualification structures and initial rule families that the pathway engine must be capable of representing."

The production database must then populate exact requirements at:

```text
Institution
+
Programme
+
Entry qualification
+
Academic year
```

level.

---

# 22. Source references

Official references used for the structure and qualification logic:

- MQA — Programme Standards:
  https://www2.mqa.gov.my/qad/v2/types3new.cfm

- Malaysian Medical Council — Medical Education & Recognition:
  https://mmc.gov.my/medical-education-recognition-2/

- IB MYP curriculum:
  https://ibo.org/programmes/middle-years-programme/curriculum/

- IB MYP grading and awards:
  https://ibo.org/programmes/middle-years-programme/assessment-and-exams/grading-and-awards/

- IB Diploma assessment:
  https://ibo.org/programmes/diploma-programme/assessment-and-exams/understanding-ib-assessment/

- IB Diploma passing criteria:
  https://ibo.org/about-the-ib/what-it-means-to-be-an-ib-student/recognizing-student-achievement/about-assessment/dp-passing-criteria/

---

# 23. Final product principle

The pathway graph should ultimately answer:

> **"Given exactly what I have studied and exactly how I performed, what can I do next — and if I cannot do what I want, what would I need to change?"**

It should NOT merely answer:

> "What courses match my grades?"

The graph should understand:

```text
CURRENT STATE
    ↓
Qualification
    ↓
Subjects
    ↓
Results
    ↓
Academic strengths / gaps
    ↓
Available next-level qualifications
    ↓
Degree eligibility
    ↓
Career options
    ↓
Alternative/recovery pathways
```

This is the core knowledge architecture for a career-led pathway graph.
