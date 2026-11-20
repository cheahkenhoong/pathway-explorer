import { useState } from 'react';
import type { FormEvent } from 'react';
import { fields, universities } from '../../graph/pathwayData';
import type { RegistrationFormValues } from '../../types/studentProfile';

/** Independent copy of EntryPointSelector's ORIGIN_COUNTRY_OPTIONS — same illustrative set, kept
 * separate since this form's country field drives State/School visibility, not PTPTN eligibility,
 * and the two lists are free to diverge later. */
const COUNTRY_OPTIONS = [
  { value: 'MY', label: 'Malaysia' },
  { value: 'SG', label: 'Singapore' },
  { value: 'ID', label: 'Indonesia' },
  { value: 'CN', label: 'China' },
  { value: 'IN', label: 'India' },
  { value: 'OTHER', label: 'Other' },
];

/** The 13 states + 3 federal territories — State/School only ever show for Malaysia (see
 * RegistrationForm's isMalaysia gate below), so no other country needs an equivalent list. */
const MALAYSIA_STATES = [
  'Johor',
  'Kedah',
  'Kelantan',
  'Melaka',
  'Negeri Sembilan',
  'Pahang',
  'Perak',
  'Perlis',
  'Pulau Pinang',
  'Sabah',
  'Sarawak',
  'Selangor',
  'Terengganu',
  'WP Kuala Lumpur',
  'WP Labuan',
  'WP Putrajaya',
];

const PRIORITY_OPTIONS: { id: string; label: string }[] = [
  { id: 'ranking', label: 'Ranking' },
  { id: 'budget', label: 'Budget' },
  { id: 'location', label: 'Location' },
];

const HIGHEST_QUALIFICATION_OPTIONS = [
  'Completed High School',
  'Completed Foundation / Pre-U Programme',
  'Completed Diploma',
  'Completed Degree',
  'Completed Postgrad',
];

/** Malaysia-origin students see this far more granular list instead of HIGHEST_QUALIFICATION_OPTIONS
 * above — the Malaysian qualification ladder has enough distinct, commonly-asked-about rungs
 * (SPM/IGCSE/IB MYP at secondary; STPM/A-Level/IB/AUSMAT-SACE/CIMP/MUFY/Matrikulasi/UEC/Foundation
 * at pre-U) that the generic 5-option list is too coarse to be useful for them. 'Others' pairs
 * with a free-text fill-in (see highestQualificationOther) rather than being a dead end. UEC sits
 * with the pre-U routes, not the secondary ones — matching how the rest of this app already
 * models it (see graph/meritTier.ts's GOVERNMENT_PREU_ROUTE_IDS, which groups it with STPM and
 * Matrikulasi as a government/community pre-U route rather than an SPM-equivalent). */
const MY_HIGHEST_QUALIFICATION_OPTIONS = [
  'SPM',
  'IGCSE / O-Level',
  'IB MYP',
  'STPM',
  'UEC',
  'A-Level',
  'IB',
  'AUSMAT / SACE',
  'CIMP',
  'MUFY',
  'Matrikulasi',
  'University Foundation',
  'Diploma',
  'Degree',
  'Post Grad',
  'Others',
];

/** Follow-up to "Highest qualification", Malaysia-origin only — self-assessed progress in the
 * qualification just named. Drives whether COMPLETION_YEAR_OPTIONS gets asked next. */
const STUDY_STATUS_OPTIONS = ['Still studying.', 'Just completed and waiting for results.', 'Completed with results.'] as const;

/** Only asked when STUDY_STATUS_OPTIONS answer is 'Still studying.' — always the real current
 * year plus four more ahead, so the list keeps moving forward on its own rather than needing a
 * yearly edit here. */
const CURRENT_YEAR = new Date().getFullYear();
const COMPLETION_YEAR_OPTIONS = Array.from({ length: 5 }, (_, i) => String(CURRENT_YEAR + i));

/** The form's final question — self-assessed stage in the overall planning journey, ordered
 * furthest-along first to match how a student scanning the list would expect to find themselves. */
const PLANNING_STAGE_OPTIONS = [
  'Already applied and paid registration fees',
  "I've decided. How to register?",
  'My family is supportive but I would like to confirm some details.',
  'I have basic info but still have questions',
  'Just started my research',
];

interface RegistrationFormProps {
  onSubmit: (values: RegistrationFormValues) => void;
  onCancel: () => void;
}

/**
 * The walled-garden simulation's "Create Account" form — a one-page signup, per spec. Field
 * values are validated (required-ness, exactly-two priorities) purely for the interaction itself.
 * Submitting is what actually removes the gates (see useWallGarden's createAccount) AND hands the
 * entered values up via `onSubmit` so RegistrationGateModal can feed them into the Student Profile
 * (see useStudentProfile) — `examResultsFile` is the one field that stays local-only, since a File
 * can't be usefully persisted.
 */
