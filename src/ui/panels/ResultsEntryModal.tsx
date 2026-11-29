import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { RESULT_TYPE_LABEL } from '../../types/eligibility';
import type { AcademicResult, AggregateResultKind, ResultType } from '../../types/eligibility';
import { useAggregateResultForLevel, useResultsForLevel, useResultsSourceForLevel } from '../../hooks/useEligibility';
import { SampleResultsPicker } from './SampleResultsPicker';
import type { SamplePick } from './SampleResultsPicker';
import { TranscriptUpload } from './TranscriptUpload';
import { WALL_GARDEN_EXEMPT_ATTR } from '../../hooks/useWallGarden';
import { AGGREGATE_INPUT_CONFIG, resultInputKindFor, subjectGradeKindFor, subjectGradeOptionsFor, subjectListFor } from '../../eligibility/resultInputKind';

const WALL_GARDEN_EXEMPT_PROPS = { [WALL_GARDEN_EXEMPT_ATTR]: 'true' };

const SAMPLE_VALUE: Record<AggregateResultKind, string> = {
  cgpa: 'e.g. 3.75',
  points: 'e.g. 38',
  atar: 'e.g. 92.5',
  percent: 'e.g. 85',
  myp_points: 'e.g. 48',
};

interface Props {
  /** Graph node id of the qualification whose results are entered (e.g. 'spm'). */
  levelId: string;
  /** Short name shown in the title, e.g. "SPM" or "Foundation". */
  qualificationName: string;
  onClose: () => void;
  /** The card whose entry requirements these results answer: lets the sample list show what each sample would mean for it. */
  treeNodeId?: string;
  /** Called when Done is pressed, so the card knows its results are in (see graph/confirmedResults.ts). */
  onConfirmed?: () => void;
}

type Mode = 'choose' | 'actual' | 'sample';

/**
 * The "Enter My [xx] Results" box: choose a subject and grade, Add, and each result "crystallises" into a chip with an ✕
 * to redo it, while the next row of dropdowns is always ready below. Nothing reaches the entry-requirement checklist
 * outside until Done, and closing with the ✕ discards the changes.
 */
