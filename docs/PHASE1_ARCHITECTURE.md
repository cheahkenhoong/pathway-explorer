# Entry Requirement Checker — Phase 1 Technical Architecture

**Status:** Proposal, awaiting approval. No application code to be written until approved.
**Data reviewed:** `docs/` (4 files), `data/` (19 datasets), `source/Entry_Requirement_Check_Tool_Data_v1.xlsx` (19 sheets).
**Export fidelity:** verified — all 19 sheets, row counts identical to the JSON exports. No hidden sheets, no dropped rows.

---

## Part 1 — What the data actually is

Before proposing anything, here is the model I read out of the workbook. The architecture follows from it.

### 1.1 The qualification model is a *level* model, not a qualification model

`Country_Qualifications` is the canonical vocabulary: **8 levels × 5 countries = 40 rows**, and the level set is closed:

```
Yr11 → Certificate → Yr12 → Foundation → Diploma → Degree → Masters → PhD
```

Qualifications are *members* of a level, not levels themselves. The clearest evidence is the Malaysia Yr12 row, whose qualification name is a single packed string:

> `STPM; UEC; Matrikulasi; Public University Asasi; A-Level; IB Diploma; other recognised Year-12 equivalents`

So A-Level, STPM, Matrikulasi, Asasi, IB are **siblings inside one node**, not separate nodes. This is the single most important structural fact in the dataset, and it drives the whole graph design.

`DATA_DICTIONARY.md` reinforces it: *"Qualification name does not by itself establish equivalency"* — which is also the note attached to every `Country_Qualifications` row.

### 1.2 The pathway graph is defined *twice*, at two different resolutions

| Sheet | Rows | Resolution | What it gives |
|---|---|---|---|
| `Pathway_Rules` | 96 | **Abstract level→level** | 8 transition types, the true edge set |
| `7Layer_Rules` | 1974 | Concrete qual × target × FOS cluster | The requirement payload grid |

`Pathway_Rules` has exactly 8 distinct `transition` values:

```
Yr11 → Yr12 / Pre-university      (15 rows — one per permutation)
Yr11 → Diploma                    (15)
Yr12 → Degree                     (15)
Diploma → Degree                  (15)
Degree → Masters                  (15)
Masters → PhD                     (15)
Certificate → Diploma             (5)
Certificate → Degree              (1)  ← NEGATIVE rule, see below
```

**This matters enormously.** If you build the graph from `7Layer_Rules` alone (the obvious move — it is the biggest sheet), the graph is *wrong*. Its `target_qualification_level` for SPM is only `{Certificate, Diploma, Foundation}`. There is **no `SPM → A-Level`, no `SPM → STPM`, no `SPM → Matrikulasi` edge anywhere in the 1974 rows.** A-Level, STPM, Matrikulasi and IB appear only as *sources* (`→ Degree`), never as targets. They would be unreachable.

The manual's flagship example — `SPM → Foundation / A-Level / STPM / Matrikulasi → Medicine` (§15, §18, §38) — is therefore **only** representable via `Pathway_Rules`' abstract `Yr11 → Yr12 / Pre-university` edge.

**Decision: the graph is built from `Pathway_Rules` transitions. `7Layer_Rules` is a requirement payload joined onto edges, never the edge source.**

`Malaysia_MQF_Pathways` (6 rows) supplies one further Malaysia-only edge, `Certificate (L3) → Diploma (L4)`, and confirms the MQF level numbering.

### 1.3 Edges can be explicitly negative

`Certificate → Degree` exists as a row, but its content is a **prohibition**:

> "Not normally a direct general entry route. Normally progress Certificate → Diploma → Degree…"
> *caveat:* "Do not present Certificate as a general direct degree-entry qualification."

`Tool_Logic` confirms it as engine behaviour: *"Certificate → Degree should be treated as non-standard unless a specific rule supports it."*

So edges are tri-state — `VALID` / `NON_STANDARD` / `ABSENT` — and `NON_STANDARD` is a *fact to display* (`NOT_A_STANDARD_PATHWAY`), not an edge to silently drop. Dropping it loses researched information and makes the tool feel like a dead end, which §28 forbids.

