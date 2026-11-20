import { useEffect, useMemo, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import type { Country } from "../../types/graph";
import type {
  PtptnIncomeCategory,
  PtptnOriginCountry,
} from "../../engines/ptptn";
import { useStudentProfile } from "../../hooks/useStudentProfile";
import { useSavedPathways } from "../../hooks/useSavedPathways";
import { usePtptnSettings } from "../../hooks/usePtptn";
import { useLeveledResults } from "../../hooks/useEligibility";
import { graph } from "../../data/seed";
import { buildIndex } from "../../graph/traversal";
import { mergeSyntheticTransfers } from "../../graph/syntheticTransfers";
import { loadWorkingPathway } from "../../graph/workingPathwayPersistence";
import { fields, universities } from "../../graph/pathwayData";
import { buildProfileView } from "../../graph/studentProfileView";
import type {
  ApplicationType,
  ProfileCost,
  ProfilePathway,
  ProfileView,
} from "../../graph/studentProfileView";
import { SAMPLES } from "../../graph/studentProfileMock";
import { ASSIGNED_COUNSELLOR, initialsOf } from "../../data/assignedCounsellor";
import { whatsappLink } from "../../graph/counsellorContact";
import { ModalDoneFooter } from "../layout/ModalDoneFooter";
import { UniLogo } from "../media/UniLogo";

interface StudentProfilePanelProps {
  onClose: () => void;
}

const FLAG: Record<Country, string> = { MY: "🇲🇾", UK: "🇬🇧", AU: "🇦🇺" };
const COUNTRY_NAME: Record<Country, string> = {
  MY: "Malaysia",
  UK: "United Kingdom",
  AU: "Australia",
};

const TYPE_INFO: Record<
  ApplicationType,
  { icon: string; label: string; detail: string; tone: string }
> = {
  local: {
    icon: "🇲🇾",
    label: "Local application",
    detail: "Studying in Malaysia",
    tone: "local",
  },
  abroad: {
    icon: "✈️",
    label: "Abroad application",
    detail: "Studying overseas (UK / Australia)",
    tone: "abroad",
  },
  inbound: {
    icon: "🌏",
    label: "Inbound application",
    detail: "International student studying in Malaysia",
    tone: "inbound",
  },
};

const ORIGIN_COUNTRY_LABEL: Record<PtptnOriginCountry, string> = {
  MY: "Malaysia",
  SG: "Singapore",
  ID: "Indonesia",
  CN: "China",
  IN: "India",
  OTHER: "Other",
};
const INCOME_CATEGORY_LABEL: Record<PtptnIncomeCategory, string> = {
  str: "STR recipient",
  below_8000: "Household income below RM8,000/month",
  at_or_above_8000: "Household income RM8,000/month or more (up to RM50,000)",
  above_ceiling: "Adjusted household income above RM50,000/month",
};
const PRIORITY_LABEL: Record<string, string> = {
  ranking: "Ranking",
  budget: "Budget",
  location: "Location",
};

const NEXT_STEP: Record<string, string> = {
  explore: "Explore pathways and shortlist the ones you like",
  shortlist: "Save a pathway to your shortlist",
  apply: "Tick the courses you are ready for in Ready To Apply",
  offer: "Wait for the university’s offer; your counsellor will chase it",
  visa: "Prepare your documents with your counsellor",
  enrolled: "Welcome to campus!",
};

const rm = (n: number): string => `RM ${Math.round(n).toLocaleString("en-MY")}`;

/** A label and its value. A missing value shows a muted placeholder, so every field is on the page from the start. */
function Field({
  label,
  value,
  wide,
}: {
  label: string;
  value?: ReactNode;
  wide?: boolean;
}) {
  const empty =
    value === undefined || value === null || value === "" || value === false;
  return (
    <div className={`sp-field${wide ? " sp-field--wide" : ""}`}>
      <dt className="sp-field__label">{label}</dt>
      <dd
        className={`sp-field__value${empty ? " sp-field__value--empty" : ""}`}
      >
        {empty ? "Not provided yet" : value}
      </dd>
    </div>
  );
}

function Card({
  icon,
  title,
  tone = "rose",
  sample,
  children,
  className,
}: {
  icon: string;
  title: string;
  /** The card's muted colour; the brand red is the default. */
  tone?: "rose" | "slate" | "sage" | "sand" | "plum";
  sample?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`sp-card sp-card--${tone}${className ? ` ${className}` : ""}`}
    >
      <h3 className="sp-card__title">
        <span className="sp-card__icon" aria-hidden="true">
          {icon}
        </span>
        {title}
        {sample && <span className="sp-sample-tag">Sample</span>}
      </h3>
      {children}
    </section>
  );
}

