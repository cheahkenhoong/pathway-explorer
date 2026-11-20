import { useMemo, useState } from 'react';
import type { AggregateResultKind } from '../../types/eligibility';
import { useAggregateResultForLevel, useResultsForLevel } from '../../hooks/useEligibility';
import { levelFeedsAMeritScholarship } from '../../hooks/useMeritTier';
import { resultInputKindFor, subjectGradeKindFor, subjectGradeOptionsFor, subjectListFor, AGGREGATE_INPUT_CONFIG } from '../../eligibility/resultInputKind';

const SAMPLE_VALUE: Record<AggregateResultKind, string> = {
  cgpa: 'e.g. 3.75',
  points: 'e.g. 38',
  atar: 'e.g. 92.5',
  percent: 'e.g. 85',
  myp_points: 'e.g. 48',
};

/** Results entry for one qualification/programme node, shown in the detail panel only when
 * that card is selected. These results feed eligibility (and scholarships) for whatever comes
 * next in the pathway — e.g. SPM results affect Foundation/Diploma/STPM, and gated fields like
 * Medicine check SPM specifically, however far the student has since progressed. Which input
 * this renders depends on how that qualification is actually graded (resultInputKindFor) —
 * SPM/IGCSE/A-Level/UEC stay subject-by-subject, each on its own real scale and subject
 * list (SPM's 10-band A+..G over SPM's own subjects, Cambridge's A*..G for IGCSE over
 * Cambridge's own subjects, UEC's own A1-F9 — see subjectGradeOptionsFor/subjectListFor);
 * every aggregate-scored qualification (STPM/Foundation/Diploma/Matrikulasi/IB MYP/IBDP/AUSMAT/
 * SACE/CIMP/MUFY) gets its own headline aggregate field PLUS an optional subject list — the
 * research workbook (rules.research.ts) checks named subjects for all of these, not just the
 * CGPA-scored ones, so every aggregate kind needs the same optional subject entry underneath.
 * UK/AU Degree nodes render nothing at all (resultInputKindFor returns 'none') — a Bachelor's has
 * a fixed curriculum, so there's no per-subject choice to record, and nothing downstream ever
 * reads those Degree's own results anyway (only its parent's). Malaysia's Degree nodes are the
 * one exception — they get a CGPA input (no subject list, since nothing downstream reads a MY
 * Degree's own subjects either) so a graduating CGPA can feed the Master's merit-tier engine.
 */
export function ResultsEditor({ levelId, levelName, showUnlockNote = true }: { levelId: string; levelName: string; showUnlockNote?: boolean }) {
  const kind = resultInputKindFor(levelId);

  if (kind === 'none') return null;
  if (kind === 'subjects') {
    return <SubjectResultsEditor levelId={levelId} levelName={levelName} showUnlockNote={showUnlockNote} />;
  }

  // A MY Degree's CGPA feeds the Master's merit-tier engine, not per-subject checks — nothing
  // downstream ever reads a Degree's own subject list, so skip the optional subjects sub-section
  // that every other aggregate-scored qualification (Foundation/STPM/etc.) gets underneath.
  const showSubjectsSection = !levelId.startsWith('degree-');

  return (
    <div className="detail-panel__section results-editor">
      <h3 className="detail-panel__section-title">My {levelName} results</h3>
      {showUnlockNote && levelFeedsAMeritScholarship(levelId) && <ScholarshipUnlockNote />}
      <AggregateResultInput levelId={levelId} kind={kind} />
      {showSubjectsSection && (
        <>
          <p className="detail-panel__hint results-editor__subjects-hint">
            Some fields also check specific subjects taken at this level (e.g. Medicine needs Chemistry + Biology) — add them below if relevant.
          </p>
          <SubjectResultsEditor levelId={levelId} levelName={levelName} bare />
        </>
      )}
    </div>
  );
}

/** Shown only on levels whose results actually feed the merit-tier engine (see
 * levelFeedsAMeritScholarship) — anywhere else this note would be a false promise. */