### 1.4 The benchmark layer is prose, provider-derived, and unevenly distributed

`Minimum_Result_Benchmarks` (284 rows) is the only numeric evidence in the package. Three properties define how it can be used:

**(a) It is mostly prose, not numbers.**

| Shape | Rows | Share |
|---|---|---|
| Number embedded in prose | 171 | 60.2% |
| Clean single number (`79%`, `9.7`) | 42 | 14.8% |
| CGPA prose | 26 | 9.2% |
| Range (`8.5–9.5/10`) | 24 | 8.5% |
| Pure prose, no number | 9 | 3.2% |
| Multi-tier (`60% / 70% / 75%`) | 7 | 2.5% |
| Grade prose (`BBB–AAA`) | 5 | 1.8% |

Representative values:

```
"9.7"
"Aggregate 10 UOW Group 2"
"4.2 (Monash UEC scale)"
"8.0 for Australian 65%; 8.5 for 70%; 9.0 for 75%; 9.5 for 80%"
"5 subjects at Grade B at Cardiff Metropolitan (excluding Malay and Chinese)"
"Typically CGPA ≥2.00 under MQA general degree framework; programme may set higher"
```

Only ~15% supports arithmetic comparison out of the box.

**(b) It is overwhelmingly provider-derived, so ranges are the normal case, not the exception.**

`rule_status` is 184× "Published provider benchmark", 32× "Provider benchmark", 11× "Published provider threshold" — versus only 4× "National minimum". And **72% of `(home, destination, level)` groups contain more than one benchmark**, several containing 20–41. Rule §46 ("Don't Hide Uncertainty") and `ELIGIBILITY_LOGIC.md` ("Range interpretation") are therefore the *default* code path.

**(c) Coverage is severely skewed.**

Benchmark counts by permutation:

|  | → Malaysia | → UK | → Australia |
|---|---:|---:|---:|
| **Malaysia** | 9 | 13 | 55 |
| **China** | **0** | 23 | 40 |
| **India** | **0** | 10 | 40 |
| **Indonesia** | **0** | 14 | 39 |
| **Vietnam** | **0** | 8 | 33 |

Four of the fifteen supported permutations have **zero** numeric benchmarks, and Malaysia→Malaysia has nine, all prose national minimums. `Data_Coverage` self-documents this honestly, and `Research_Notes` explains why: MQA deliberately does *not* publish foreign grade equivalency — it is institution-assessed by design. This is not a data bug; it is the subject matter. The architecture must make "no number exists, and that is the correct answer" a first-class, non-embarrassing outcome.

### 1.5 Subject prerequisites live at the Degree node — and only there

`Field_Requirements` is 114 rows = 38 fields × 3 destinations. **Every single row has `natural_entry_level = "Bachelor's Degree"`.** There are no SPM-level or Foundation-level subject rules in the sheet.

But the whole of Principle 4 (§9, §18, §38) is about telling a *Form 3 / SPM* student which subjects to take **now**. The data does not contain that statement. It has to be *derived* by projecting the degree requirement backwards — and that derivation must be visibly labelled, never dressed up as a published rule.

The good news: the prose collapses to **only 11 distinct strings** across all 114 rows (subject requirements are field-level and destination-invariant):

| # | Fields | Text |
|---|---|---|
| 1 | 8 (Computing) | "Usually Mathematics; some programmes may require/additionally prefer Additional Mathematics, Computing or Physics." |
| 2 | 8 (Business/Hospitality) | "Usually no fixed subject prerequisite at national level…" |
| 3 | 6 (Engineering) | "Mathematics required or strongly expected; Physics commonly required; Chemistry may be required for chemical/petroleum-related routes." |
| 4 | 6 (Med/Dent/Pharm/Nursing/Physio/Biomed) | "Usually Chemistry plus Biology and/or Physics; exact combination varies…" |
| 5 | 2 (Architecture, QS) | "Mathematics is commonly required/advantageous; portfolio may be required…" |
| 6 | 2 (Creative) | "Usually no fixed science prerequisite; creative/design subjects are advantageous." |
| 7 | 2 (Education) | "English/language competency is important…" |
| 8 | 1 (Accounting) | "Mathematics often required; Accounting may be advantageous but is not universally mandatory." |
| 9 | 1 (Actuarial) | "Strong Mathematics; often Mathematics/Additional Mathematics or equivalent." |
| 10 | 1 (Law) | "Usually no specific science subject; English/language proficiency is important." |
| 11 | 1 (Psychology) | "Usually no fixed science prerequisite, but Mathematics/Statistics can be advantageous." |