function CostBar({ cost }: { cost: ProfileCost }) {
  const total = Math.max(cost.totalFeesMYR, 1);
  const pct = (n: number) =>
    `${Math.max(0, Math.min(100, (n / total) * 100))}%`;
  return (
    <div
      className="sp-bar"
      role="img"
      aria-label="How the total fees are covered"
    >
      <span
        className="sp-bar__seg sp-bar__seg--you"
        style={{ width: pct(cost.netAfterPtptnMYR) }}
      />
      <span
        className="sp-bar__seg sp-bar__seg--ptptn"
        style={{ width: pct(cost.ptptnMYR) }}
      />
      <span
        className="sp-bar__seg sp-bar__seg--schol"
        style={{ width: pct(cost.scholarshipsMYR) }}
      />
    </div>
  );
}

function PathwayCard({
  pathway,
  selected,
  onSelect,
}: {
  pathway: ProfilePathway;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <article
      className={`sp-pathway${pathway.byCounsellor ? " sp-pathway--counsellor" : ""}${selected ? " sp-pathway--selected" : ""}`}
    >
      <header className="sp-pathway__head">
        <span className="sp-pathway__name">{pathway.name}</span>
        <span
          className="sp-pathway__flag"
          title={COUNTRY_NAME[pathway.country]}
        >
          {FLAG[pathway.country]}
        </span>
        {pathway.applied && (
          <span className="sp-badge sp-badge--applied">✓ Applied</span>
        )}
        {pathway.saved && (
          <span className="sp-badge sp-badge--saved">💾 Saved</span>
        )}
      </header>
      <ol className="sp-route">
        {pathway.stages.map((s, i) => (
          <li key={`${s.levelLabel}-${i}`} className="sp-route__stop">
            <span className="sp-route__level">{s.levelLabel}</span>
            <span className="sp-route__uni">
              <UniLogo name={s.university} size="sm" reserveSpace />
              <span>{s.university ?? "University not chosen yet"}</span>
            </span>
            <span className="sp-route__course">{s.course}</span>
          </li>
        ))}
      </ol>
      <footer className="sp-pathway__foot">
        <span>⏱ {pathway.durationLabel}</span>
        <span className="sp-pathway__net">
          Net {rm(pathway.cost.netFeesMYR)}
        </span>
        <button type="button" className="sp-link" onClick={onSelect}>
          {selected ? "Showing fees ↓" : "See fees ↓"}
        </button>
      </footer>
    </article>
  );
}

function Journey({ view }: { view: ProfileView }) {
  return (
    <ol className="sp-journey" aria-label="Application progress">
      {view.journey.map((stop, i) => (
        <li
          key={stop.id}
          className={`sp-journey__stop sp-journey__stop--${stop.state}`}
          style={{ "--i": i } as CSSProperties}
        >
          <span className="sp-journey__dot" aria-hidden="true">
            {stop.state === "done" ? "✓" : i + 1}
          </span>
          <span className="sp-journey__label">{stop.label}</span>
        </li>
      ))}
    </ol>
  );
}

/**
 * The Student Profile: everything the app knows about this student in one place, with every field on the page from the start. While
 * the student has not given the app anything real yet, each part shows sample data (marked "Sample") so the page can be seen full;
 * the sample is replaced by the student's own details, pathways and results as they use the explorer (see graph/studentProfileView.ts).
 */