export function ResultsEntryModal({ levelId, qualificationName, treeNodeId, onClose, onConfirmed }: Props) {
  const [savedResults, setSavedResults] = useResultsForLevel(levelId);
  const [savedAggregate, setSavedAggregate] = useAggregateResultForLevel(levelId);
  const { source: savedSource, setSource } = useResultsSourceForLevel(levelId);
  const kind = resultInputKindFor(levelId);
  const aggregateKind: AggregateResultKind | null = kind === 'subjects' || kind === 'none' ? null : kind;
  const gradeKind = subjectGradeKindFor(levelId);
  const grades = subjectGradeOptionsFor(levelId);
  const subjects = subjectListFor(levelId);
  // A degree's (or Master's) own subjects are never read by anything, so only its overall score is asked for.
  const asksSubjects = kind !== 'none' && !levelId.startsWith('degree-') && !levelId.startsWith('master-');

  // With no card to judge a sample against (not opened from a card), only the actual-results form is offered.
  const canSample = treeNodeId !== undefined && kind !== 'none';
  const hasSaved = savedResults.length > 0 || savedAggregate !== undefined;
  // Whenever the box opens, the student is asked again how they want to fill it in, even with results already saved: choosing
  // never changes what is saved, only Done does.
  const [mode, setMode] = useState<Mode>(canSample ? 'choose' : 'actual');
  /** The finished sample, or null while either section of the sample list is still open. */
  const [pick, setPick] = useState<SamplePick | null>(null);
  /** Which kind of own results these are; Actual unless the student says they are from a trial or mock exam. */
  /** Which kind of own results these are. Never preselected: a student must say, and Done asks again if they have not. */
  const [resultType, setResultType] = useState<ResultType | null>(savedSource?.kind === 'actual' ? (savedSource.resultType ?? null) : null);
  const [showTypeReminder, setShowTypeReminder] = useState(false);
  const typeRef = useRef<HTMLDivElement | null>(null);
  const asksResultType = asksSubjects || aggregateKind !== null;
  const [rows, setRows] = useState<AcademicResult[]>(savedResults);
  const [aggregateDraft, setAggregateDraft] = useState(savedAggregate?.value.toString() ?? '');
  const available = useMemo(() => subjects.filter((s) => !rows.some((r) => r.subject === s)), [subjects, rows]);
  const [subject, setSubject] = useState(available[0] ?? '');
  const [grade, setGrade] = useState(gradeKind === 'percent' ? '' : grades[0]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const addRow = () => {
    if (!subject || !grade) return;
    const next = [...rows, { subject, grade }];
    setRows(next);
    setSubject(subjects.find((s) => !next.some((r) => r.subject === s)) ?? '');
    if (gradeKind === 'percent') setGrade('');
  };

  const removeRow = (name: string) => {
    const next = rows.filter((r) => r.subject !== name);
    setRows(next);
    setSubject(available.length === 0 || !available.includes(subject) ? (subjects.find((s) => !next.some((r) => r.subject === s)) ?? '') : subject);
  };

  /** Move between the two ways of filling in results. Sample numbers are never carried into the actual form, which starts from the student's own saved results. */
  const switchTo = (next: 'actual' | 'sample') => {
    const own = savedSource?.kind === 'sample';
    setRows(own ? [] : savedResults);
    setAggregateDraft(own ? '' : (savedAggregate?.value.toString() ?? ''));
    setSubject(subjects.find((s) => own || !savedResults.some((r) => r.subject === s)) ?? '');
    setPick(null);
    setMode(next);
  };

  const choosePick = (next: SamplePick | null) => {
    setPick(next);
    if (!next) return;
    setRows(next.sample.results);
    setAggregateDraft(next.sample.aggregate ? next.sample.aggregate.value.toString() : '');
  };

  const done = () => {
    if (mode === 'actual' && asksResultType && resultType === null) {
      setShowTypeReminder(true);
      typeRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      return;
    }
    setSavedResults(rows);
    if (aggregateKind) {
      const config = AGGREGATE_INPUT_CONFIG[aggregateKind];
      const value = parseFloat(aggregateDraft);
      if (aggregateDraft.trim() === '') setSavedAggregate(undefined);
      else if (!Number.isNaN(value)) setSavedAggregate({ kind: aggregateKind, value: Math.min(config.max, Math.max(config.min, value)) });
    }
    // Which kind of results these are, set after the numbers so it wins: a picked sample stays a sample; the actual form is the student's own.
    if (mode === 'sample' && pick) setSource(pick.source);
    else if (mode === 'actual') setSource(resultType ? { kind: 'actual', resultType } : { kind: 'actual' });
    onConfirmed?.();
    onClose();
  };

  const aggregateConfig = aggregateKind ? AGGREGATE_INPUT_CONFIG[aggregateKind] : null;

  return createPortal(
    <div className="modal-overlay results-entry-overlay" onClick={(e) => { e.stopPropagation(); onClose(); }} {...WALL_GARDEN_EXEMPT_PROPS}>
      <div className="modal-surface results-entry" role="dialog" aria-label={`Enter My ${qualificationName} Results`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-surface__header">
          <span className="modal-surface__title">Enter My {qualificationName} Results</span>
          <button type="button" className="modal-surface__close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="modal-surface__body results-entry__body">
          {mode === 'choose' && (
            <div className="results-choice">
              <p className="results-entry__instruction">How would you like to fill in your {qualificationName} results?</p>
              <button type="button" className="results-choice__card" onClick={() => switchTo('actual')}>
                <span className="results-choice__icon" aria-hidden="true">📝</span>
                <span className="results-choice__text">
                  <strong>I have my results</strong>
                  <small>Enter your actual subjects and grades.</small>
                  {hasSaved && savedSource?.kind !== 'sample' && <small className="results-choice__saved">✓ Currently saved</small>}
                </span>
              </button>
              <button type="button" className="results-choice__card results-choice__card--sample" onClick={() => switchTo('sample')}>
                <span className="results-choice__icon" aria-hidden="true">🧭</span>
                <span className="results-choice__text">
                  <strong>Pick a sample results</strong>
                  <small>Pick any sample results first, just to see your net fees. You can change them any time.</small>
                  {savedSource?.kind === 'sample' && <small className="results-choice__saved">✓ Currently saved: {savedSource.label}</small>}
                </span>
              </button>
            </div>
          )}

          {mode === 'sample' && treeNodeId && (
            <SampleResultsPicker levelId={levelId} treeNodeId={treeNodeId} savedPresetId={savedSource?.kind === 'sample' ? savedSource.presetId : null} onPick={choosePick} />
          )}

          {mode === 'actual' && (
            <>
          <p className="results-entry__instruction">Choose subjects and enter your academic results.</p>

          {aggregateKind && aggregateConfig && (
            <label className="results-entry__aggregate">
              {aggregateConfig.label}
              <input
                type="number"
                min={aggregateConfig.min}
                max={aggregateConfig.max}
                step={aggregateConfig.step}
                value={aggregateDraft}
                onChange={(e) => setAggregateDraft(e.target.value)}
                placeholder={SAMPLE_VALUE[aggregateKind]}
                className="results-editor__aggregate-input"
              />
            </label>
          )}

          {asksSubjects && (
            <>
              {rows.length > 0 && (
                <ul className="results-entry__chips">
                  {rows.map((r) => (
                    <li key={r.subject} className="results-entry__chip">
                      <span>
                        {r.subject}: <strong>{r.grade}{gradeKind === 'percent' ? '%' : ''}</strong>
                      </span>
                      <button type="button" onClick={() => removeRow(r.subject)} aria-label={`Remove ${r.subject}`} title="Remove and re-enter">
                        ✕
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {/* The next row of dropdowns is always there; leave it as it is, or add another subject. */}
              {available.length > 0 && (
                <div className="results-editor__input-row">
                  <select value={subject} onChange={(e) => setSubject(e.target.value)} className="results-editor__subject-select" aria-label="Subject">
                    {available.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  {gradeKind === 'percent' ? (
                    <input type="number" min={0} max={100} step={0.1} value={grade} onChange={(e) => setGrade(e.target.value)} placeholder="e.g. 78" className="results-editor__grade-select" aria-label="Grade" />
                  ) : (
                    <select value={grade} onChange={(e) => setGrade(e.target.value)} className="results-editor__grade-select" aria-label="Grade">
                      {grades.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  )}
                  <button type="button" onClick={addRow} className="results-editor__add-btn">
                    Add
                  </button>
                </div>
              )}
            </>
          )}

              {asksResultType ? (
                <div className={`results-type${showTypeReminder && resultType === null ? ' results-type--missing' : ''}`} ref={typeRef}>
                  <span className="results-type__label" id="results-type-label">Results Type <span aria-hidden="true">*</span></span>
                  <div className="results-type__options" role="radiogroup" aria-labelledby="results-type-label" aria-required="true">
                    {(['actual', 'trial', 'mock'] as const).map((type) => (
                      <button key={type} type="button" role="radio" aria-checked={resultType === type} className={`results-type__option${resultType === type ? ' results-type__option--active' : ''}`} onClick={() => { setResultType(type); setShowTypeReminder(false); }}>
                        <span className="results-type__dot" aria-hidden="true" />
                        {RESULT_TYPE_LABEL[type]}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
              <TranscriptUpload levelId={levelId} qualificationName={qualificationName} />
            </>
          )}
        </div>
        <div className="modal-surface__footer results-entry__footer">
          {mode === 'actual' && showTypeReminder && resultType === null && (
            <p className="results-entry__reminder" role="alert">
              Please choose a Results Type (Actual, Trial or Mock) before you press Done.
            </p>
          )}
          {mode === 'sample' && (
            <button type="button" className="results-entry__back" onClick={() => switchTo('actual')}>
              Enter Detailed Results
            </button>
          )}
          {mode === 'actual' && canSample && (
            <button type="button" className="results-entry__back" onClick={() => switchTo('sample')}>
              No results yet? Pick sample results
            </button>
          )}
          {mode !== 'choose' && (
            <button type="button" className="results-entry__done" onClick={done} disabled={mode === 'sample' && !pick}>
              Done
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