Eleven strings is small enough to **hand-map to structured objects once, by a human, checked into the repo, keyed by the exact source string**. No runtime parsing, no inference, full traceability. Any string that does not match a mapped key falls through to `INSUFFICIENT_DATA` rather than being guessed.

The hedge vocabulary is systematic and maps cleanly onto §20's importance ladder:

| Phrase | Occurrences | Importance |
|---|---:|---|
| `required` / `required or strongly expected` | 27 | 🔴 Must have |
| `Usually` / `commonly` | 78 / 24 | 🟠 Strongly recommended |
| `may` / `some programmes` | 75 / 24 | 🟡 Pathway dependent |
| `advantageous` / `preferred` | 18 | ⚪ Informational |

### 1.6 English can never be a numeric check in Phase 1

`English` is 7 rows and contains **no numeric threshold anywhere**. Every row is institution-deferred: *"Institution-specific,"* *"course/provider sets the academic threshold."* `Caveats` adds the university-vs-visa distinction.

So `ENGLISH_MISSING` is an informational state only. The engine must never gate a verdict on English, and must never imply a score.

### 1.7 Confidence is per-dimension, not scalar

The sheets do not carry a single confidence value. They carry compound strings:

```
"High for level framework; Medium for exact grades"
"High for level; Low for grade"
"High/Medium"
```

That is not sloppiness — it is the actual epistemics. Level equivalency is well published (MQA/MyRQ); grade equivalency is deliberately not. The model must therefore carry **at minimum two independent confidence axes: level confidence and result confidence** — a result can be `level: High, result: Low` and the UI must say so, because that is the single most common state in this dataset.

---

## Part 2 — Data-model gaps that affect implementation

These are the things that will break an implementation if not decided up front.