export function StudentProfilePanel({ onClose }: StudentProfilePanelProps) {
  const { identity, tags } = useStudentProfile();
  const { snapshots } = useSavedPathways();
  const ptptn = usePtptnSettings();
  const { resultsByLevel, aggregateResultsByLevel } = useLeveledResults();
  const [sampleType, setSampleType] = useState<ApplicationType>("local");

  // The student workspace's pathways as last saved by the canvas; the panel is a pop-up, so they cannot change while it is open.
  const pathway = useMemo(() => loadWorkingPathway("student"), []);
  const index = useMemo(() => {
    const base = buildIndex(graph);
    return pathway ? mergeSyntheticTransfers(pathway, base) : base;
  }, [pathway]);

  const view = useMemo(
    () =>
      buildProfileView({
        identity,
        pathway,
        index,
        results: resultsByLevel,
        aggregates: aggregateResultsByLevel,
        ptptn: {
          originCountry: ptptn.originCountry,
          incomeCategory: ptptn.incomeCategory,
        },
        snapshots,
        sampleType,
        sample: SAMPLES[sampleType],
      }),
    [
      identity,
      pathway,
      index,
      resultsByLevel,
      aggregateResultsByLevel,
      ptptn.originCountry,
      ptptn.incomeCategory,
      snapshots,
      sampleType,
    ],
  );

  const all = [...view.own, ...view.counsellor];
  const headlineId = (all.find((p) => p.applied) ?? all[0])?.id ?? null;
  const [picked, setPicked] = useState<string | null>(null);
  // A different sample changes the pathways; fall back to the headline one when the picked one no longer exists.
  const selected =
    all.find((p) => p.id === picked) ??
    all.find((p) => p.id === headlineId) ??
    null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const id = view.identity;
  const isMalaysian = id.country === "MY";
  const type = view.type ? TYPE_INFO[view.type] : null;
  const anySample = view.sample.identity || view.sample.pathways;
  const fieldName = fields.find((f) => f.id === id.fieldOfStudy)?.name;
  const universityName = universities.find((u) => u.id === id.university)?.name;
  const countryLabel =
    ORIGIN_COUNTRY_LABEL[id.country as PtptnOriginCountry] ?? id.country;
  const destinations = [
    ...new Set(all.map((p) => COUNTRY_NAME[p.country])),
  ].join(", ");
  const current = view.journey.find((s) => s.state === "current");

  // Funding: the student's own PTPTN answers when given, otherwise sample ones that match the sample student.
  const sampleOrigin: PtptnOriginCountry =
    view.type === "inbound" ? "IN" : "MY";
  const origin =
    ptptn.originCountry ?? (view.sample.identity ? sampleOrigin : null);
  const income =
    ptptn.incomeCategory ??
    (view.sample.identity && sampleOrigin === "MY" ? "below_8000" : null);
  const cost = selected?.cost;
  const fundedBy = cost
    ? [
        cost.ptptnMYR > 0 ? "PTPTN loan" : null,
        cost.scholarshipsMYR > 0 ? "Scholarships & waivers" : null,
        cost.netAfterPtptnMYR > 0 ? "Family / own funds" : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  const docs: { label: string; done: boolean }[] = (
    view.type === "abroad"
      ? [
          "Passport",
          "Results slip",
          "English test (e.g. IELTS)",
          "Personal statement",
          "Offer letter",
          "Visa documents",
        ]
      : view.type === "inbound"
        ? [
            "Passport",
            "Certified results",
            "English proof",
            "Medical screening",
            "Offer letter",
            "Student pass",
          ]
        : ["MyKad / IC copy", "Results slip", "Passport photo", "Offer letter"]
  ).map((label, i) => ({
    label,
    done: view.sample.pathways
      ? i < 2
      : label.toLowerCase().includes("results") &&
        view.results !== null &&
        !view.sample.results,
  }));

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-surface student-profile"
        role="dialog"
        aria-label="Student Profile"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sp-hero">
          <button
            type="button"
            className="sp-hero__close"
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
          <div className="sp-hero__row">
            <span className="sp-hero__avatar" aria-hidden="true">
              {initialsOf(id.fullName) || "?"}
            </span>
            <div className="sp-hero__who">
              <p className="sp-hero__kicker">Student Profile</p>
              <h2 className="sp-hero__name">{id.fullName || "Your name"}</h2>
              <p className="sp-hero__contact">
                {[id.email, id.mobile].filter(Boolean).join("  ·  ") ||
                  "Email and mobile appear here"}
              </p>
            </div>
          </div>
          <div className="sp-hero__badges">
            {type ? (
              <span className={`sp-type sp-type--${type.tone}`}>
                <span aria-hidden="true">{type.icon}</span> {type.label}{" "}
                <small>{type.detail}</small>
              </span>
            ) : (
              <span className="sp-type sp-type--none">
                Application type: set once you choose a pathway
              </span>
            )}
            {id.highestQualification && (
              <span className="sp-chip">🎓 {id.highestQualification}</span>
            )}
            {fieldName && <span className="sp-chip">📚 {fieldName}</span>}
            {id.planningStage && (
              <span className="sp-chip sp-chip--stage">
                🧭 {id.planningStage}
              </span>
            )}
          </div>
        </div>

        <div className="modal-surface__body sp-body">
          {anySample && (
            <div className="sp-sample-banner">
              <span>
                <strong>Sample data.</strong> This fills in with your own
                details, pathways and results as you use the explorer.
              </span>
              {view.sample.pathways && (
                <span
                  className="sp-segment"
                  role="group"
                  aria-label="Preview the profile as"
                >
                  {(["local", "abroad", "inbound"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={sampleType === t}
                      className={`sp-segment__btn${sampleType === t ? " sp-segment__btn--on" : ""}`}
                      onClick={() => setSampleType(t)}
                    >
                      {TYPE_INFO[t].icon}{" "}
                      {t === "local"
                        ? "Local"
                        : t === "abroad"
                          ? "Abroad"
                          : "Inbound"}
                    </button>
                  ))}
                </span>
              )}
            </div>
          )}

          <Card
            icon="🚦"
            title="Application status"
            tone="rose"

            sample={view.sample.pathways}
          >
            <Journey view={view} />
            <p className="sp-next">
              <strong>Next step:</strong>{" "}
              {current ? (NEXT_STEP[current.id] ?? "") : NEXT_STEP.enrolled}
            </p>
          </Card>

          <div className="sp-grid">
            <Card
              icon="👤"
              title="About me"
              tone="slate"

              sample={view.sample.identity}
            >
              <dl className="sp-fields">
                <Field label="Full name" value={id.fullName} />
                <Field label="Mobile" value={id.mobile} />
                <Field label="Email" value={id.email} wide />
                <Field
                  label="Country of origin"
                  value={id.country ? `${countryLabel}` : ""}
                />
                <Field
                  label="State"
                  value={
                    isMalaysian ? id.state : id.country ? "Not applicable" : ""
                  }
                />
                <Field
                  label="School"
                  value={
                    isMalaysian ? id.school : id.country ? "Not applicable" : ""
                  }
                  wide
                />
                <Field
                  label="Bumiputera status"
                  value={
                    isMalaysian
                      ? id.bumiputeraStatus
                      : id.country
                        ? "Not applicable"
                        : ""
                  }
                />
                <Field
                  label="Highest qualification"
                  value={
                    id.highestQualification === "Others" &&
                    id.highestQualificationOther
                      ? id.highestQualificationOther
                      : id.highestQualification
                  }
                />
                <Field
                  label="Study status"
                  value={
                    id.studyStatus ||
                    (id.country && !isMalaysian ? "Not applicable" : "")
                  }
                  wide
                />
                <Field
                  label="Completing in"
                  value={
                    id.studyStatus === "Still studying."
                      ? id.completionYear
                      : ""
                  }
                />
              </dl>
            </Card>

            <Card
              icon="🎯"
              title="My study plan"
              tone="sand"

              sample={view.sample.identity}
            >
              <dl className="sp-fields">
                <Field
                  label="Field of study"
                  value={
                    fieldName ?? (id.fieldOfStudy === "" ? "" : "Not sure yet")
                  }
                  wide
                />
                <Field
                  label="Preferred university"
                  value={universityName ?? (id.fullName ? "Not sure yet" : "")}
                  wide
                />
                <Field label="Institution type" value={id.institutionType} />
                <Field label="Destinations" value={destinations} />
                <Field
                  label="Priorities"
                  value={id.priorities
                    .map((p) => PRIORITY_LABEL[p] ?? p)
                    .join(", ")}
                />
                <Field label="Planning stage" value={id.planningStage} wide />
                <Field
                  label="Preferred intake"
                  value={view.sample.identity ? "September 2027" : ""}
                />
              </dl>
            </Card>

            <Card
              icon="📝"
              title="Academic results"
              tone="slate"

              sample={view.sample.results}
            >
              <dl className="sp-fields">
                <Field
                  label="Qualification"
                  value={view.results?.qualification}
                />
                <Field
                  label="Subjects entered"
                  value={view.results ? String(view.results.subjectCount) : ""}
                />
                <Field
                  label="Credits (C or better)"
                  value={
                    view.results?.credits != null
                      ? String(view.results.credits)
                      : view.results
                        ? "Not graded in letters"
                        : ""
                  }
                />
                <Field
                  label="English test"
                  value={
                    view.sample.results
                      ? view.type === "local"
                        ? "MUET Band 4"
                        : "IELTS 6.5"
                      : ""
                  }
                />
                <Field
                  label="Best results"
                  value={view.results?.best.join(" · ")}
                  wide
                />
              </dl>
            </Card>

            <Card
              icon="💰"
              title="Funding"
              tone="sage"

              sample={view.sample.identity || view.sample.pathways}
            >
              <dl className="sp-fields">
                <Field
                  label="Origin country (PTPTN)"
                  value={origin ? ORIGIN_COUNTRY_LABEL[origin] : ""}
                />
                <Field
                  label="PTPTN eligible"
                  value={
                    origin
                      ? origin === "MY"
                        ? "Yes, for approved local courses"
                        : "No (Malaysians only)"
                      : ""
                  }
                />
                <Field
                  label="Household income"
                  value={
                    income
                      ? INCOME_CATEGORY_LABEL[income]
                      : origin && origin !== "MY"
                        ? "Not applicable"
                        : ""
                  }
                  wide
                />
                <Field
                  label="Budget (net, chosen pathway)"
                  value={cost ? rm(cost.netAfterPtptnMYR) : ""}
                />
                <Field label="Funded by" value={fundedBy} wide />
              </dl>
            </Card>
          </div>

          <Card
            icon="🛤️"
            title="My pathways"
            tone="rose"

            sample={view.sample.pathways}
            className="sp-card--pathways"
          >
            <h4 className="sp-sub">From me ({view.own.length})</h4>
            {view.own.length === 0 ? (
              <p className="sp-empty">
                No pathway chosen yet. Build one on the canvas and it will show
                here.
              </p>
            ) : (
              <div className="sp-pathways">
                {view.own.map((p) => (
                  <PathwayCard
                    key={p.id}
                    pathway={p}
                    selected={selected?.id === p.id}
                    onSelect={() => setPicked(p.id)}
                  />
                ))}
              </div>
            )}
            <h4 className="sp-sub sp-sub--counsellor">
              From my counsellor ({view.counsellor.length})
            </h4>
            {view.counsellor.length === 0 ? (
              <p className="sp-empty">
                Your counsellor has not added a pathway for you yet.
              </p>
            ) : (
              <div className="sp-pathways">
                {view.counsellor.map((p) => (
                  <PathwayCard
                    key={p.id}
                    pathway={p}
                    selected={selected?.id === p.id}
                    onSelect={() => setPicked(p.id)}
                  />
                ))}
              </div>
            )}
          </Card>

          <Card
            icon="🧾"
            title={selected ? `Fees: ${selected.name}` : "Fee breakdown"}
            tone="sage"

            sample={view.sample.pathways}
          >
            {!cost ? (
              <p className="sp-empty">
                Choose a pathway to see its fees, scholarships and net cost.
              </p>
            ) : (
              <>
                <div className="sp-fees">
                  <table className="sp-fees__table">
                    <tbody>
                      <tr>
                        <th>Gross tuition</th>
                        <td>{rm(cost.grossTuitionMYR)}</td>
                      </tr>
                      <tr>
                        <th>Ancillary fees (estimate)</th>
                        <td>{rm(cost.ancillaryMYR)}</td>
                      </tr>
                      <tr className="sp-fees__total">
                        <th>Total fees</th>
                        <td>{rm(cost.totalFeesMYR)}</td>
                      </tr>
                      <tr className="sp-fees__less">
                        <th>Less merit scholarship</th>
                        <td>({rm(cost.meritMYR)})</td>
                      </tr>
                      <tr className="sp-fees__less">
                        <th>Less instant waivers</th>
                        <td>({rm(cost.instantWaiversMYR)})</td>
                      </tr>
                      <tr className="sp-fees__less">
                        <th>Less conditional waivers</th>
                        <td>({rm(cost.feeWaiversMYR)})</td>
                      </tr>
                      <tr className="sp-fees__less">
                        <th>Less other scholarships</th>
                        <td>({rm(cost.otherScholarshipsMYR)})</td>
                      </tr>
                      <tr className="sp-fees__total sp-fees__total--schol">
                        <th>Total scholarships</th>
                        <td>({rm(cost.scholarshipsMYR)})</td>
                      </tr>
                      <tr className="sp-fees__net">
                        <th>Net fees</th>
                        <td>{rm(cost.netFeesMYR)}</td>
                      </tr>
                      <tr className="sp-fees__less">
                        <th>Less PTPTN loan</th>
                        <td>({rm(cost.ptptnMYR)})</td>
                      </tr>
                      <tr className="sp-fees__net sp-fees__net--final">
                        <th>You pay (after PTPTN)</th>
                        <td>{rm(cost.netAfterPtptnMYR)}</td>
                      </tr>
                    </tbody>
                  </table>
                  <div className="sp-fees__side">
                    <CostBar cost={cost} />
                    <ul className="sp-legend">
                      <li>
                        <i className="sp-legend__dot sp-legend__dot--you" /> You
                        pay
                      </li>
                      <li>
                        <i className="sp-legend__dot sp-legend__dot--ptptn" />{" "}
                        PTPTN
                      </li>
                      <li>
                        <i className="sp-legend__dot sp-legend__dot--schol" />{" "}
                        Scholarships
                      </li>
                    </ul>
                    <ul className="sp-stages">
                      {cost.stages.map((s) => (
                        <li key={s.label} className="sp-stages__row">
                          <span className="sp-stages__name">
                            {s.label}
                            <small>
                              {s.university ?? "University not chosen yet"}
                            </small>
                          </span>
                          <span className="sp-stages__net">
                            {rm(s.netFeesMYR)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                {cost.unpricedCount > 0 && (
                  <p className="sp-empty">
                    {cost.unpricedCount} stage
                    {cost.unpricedCount === 1 ? "" : "s"} still need a
                    university and are left out of these totals.
                  </p>
                )}
              </>
            )}
          </Card>

          <div className="sp-grid">
            <Card
              icon="🧑‍💼"
              title="My counsellor"
              tone="sand"

              sample={view.sample.identity}
            >
              <div className="sp-counsellor">
                <span className="sp-counsellor__avatar">
                  {ASSIGNED_COUNSELLOR.photoUrl ? (
                    <img src={ASSIGNED_COUNSELLOR.photoUrl} alt="" />
                  ) : (
                    initialsOf(ASSIGNED_COUNSELLOR.name)
                  )}
                </span>
                <span className="sp-counsellor__text">
                  <a
                    href={ASSIGNED_COUNSELLOR.profileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="sp-counsellor__name"
                  >
                    {ASSIGNED_COUNSELLOR.name}
                  </a>
                  <span>
                    {ASSIGNED_COUNSELLOR.phoneDisplay} ·{" "}
                    {ASSIGNED_COUNSELLOR.email}
                  </span>
                </span>
              </div>
              <dl className="sp-fields">
                <Field
                  label="Last contact"
                  value={view.sample.identity ? "2 days ago, by WhatsApp" : ""}
                />
                <Field
                  label="Next step"
                  value={current ? NEXT_STEP[current.id] : NEXT_STEP.enrolled}
                  wide
                />
              </dl>
              <a
                className="sp-cta"
                href={whatsappLink(
                  "Hi, I would like to talk about my application.",
                  ASSIGNED_COUNSELLOR.whatsappNumber,
                )}
                target="_blank"
                rel="noopener noreferrer"
              >
                💬 Message my counsellor
              </a>
            </Card>

            <Card
              icon="📎"
              title="Documents"
              tone="slate"

              sample={view.sample.pathways}
            >
              <ul className="sp-docs">
                {docs.map((d) => (
                  <li
                    key={d.label}
                    className={`sp-docs__item${d.done ? " sp-docs__item--done" : ""}`}
                  >
                    <span className="sp-docs__tick" aria-hidden="true">
                      {d.done ? "✓" : ""}
                    </span>
                    {d.label}
                    <small>{d.done ? "Received" : "Not yet"}</small>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          <Card icon="🏷️" title="Tags" tone="plum">
            {tags.length === 0 ? (
              <p className="sp-empty">
                No tags yet. Register, save a pathway or set PTPTN settings to
                see them appear here.
              </p>
            ) : (
              <div className="sp-tags">
                {tags.map((tag) => (
                  <span
                    key={`${tag.category}-${tag.label}`}
                    className={`student-profile__tag student-profile__tag--${tag.category}`}
                  >
                    {tag.label}
                  </span>
                ))}
              </div>
            )}
          </Card>
        </div>
        <ModalDoneFooter onClose={onClose} />
      </div>
    </div>
  );
}