function ScholarshipUnlockNote() {
  return (
    <p className="detail-panel__hint results-editor__unlock-note">
      Enter your results here to unlock a Merit Scholarship fee waiver on your next step.
    </p>
  );
}

export function AggregateResultInput({ levelId, kind }: { levelId: string; kind: AggregateResultKind }) {
  const [result, setResult] = useAggregateResultForLevel(levelId);
  const config = AGGREGATE_INPUT_CONFIG[kind];
  const [draft, setDraft] = useState(result?.value.toString() ?? '');

  const commit = () => {
    if (draft.trim() === '') {
      setResult(undefined);
      return;
    }
    const value = parseFloat(draft);
    if (Number.isNaN(value)) return;
    const clamped = Math.min(config.max, Math.max(config.min, value));
    setResult({ kind, value: clamped });
    setDraft(clamped.toString());
  };

  return (
    <div className="results-editor__aggregate-row">
      <label className="results-editor__aggregate-label">
        {config.label}
        <input
          type="number"
          min={config.min}
          max={config.max}
          step={config.step}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && commit()}
          placeholder={SAMPLE_VALUE[kind]}
          className="results-editor__aggregate-input"
        />
      </label>
      {result !== undefined && (
        <button
          type="button"
          className="results-editor__aggregate-clear"
          onClick={() => {
            setResult(undefined);
            setDraft('');
          }}
        >
          Clear
        </button>
      )}
    </div>
  );
}

export function SubjectResultsEditor({ levelId, levelName, bare = false, showUnlockNote = true }: { levelId: string; levelName: string; bare?: boolean; showUnlockNote?: boolean }) {
  const [results, setResults] = useResultsForLevel(levelId);
  const gradeKind = subjectGradeKindFor(levelId);
  const grades = subjectGradeOptionsFor(levelId);
  const subjects = subjectListFor(levelId);
  const availableSubjects = useMemo(
    () => subjects.filter((s) => !results.some((r) => r.subject === s)),
    [subjects, results],
  );
  const [subject, setSubject] = useState(availableSubjects[0] ?? '');
  const [grade, setGrade] = useState(gradeKind === 'percent' ? '' : grades[0]);

  const addResult = () => {
    if (!subject || !grade) return;
    const next = [...results, { subject, grade }];
    setResults(next);
    setSubject(subjects.find((s) => !next.some((r) => r.subject === s)) ?? '');
    if (gradeKind === 'percent') setGrade('');
  };

  const removeResult = (subjectToRemove: string) => {
    setResults(results.filter((r) => r.subject !== subjectToRemove));
  };

  const body = (
    <>
      {availableSubjects.length > 0 ? (
        <div className="results-editor__input-row">
          <select value={subject} onChange={(e) => setSubject(e.target.value)} className="results-editor__subject-select">
            {availableSubjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          {gradeKind === 'percent' ? (
            <input
              type="number"
              min={0}
              max={100}
              step={0.1}
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              placeholder="e.g. 78"
              className="results-editor__grade-select"
            />
          ) : (
            <select value={grade} onChange={(e) => setGrade(e.target.value)} className="results-editor__grade-select">
              {grades.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          )}
          <button type="button" onClick={addResult} className="results-editor__add-btn">
            Add
          </button>
        </div>
      ) : (
        <p className="detail-panel__hint">All subjects added.</p>
      )}
      {results.length > 0 && (
        <ul className="results-editor__list">
          {results.map((r) => (
            <li key={r.subject}>
              <span>
                {r.subject}: {r.grade}
                {gradeKind === 'percent' ? '%' : ''}
              </span>
              <button type="button" onClick={() => removeResult(r.subject)} aria-label={`Remove ${r.subject}`}>
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );

  if (bare) return body;

  return (
    <div className="detail-panel__section results-editor">
      <h3 className="detail-panel__section-title">My {levelName} results</h3>
      {showUnlockNote && levelFeedsAMeritScholarship(levelId) && <ScholarshipUnlockNote />}
      {body}
    </div>
  );
}