| # | Gap | Severity | Proposed handling |
|---|---|---|---|
| **G1** | **Vocabulary mismatch.** `Minimum_Result_Benchmarks` uses **74** distinct `source_qualification` strings; the graph vocabulary has **23**. Only **10 match exactly.** (`AISSCE`, `CBSE/CISCE Class XII`, `Gao San / Senior Middle 3`, `First-year Bachelor`, `Dazhuan / Junior College Diploma`…) | **Critical** | Hand-reviewed **alias table** in the repo mapping every raw string → canonical qualification ID. Without it, ~86% of researched benchmarks are orphaned and the app says "insufficient data" while sitting on 284 researched rows. Unmapped strings fail the build with a report — never fuzzy-matched at runtime. |
| **G2** | **No edges into Yr12.** `7Layer_Rules` has no `SPM → A-Level/STPM/Matrikulasi`. | **Critical** | Build the graph from `Pathway_Rules` transitions (§1.2). |
| **G3** | **Zero benchmarks for China/India/Indonesia/Vietnam → Malaysia** (4 of 15 permutations). | High | First-class `INSUFFICIENT_DATA` outcome with the qualification-level verdict still shown (level data *is* High confidence via MQA). The pathway is still drawn; only the number is absent. |
| **G4** | `Qualification_Mapping` (26 rows) has **no Malaysia→UK and no Malaysia→Australia rows.** | High | Fall back to `Pathway_Rules` + `7Layer_Rules` for those two permutations; flag in the coverage report. |
| **G5** | `Diploma_Field_Requirements` (16 rows) is **Malaysia-only**. | Medium | Diploma FOS overlay applies only to `→ Malaysia`. Other destinations use the generic cluster rule with lower confidence, per `Diploma_Engine_Logic`'s "indicative" instruction. |
| **G6** | **Benchmarks are prose** (§1.4a); only ~15% cleanly numeric. | **Critical** | Conservative build-time parser producing a *typed* `Benchmark` union: `Numeric`, `Range`, `MultiTier`, `GradeSpec`, `CreditCount`, `Unparsed`. `Unparsed` is displayed verbatim as evidence with **no comparison offered**. Parser coverage is asserted in tests; regressions fail the build. |
| **G7** | **Provider names leak into student-facing fields.** 63 benchmark rows (22%) contain a university name inside `minimum_result_benchmark`; 12 rows have one inside `fos_scope` (`UQ Commerce / Science`, `UQ Advanced Finance & Economics`). | **Critical** — violates §24/§25 | Compile-time extraction: provider name is lifted out into the `provenance` record and the student-facing string is rendered from *structured* fields only, never by echoing raw text. A lint test asserts no known provider name can reach a display string. |
| **G8** | `fos_scope` has **55 values**, including provider taxonomies (`Group 1 / 2 / 3` = UOW course groups, 11 rows). | High | FOS crosswalk table. The UOW group definitions are documented in `Research_Notes` ("Group 1 includes Computing/IT, Business, Engineering, Education, Medical/Health, Nursing, Psychology and Science; Group 2 Economics/Finance; Group 3 Law, Psychology Honours, Rehabilitation") — so this is a *documented* mapping, not an inferred one. |
| **G9** | `target_level` in benchmarks has 10 variants: `International Foundation`, `Foundation / pathway`, `Foundation / Year 0`, `University Pathways Fast Track`. | Medium | Level alias table, same mechanism as G1. |
| **G10** | **English has no numbers at all.** | Medium | English is informational-only; never gates a verdict (§1.6). |
| **G11** | **Form 3 / Form 4 has no data.** The manual lists them as selectable current qualifications (§8) and makes a Form 3 student the flagship persona (§9), but no sheet contains a pre-SPM node. | High | **Needs your decision.** Proposal: model `Form 3 / Form 4` as a pre-Yr11 node that emits *subject-guidance only* — no eligibility verdicts at all — routing straight into the "your subject choices now matter" surface. It cannot produce benchmark comparisons, and should not pretend to. |
| **G12** | **Confidence strings are compound** (§1.7). | High | Split into `levelConfidence` and `resultConfidence` at compile time via an explicit mapping table. |
| **G13** | **Certificate → Degree is a negative rule.** | Medium | Tri-state edge validity (§1.3). |
| **G14** | `Diploma_Field_Requirements` cluster names (16) differ from `7Layer_Rules` `fos_cluster` names (14): `Engineering & Engineering Technology` vs `Engineering`; `Health Sciences — Non-regulated / Allied Health` vs `Health Sciences / Allied Health`; Built Environment split from Architecture. | Medium | Single canonical cluster registry + per-sheet crosswalk. |

**On G1, G6, G7, G8, G9, G12** — the common answer is the same: a **compile step with hand-reviewed mapping tables**, not runtime string matching. Every mapping is a checked-in, diffable data file that a human researcher can review, and the build fails loudly on anything unmapped. This is what keeps non-negotiable rules 1, 11, 14 and 15 enforceable rather than aspirational.

---

## Part 3 — Proposed architecture

### 3.1 Shape

```
┌─────────────────────────────────────────────────────────────┐
│  BUILD TIME (node script, offline, deterministic)           │
│                                                             │
│   /data/*.json  +  /vocab/*.json (hand-reviewed maps)       │
│                        ↓                                    │
│                    COMPILER                                 │
│         normalize → validate → crosswalk → parse            │
│                        ↓                                    │
│   compiled/graph.json      compiled/requirements.json       │
│   compiled/benchmarks.json compiled/provenance.json         │
│   compiled/COVERAGE_REPORT.md   ← human-readable gap report │
└─────────────────────────────────────────────────────────────┘
                             ↓
┌─────────────────────────────────────────────────────────────┐
│  RUNTIME (pure, synchronous, no network, no LLM)            │
│                                                             │
│   StudentProfile ──→ PathwayEngine ──→ PathwayPlan          │
│                          │                                  │
│    graph traversal · evidence resolution · comparison       │
│    subject check · staging · verdict · confidence           │
└─────────────────────────────────────────────────────────────┘
                             ↓
┌─────────────────────────────────────────────────────────────┐
│  UI (React) — renders PathwayPlan. Contains zero rules.     │
└─────────────────────────────────────────────────────────────┘
```