export function RegistrationForm({ onSubmit, onCancel }: RegistrationFormProps) {
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('');
  const [state, setState] = useState('');
  const [school, setSchool] = useState('');
  const [bumiputeraStatus, setBumiputeraStatus] = useState<'Bumiputera' | 'Non-Bumiputera' | ''>('');
  const [highestQualification, setHighestQualification] = useState('');
  const [highestQualificationOther, setHighestQualificationOther] = useState('');
  const [studyStatus, setStudyStatus] = useState<RegistrationFormValues['studyStatus']>('');
  const [completionYear, setCompletionYear] = useState('');
  const [institutionType, setInstitutionType] = useState<'Private Only' | 'Public Only' | 'Private or Public' | ''>('');
  const [fieldOfStudy, setFieldOfStudy] = useState('');
  const [university, setUniversity] = useState('');
  const [priorities, setPriorities] = useState<string[]>([]);
  const [examResultsFile, setExamResultsFile] = useState<File | null>(null);
  const [planningStage, setPlanningStage] = useState('');

  const isMalaysia = country === 'MY';
  const emailLooksValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const togglePriority = (id: string) => {
    setPriorities((prev) => {
      if (prev.includes(id)) return prev.filter((p) => p !== id);
      if (prev.length >= 2) return prev;
      return [...prev, id];
    });
  };

  const isOtherQualification = highestQualification === 'Others';
  const isStillStudying = studyStatus === 'Still studying.';

  const canSubmit =
    fullName.trim() !== '' &&
    mobile.trim() !== '' &&
    emailLooksValid &&
    country !== '' &&
    (!isMalaysia || (state !== '' && school.trim() !== '' && bumiputeraStatus !== '' && institutionType !== '')) &&
    highestQualification !== '' &&
    (!isMalaysia || !isOtherQualification || highestQualificationOther.trim() !== '') &&
    (!isMalaysia || studyStatus !== '') &&
    (!isMalaysia || !isStillStudying || completionYear !== '') &&
    priorities.length === 2 &&
    planningStage !== '';

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    onSubmit({
      fullName,
      mobile,
      email,
      country,
      state,
      school,
      bumiputeraStatus,
      highestQualification,
      highestQualificationOther: isMalaysia && isOtherQualification ? highestQualificationOther : '',
      studyStatus: isMalaysia ? studyStatus : '',
      completionYear: isMalaysia && isStillStudying ? completionYear : '',
      institutionType,
      fieldOfStudy,
      university,
      priorities,
      planningStage,
    });
  };

  return (
    <form className="registration-form" onSubmit={handleSubmit}>
      <button type="button" className="registration-form__back" onClick={onCancel}>
        ← Back
      </button>

      <label className="registration-form__field">
        Full name
        <input
          type="text"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="e.g. Aisyah binti Rahman"
          className="registration-form__input"
          required
        />
      </label>

      <label className="registration-form__field">
        Contact mobile number
        <input
          type="tel"
          value={mobile}
          onChange={(e) => setMobile(e.target.value)}
          placeholder="e.g. +60 12-345 6789"
          className="registration-form__input"
          required
        />
      </label>

      <label className="registration-form__field">
        Email
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="e.g. aisyah@example.com"
          className="registration-form__input"
          required
        />
      </label>

      <label className="registration-form__field">
        Country of Origin
        <select
          value={country}
          onChange={(e) => {
            const next = e.target.value;
            setCountry(next);
            // The qualification option list (and its follow-ups) differs between Malaysia and
            // everywhere else — reset on every change so switching never leaves a selection that
            // isn't in the newly-shown list.
            setHighestQualification('');
            setHighestQualificationOther('');
            setStudyStatus('');
            setCompletionYear('');
            if (next !== 'MY') {
              setState('');
              setSchool('');
              setBumiputeraStatus('');
              setInstitutionType('');
            }
          }}
          className="registration-form__select"
          required
        >
          <option value="">Select a country…</option>
          {COUNTRY_OPTIONS.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </label>

      {isMalaysia && (
        <label className="registration-form__field">
          State
          <select value={state} onChange={(e) => setState(e.target.value)} className="registration-form__select" required>
            <option value="">Select a state…</option>
            {MALAYSIA_STATES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      )}

      {isMalaysia && (
        <label className="registration-form__field">
          School
          <input
            type="text"
            value={school}
            onChange={(e) => setSchool(e.target.value)}
            placeholder="e.g. SMK Taman Tun Dr Ismail"
            className="registration-form__input"
            required
          />
        </label>
      )}

      {isMalaysia && (
        <div className="registration-form__field">
          Bumiputera status
          <div className="registration-form__radio-row">
            {(['Bumiputera', 'Non-Bumiputera'] as const).map((option) => (
              <label key={option} className="registration-form__radio">
                <input
                  type="radio"
                  name="bumiputeraStatus"
                  checked={bumiputeraStatus === option}
                  onChange={() => setBumiputeraStatus(option)}
                />
                {option}
              </label>
            ))}
          </div>
        </div>
      )}

      <label className="registration-form__field">
        Highest qualification
        <select
          value={highestQualification}
          onChange={(e) => {
            setHighestQualification(e.target.value);
            setHighestQualificationOther('');
            setStudyStatus('');
            setCompletionYear('');
          }}
          className="registration-form__select"
          required
        >
          <option value="">Select your highest qualification…</option>
          {(isMalaysia ? MY_HIGHEST_QUALIFICATION_OPTIONS : HIGHEST_QUALIFICATION_OPTIONS).map((q) => (
            <option key={q} value={q}>
              {q}
            </option>
          ))}
        </select>
      </label>

      {isMalaysia && isOtherQualification && (
        <label className="registration-form__field">
          Please specify your qualification
          <input
            type="text"
            value={highestQualificationOther}
            onChange={(e) => setHighestQualificationOther(e.target.value)}
            placeholder="e.g. UEC"
            className="registration-form__input"
            required
          />
        </label>
      )}

      {isMalaysia && highestQualification !== '' && (
        <div className="registration-form__field">
          Where are you now in your {isOtherQualification ? highestQualificationOther.trim() || 'qualification' : highestQualification}?
          <div className="registration-form__radio-row">
            {STUDY_STATUS_OPTIONS.map((option) => (
              <label key={option} className="registration-form__radio">
                <input
                  type="radio"
                  name="studyStatus"
                  checked={studyStatus === option}
                  onChange={() => {
                    setStudyStatus(option);
                    setCompletionYear('');
                  }}
                />
                {option}
              </label>
            ))}
          </div>
        </div>
      )}

      {isMalaysia && isStillStudying && (
        <label className="registration-form__field">
          Which year are you completing?
          <select value={completionYear} onChange={(e) => setCompletionYear(e.target.value)} className="registration-form__select" required>
            <option value="">Select a year…</option>
            {COMPLETION_YEAR_OPTIONS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
      )}

      <div className="registration-form__section">Preferences</div>

      {isMalaysia && (
        <div className="registration-form__field">
          Private / Public Universities
          <div className="registration-form__radio-row">
            {(['Private Only', 'Public Only', 'Private or Public'] as const).map((option) => (
              <label key={option} className="registration-form__radio">
                <input
                  type="radio"
                  name="institutionType"
                  checked={institutionType === option}
                  onChange={() => setInstitutionType(option)}
                />
                {option}
              </label>
            ))}
          </div>
        </div>
      )}

      <label className="registration-form__field">
        Field of study <span className="registration-form__optional">(optional)</span>
        <select value={fieldOfStudy} onChange={(e) => setFieldOfStudy(e.target.value)} className="registration-form__select">
          <option value="">Not sure yet</option>
          {fields.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </label>

      <label className="registration-form__field">
        University <span className="registration-form__optional">(optional)</span>
        <select value={university} onChange={(e) => setUniversity(e.target.value)} className="registration-form__select">
          <option value="">Not sure yet</option>
          {universities.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
      </label>

      <div className="registration-form__field">
        Priority consideration <span className="registration-form__optional">(choose two)</span>
        <div className="registration-form__checkbox-row">
          {PRIORITY_OPTIONS.map((option) => {
            const checked = priorities.includes(option.id);
            const disabled = !checked && priorities.length >= 2;
            return (
              <label
                key={option.id}
                className={`registration-form__checkbox${disabled ? ' registration-form__checkbox--disabled' : ''}`}
              >
                <input type="checkbox" className="tick-checkbox" checked={checked} disabled={disabled} onChange={() => togglePriority(option.id)} />
                {option.label}
              </label>
            );
          })}
        </div>
      </div>

      <div className="registration-form__field">
        <span>
          Upload your latest exam results <span className="registration-form__optional">(optional)</span>
        </span>
        <label className="registration-form__file-picker" htmlFor="registration-exam-results">
          <span className="registration-form__file-icon" aria-hidden="true">
            📎
          </span>
          <span className="registration-form__file-label">
            {examResultsFile ? examResultsFile.name : 'Choose a file…'}
          </span>
        </label>
        <input
          id="registration-exam-results"
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          className="registration-form__file-input"
          onChange={(e) => setExamResultsFile(e.target.files?.[0] ?? null)}
        />
      </div>

      <label className="registration-form__field">
        I'm currently at this stage of university planning
        <select
          value={planningStage}
          onChange={(e) => setPlanningStage(e.target.value)}
          className="registration-form__select"
          required
        >
          <option value="">Select the stage that best fits…</option>
          {PLANNING_STAGE_OPTIONS.map((stage) => (
            <option key={stage} value={stage}>
              {stage}
            </option>
          ))}
        </select>
      </label>

      <div className="registration-form__actions">
        <button type="submit" className="registration-form__submit" disabled={!canSubmit}>
          Submit
        </button>
      </div>
    </form>
  );
}