The compile step is the load-bearing idea. It moves all messiness — 74 qualification aliases, 55 FOS scopes, prose benchmarks, provider-name stripping, compound confidence — into a reviewable offline artifact, and leaves the runtime engine small, pure and testable. It also directly satisfies the "do not hard-code hundreds of eligibility rules into UI components" instruction (§40).

**The `COVERAGE_REPORT.md` output is a deliverable in its own right.** It tells the research team exactly which of the 15 permutations, which levels and which FOS clusters have no evidence — turning §10's "missing data must be reported as missing" into an operational document rather than a runtime string.

### 3.2 The graph

```ts
type Level = 'YR11' | 'CERTIFICATE' | 'YR12' | 'FOUNDATION'
           | 'DIPLOMA' | 'DEGREE' | 'MASTERS' | 'PHD';

// A node is a level in a destination country.
type NodeId = `${DestinationCountry}:${Level}`;   // e.g. "MY:FOUNDATION"

interface Edge {
  from: NodeId;
  to: NodeId;
  sourceCountry: SourceCountry;         // edges are per-permutation
  validity: 'VALID' | 'NON_STANDARD';   // §1.3
  requirementRef: RequirementSetId;
  provenance: ProvenanceRef[];
}
```

Nodes are levels, not qualifications (§1.1). Qualifications attach to nodes as **members**, each carrying its own grading scale:

```ts
interface Qualification {
  id: 'SPM' | 'STPM' | 'A_LEVEL' | 'UEC' | 'MATRIKULASI' | 'ASASI' | 'IB'
    | 'GAOKAO' | 'CLASS_12_CBSE' | 'SMA' | 'THPT' | ...;
  country: SourceCountry;
  level: Level;
  gradingScale: GradingScale;   // never shared, never auto-converted
  aliases: string[];            // the G1 alias table
}
```

This is what lets the UI render "Foundation / A-Level / STPM / Matrikulasi" as four clickable branches under one Yr12 node while the engine reasons about a single edge — exactly the §16 diagram.

### 3.3 One engine, two modes

Both modes are the same call. The only difference is which arguments are bound.

```ts
function planPathways(profile: StudentProfile, goal?: FieldOfStudy): PathwayPlan;
```

Internally, three composable primitives:

```ts
// 1. Enumerate — multi-hop, breadth-first, cycle-free, depth-capped.
enumeratePaths(from: NodeId, to: NodeId | undefined, maxHops = 3): Path[];

// 2. Annotate — attach a RequirementSet to every hop of every path.
annotate(path: Path, profile: StudentProfile, goal?: FieldOfStudy): AnnotatedPath;

// 3. Stage — project NOW / NEXT / LATER relative to where the student stands.
stage(path: AnnotatedPath, currentIndex: number): StagedPath;
```

| | Mode A — "What can I study next?" | Mode B — "I know what I want" | Mode C — "I'm exploring" |
|---|---|---|---|
| **Call** | `enumeratePaths(current, undefined, 1)` | `enumeratePaths(current, goalNode, 3)` | `enumeratePaths(current, undefined, 3)` |
| **Direction** | Forward, depth 1 | **Backward** from goal, intersected with forward-reachable | Forward, depth 3 |
| **Goal bound?** | No | Yes | No |
| **Output** | Next-step cards (§10, §11) | Roadmap with NOW/NEXT/LATER (§16, §17) | Reachable-FOS fan-out (§12, §39) |

**The bridge between modes (§12) falls out for free.** "See what this can lead to →" on a Mode A Foundation card is just `enumeratePaths('MY:FOUNDATION', undefined, 2)` with the results grouped by reachable FOS. Same function, different start node. That is why one engine genuinely serves all three cards on the home screen rather than three engines sharing a data file.

### 3.4 Multi-hop and backward traversal

**Forward (§44)** is a bounded BFS from the student's node over `VALID` edges, `maxHops = 3`. Three hops is sufficient for every route the manual names (`SPM → Foundation → Degree`, `SPM → Diploma → Degree`, `Degree → Masters → PhD`) and keeps the result set small enough to render honestly.

**Backward (§43)** runs the same BFS over the *reverse* edge index from the goal node, then intersects with the forward-reachable set from the student. The intersection is what guarantees Principle 2: a Year-11 student asking for Medicine can never be shown a bare MBBS requirement, because `YR11 → DEGREE` is not an edge, so no 1-hop path exists and the engine is structurally incapable of producing one.

`NON_STANDARD` edges are excluded from traversal but retained for explanation — if the *only* path found uses one, the UI surfaces `NOT_A_STANDARD_PATHWAY` with the researched caveat text, satisfying §28's "never a dead end" without inventing a route.

### 3.5 NOW / NEXT / LATER is a projection, not a data field

This is the conceptual core of §17, and it is deliberately *not* stored in the data.

```
Path:      SPM ──────→ Foundation ──────→ Medicine (Degree)
hop index:  0             1                  2
Student at index 0  →  🟢 NOW      🟡 NEXT           🔵 LATER
Student at index 1  →     ─        🟢 NOW            🟡 NEXT
```

`stage()` computes the label from the student's position in the path. The same annotated path renders correctly for an SPM student and a Foundation student with no re-query, and Principle 3 ("a requirement that matters three years from now should not be presented as though the student needs to satisfy it today") is enforced by construction rather than by careful UI copy.

### 3.6 Subject prerequisites — the two-plane model

Two genuinely different things, kept in separate planes (§9, non-negotiable rule 6):

```ts
interface SubjectEvidence {
  taken: boolean;              // did the student take it — SEPARATE data point
  grade: Grade | null;         // how did they do — SEPARATE data point
}
```

Never infer `taken` from a strong overall result (§9, explicit).

Because all subject rules sit at the Degree node (§1.5), a **back-projection** step runs after `annotate()`:

```ts
interface ProjectedSubjectRequirement {
  subject: Subject;
  importance: 'MUST' | 'STRONGLY_RECOMMENDED' | 'PATHWAY_DEPENDENT' | 'INFORMATIONAL';
  declaredAt: NodeId;        // "MY:DEGREE" — where the source data actually states it
  projectedTo: NodeId;       // "MY:YR11"  — where the student must act
  derived: true;             // ALWAYS true for projections
  sourceText: string;        // verbatim from Field_Requirements
  provenance: ProvenanceRef;
}
```

Every projected requirement is rendered with a fixed, non-negotiable frame — *"Requirements vary by pathway"* (§18) — and never as a published SPM rule, because no such published rule exists in this dataset. `declaredAt` vs `projectedTo` makes the derivation auditable in the UI's "More details" drawer, so a reviewer can always see that the Chemistry advice for an SPM student originates from a Degree-level Medicine row.

Projection downgrades importance by one step when crossing a level boundary: a 🔴 MUST at Degree becomes 🟠 STRONGLY RECOMMENDED at SPM. Rationale: the source says Chemistry is needed *for the degree*, not that SPM Chemistry is mandatory — several routes (Foundation programmes with internal science modules) can repair a missing SPM subject. Asserting 🔴 at SPM would be exactly the fabrication §20 prohibits.

**"Keep My Options Open" (§19)** is then a pure set operation over projected requirements for 2–3 selected goals — a union with per-goal importance, which produces the comparison matrix directly. The "safest combination" sentence is emitted **only** when every cell in the union is backed by a mapped source string; otherwise it is suppressed, per §19's "only make this statement when supported by the underlying rules."

### 3.7 Evidence resolution and uncertainty

The 6-tier ladder from `PRODUCT_SPEC.md` §7 / `ELIGIBILITY_LOGIC.md`, implemented literally as an ordered resolver:

```
1. country + qualification + destination + target level + FOS
2. country + qualification + destination + target level
3. FOS-group benchmark
4. general qualification/destination benchmark
5. typical/approximate benchmark
6. no usable benchmark  →  INSUFFICIENT_DATA
```

The resolver returns the tier it matched, and the tier caps the confidence — tier 5 can never yield High.

**Critically, the resolver returns a `BenchmarkSet`, not a benchmark.** Given 72% of groups hold multiple provider benchmarks, collapsing to one value would be the exact failure §46 forbids:

```ts
interface BenchmarkSet {
  members: Benchmark[];
  aggregate:
    | { kind: 'SINGLE'; value: Benchmark }
    | { kind: 'RANGE'; low: number; high: number; scale: Scale; basis: Basis }
    | { kind: 'INCOMPARABLE'; reason: 'MIXED_SCALES' | 'MIXED_BASES' | 'UNPARSED' };
  providerCount: number;   // internal — drives confidence, never displayed as names
}
```

`RANGE` is produced **only** when every member shares an identical scale *and* basis. Mixed members yield `INCOMPARABLE`, which renders as the researched prose plus "published benchmarks vary" — never as a number. This is what makes "Never compare raw numbers from different scales" (non-negotiable rule 7) a type-level guarantee rather than a code-review habit.

### 3.8 Comparison is gated by scale and basis

```ts
type Comparison =
  | { kind: 'COMPARED'; verdict: 'ABOVE' | 'AT' | 'BELOW' | 'WITHIN_RANGE' }
  | { kind: 'NOT_COMPARABLE'; reason: 'SCALE_MISMATCH' | 'BASIS_MISMATCH'
                                     | 'NO_STUDENT_RESULT' | 'BENCHMARK_UNPARSED' };
```

`compare()` returns `NOT_COMPARABLE` unless scale *and* basis match exactly, or a **documented** conversion exists in the vocab tables. There are no implicit conversions. The raw student result is stored alongside the normalized value and never overwritten (`ELIGIBILITY_LOGIC.md`, "Result normalization").

`NOT_COMPARABLE` is a normal, well-presented outcome, not an error state — given §1.4c it will be the honest answer for four permutations entirely.

### 3.9 Verdict and confidence

Statuses are exactly `PRODUCT_SPEC.md` §6's set — `ELIGIBLE_BENCHMARK`, `LIKELY_ELIGIBLE`, `BORDERLINE`, `NOT_MEETING_BENCHMARK`, `SUBJECT_MISSING`, `ENGLISH_MISSING`, `SPECIAL_REQUIREMENT`, `INSUFFICIENT_DATA`, `NOT_A_STANDARD_PATHWAY` — mapped to §21's student-facing wording in the UI layer only.

Confidence is a record, never a scalar (§1.7):

```ts
interface Confidence {
  level:  'HIGH' | 'MEDIUM' | 'LOW';   // is this a real pathway?
  result: 'HIGH' | 'MEDIUM' | 'LOW';   // is this threshold trustworthy?
  basis: 'NATIONAL_MINIMUM' | 'PROVIDER_BENCHMARK'
       | 'PROVIDER_RANGE' | 'APPROXIMATE' | 'NONE';
}
```

`result: HIGH` requires `basis = NATIONAL_MINIMUM` **and** a parsed, comparable benchmark. A provider benchmark, however precisely published, caps at Medium — because §22 says *"Do not use 'High' confidence merely because a number exists,"* and because turning one university's number into a national rule is non-negotiable rule 2 and 15.

### 3.10 Provenance reaches the UI intact

Every fact carries a `ProvenanceRef` to its origin row:

```ts
interface ProvenanceRef {
  sheet: string;        // "Minimum_Result_Benchmarks"
  row: number;          // exact workbook row — round-trips to source/*.xlsx
  sourceUrl: string;
  provider: string | null;   // INTERNAL ONLY — never rendered in Phase 1
  ruleStatus: string;
  retrievedNote: string | null;
}
```

The UI renders provenance as **generic attribution** — *"Based on published international entry benchmarks"* (§24) — with the source URL available under "More details". `provider` is retained for verification and future expansion but is structurally unreachable from any display path; the G7 lint test enforces this.

### 3.11 Querying

All compiled artifacts load as static JSON at startup and are indexed once into plain in-memory maps:

```ts
edgesByFrom, edgesByTo, benchmarksByKey, subjectRulesByField, caveatsByScope
```

No database, no query language, no network, no LLM. The full dataset is ~3.2 MB uncompressed and reduces substantially once compiled (the 1974-row `7Layer_Rules` grid is highly repetitive — the same six requirement strings repeat across all 14 FOS clusters, so it deduplicates to a few hundred distinct `RequirementSet` records referenced by ID). Everything is synchronous and pure, which is what makes the whole engine straightforwardly unit-testable.

### 3.12 Testing

The §47 matrix as the acceptance suite — Malaysia (SPM→Foundation, SPM→Diploma, SPM→Medicine, SPM→Engineering, STPM→Degree, Diploma→Degree), China (Senior High→Foundation, Gaokao→Degree, Diploma→Degree), India, Indonesia, Vietnam, and both postgraduate hops — each asserted in **both** directions.

Plus §48's 16 edge cases, and these structural invariants:

- No path exists from any Yr11 node directly to a Degree node *(Principle 2, enforced structurally)*
- No provider name reaches any display string *(G7)*
- No `RANGE` aggregate mixes scales or bases *(rule 7)*
- Every compiled fact resolves to a live `ProvenanceRef` *(rule 11)*
- Every unmapped vocabulary string fails the build *(rules 1, 14)*
- No verdict is ever gated on English *(§1.6)*

---

## Part 4 — Explicitly out of scope

Per §3 and non-negotiable rules 9 and 10, Phase 1 contains **no** university search, university names in the UI, recommendations, applications, scholarship matching, chat assistant, CRM, WhatsApp, accounts, or any LLM in the eligibility path. Provider data is retained internally for provenance and future overlays only.

---

## Part 5 — One decision needed before I start

The working directory `/Users/kenhoong/ClaudeCode/Pathway Explorer` already contains a substantial React 19 + TypeScript + Vite application — **186 files, ~108,000 lines** — with a bidirectional graph traversal engine (`src/graph/traversal.ts`) that is architecturally very close to what is proposed above, including the same `VALID` / `FORBIDDEN` edge-validity idea.

However, that app also contains `scholarships`, `courses`, `institutionInfo`, `counsellorContact` and `specialScholarships` — all of which Phase 1 explicitly forbids.

I need your call on which of these to do:

**A. New, clean Phase 1 app** — a separate project built only from this package. Cleanest match to the Phase 1 constraints; the existing app is left untouched.

**B. Rework the existing app** — keep the traversal engine and UI shell, strip the out-of-scope modules, and repoint the data layer at this package. Reuses real work but carries a risk of forbidden concepts leaking back in.

**C. Extract the engine only** — start a new app but lift `traversal.ts` and the graph types from the existing codebase as a starting point.

I'd recommend **A or C** — the institution-neutrality requirement (§24) is much easier to guarantee structurally in a codebase that never had institutions in it.

---

## Appendix — Data verification performed

- All 19 workbook sheets enumerated from `xl/workbook.xml`; row counts compared against every JSON export. **All 19 match.**
- Graph edge set extracted per permutation from `7Layer_Rules` (1974 rows) and cross-checked against `Pathway_Rules` (96 rows) — mismatch documented as G2.
- Qualification vocabulary overlap measured: 23 graph strings vs 74 benchmark strings, 10 exact matches — G1.
- Benchmark prose shapes classified across all 284 rows — §1.4a.
- Provider-name leakage counted: 63 rows in `minimum_result_benchmark`, 12 in `fos_scope` — G7.
- Benchmark grouping measured: 39 groups, 28 (72%) multi-member — §1.4b.
- Coverage matrix computed across all 15 permutations — §1.4c.
- `Field_Requirements` prose reduced to 11 distinct strings; hedge vocabulary frequency-counted — §1.5.
