import { useEffect, useMemo, useRef, useState } from 'react';
import { useWallGarden } from '../../hooks/useWallGarden';
import { ModalDoneFooter } from '../layout/ModalDoneFooter';
import { ApplyPartnerBanner } from '../layout/ApplyPartnerBanner';
import { PathwayLogo } from '../recommend/PathwayCard';
import { useWorkingPathway } from '../../graph/store';
import { resultsBehind } from '../../graph/sampleFlag';
import { RESULT_TYPE_LABEL } from '../../types/eligibility';
import { useGraphIndex } from '../../hooks/useGraphState';
import { useLeveledResults } from '../../hooks/useEligibility';
import { TranscriptUpload } from '../panels/TranscriptUpload';

export interface ReadyToApplyStage {
  treeNodeId: string;
  label: string;
  /** null when this stage offers university/course choices but none has been picked yet — shown
   * in the list (not filtered out) so the student can see what's blocking it, but its checkbox is
   * disabled until a choice is made (see `needsDecision`). */
  universityName: string | null;
  applied: boolean;
  /** True when this stage offers a university/course choice but none has been made yet — per
   * explicit user request, such a stage still shows up in the list (rather than silently
   * disappearing, which previously made the whole list look empty whenever nothing had been
   * chosen yet) but can't be ticked until the student picks one. */
  needsDecision: boolean;
  /** The pathway this stage belongs to ("Pathway 1"...). When set, the list is grouped under one header per pathway. */
  pathwayName?: string;
}

interface ReadyToApplyModalProps {
  stages: ReadyToApplyStage[];
  onSubmit: (treeNodeIds: string[]) => void;
  onClose: () => void;
}

/**
 * "Ready To Apply"'s checklist — one checkbox per stage that offers a university/course choice
 * (so a Foundation + Degree pathway gets two separate checkboxes, since a student may only be
 * ready to apply for the Foundation stage right now, per explicit user request). A stage that
 * hasn't had its university/course chosen yet still appears (see ReadyToApplyStage.needsDecision)
 * but is shown disabled with a note, instead of being silently filtered out. Submitting writes the
 * checked state back onto each stage's own tree node (`appliedForApplication`) — that's what the
 * "Your Progress" bar's Apply step counts, tree-wide, in progressSummary.ts's computeApplySummary.
 * Two stages sharing the same university (e.g. a 3+0 continuation) still get separate checkboxes;
 * computeApplySummary is the one that dedupes universities, not this list.
 */
export function ReadyToApplyModal({ stages, onSubmit, onClose }: ReadyToApplyModalProps) {
  // One course is applied for at a time. Courses applied for earlier stay applied (shown locked), and a new choice is added to them.
  const alreadyApplied = stages.filter((s) => s.applied).map((s) => s.treeNodeId);
  const [chosen, setChosen] = useState<string | null>(null);

  // Stages come in pathway order, so each pathway's stages are already together: one group (and header) per pathway.
  const groups: { name: string | undefined; stages: ReadyToApplyStage[] }[] = [];
  for (const stage of stages) {
    const last = groups[groups.length - 1];
    if (last && last.name === stage.pathwayName) last.stages.push(stage);
    else groups.push({ name: stage.pathwayName, stages: [stage] });
  }

  const anyChecked = chosen !== null;

  // The qualifications behind each course, each marked as the student's own results or a sample: a Foundation can rest on actual SPM
  // while the degree after it rests on a sample, so they are told apart per course and never merged.
  const pathway = useWorkingPathway();
  const index = useGraphIndex();
  const { resultsByLevel, aggregateResultsByLevel, resultsSourceByLevel, transcriptsByLevel } = useLeveledResults();
  const behindByStage = useMemo(
    () => new Map(stages.map((s) => [s.treeNodeId, resultsBehind(pathway, s.treeNodeId, resultsByLevel, aggregateResultsByLevel, resultsSourceByLevel, transcriptsByLevel)])),
    [stages, pathway, resultsByLevel, aggregateResultsByLevel, resultsSourceByLevel, transcriptsByLevel],
  );
  const chosenBehind = chosen ? (behindByStage.get(chosen) ?? []) : [];
  const chosenHasSample = chosenBehind.some((l) => l.isSample);
  const levelName = (levelId: string) => index.graph.nodes[levelId]?.name ?? levelId;

  const { requireAccount, accountCreated, promptOpen } = useWallGarden();
  // Set when Submit was pressed before the student had an account: the create-account box opens, and the application goes through
  // as soon as the account exists, so nothing has to be ticked or pressed again.
  const submitAfterAccount = useRef(false);

  const send = () => {
    onSubmit(chosen ? [...alreadyApplied, chosen] : alreadyApplied);
    onClose();
  };
  // Kept in a ref so the effect below always runs the latest ticks.
  const sendRef = useRef(send);
  sendRef.current = send;

  useEffect(() => {
    if (!submitAfterAccount.current) return;
    if (accountCreated) {
      submitAfterAccount.current = false;
      sendRef.current();
    } else if (!promptOpen) {
      // The box was closed without creating an account: nothing is sent, and a later sign-up elsewhere must not submit this.
      submitAfterAccount.current = false;
    }
  }, [accountCreated, promptOpen]);

  const submit = () => {
    if (!requireAccount('apply')) {
      submitAfterAccount.current = true;
      return;
    }
    send();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-surface ready-to-apply-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-surface__header ready-to-apply-modal__header">
          <span className="modal-surface__title">🎓 Ready To Apply</span>
          <button type="button" className="modal-surface__close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="modal-surface__body">
          <p className="detail-panel__hint">Choose the one university course you're ready to submit an application for</p>
          <ApplyPartnerBanner />
          {stages.length === 0 ? (
            <p className="ready-to-apply-modal__empty">
              Nothing to apply for yet — add a university or course stage to this pathway first.
            </p>
          ) : (
            groups.map((group) => (
              <section key={group.name ?? 'all'} className="ready-to-apply-modal__group">
                {group.name && <h3 className="ready-to-apply-modal__pathway">{group.name}</h3>}
                <ul className="ready-to-apply-modal__list">
                  {group.stages.map((stage) => (
                    <li key={stage.treeNodeId}>
                      <label
                        className={`ready-to-apply-modal__option${stage.needsDecision ? ' ready-to-apply-modal__option--disabled' : ''}`}
                      >
                        <input
                          type="radio"
                          name="ready-to-apply-course"
                          className="ready-to-apply-modal__radio"
                          checked={stage.applied || chosen === stage.treeNodeId}
                          disabled={stage.needsDecision || stage.applied}
                          onChange={() => setChosen(stage.treeNodeId)}
                        />
                        <PathwayLogo name={stage.needsDecision ? null : stage.universityName} size="md" />
                        <span className="ready-to-apply-modal__text">
                          <strong>{stage.label}</strong>
                          {stage.needsDecision ? (
                            <span className="ready-to-apply-modal__university ready-to-apply-modal__university--missing">
                              Choose a university or course first
                            </span>
                          ) : (
                            <span className="ready-to-apply-modal__university">
                              {stage.universityName}
                              {stage.applied ? (
                                <>
                                  {' '}
                                  <span className="sample-badge sample-badge--done">Already applied</span>
                                </>
                              ) : (
                                (behindByStage.get(stage.treeNodeId) ?? []).some((l) => l.isSample) && (
                                  <>
                                    {' '}
                                    <span className="sample-badge" title="This course's eligibility and scholarship use sample results">Sample results</span>
                                  </>
                                )
                              )}
                            </span>
                          )}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
          {chosen && chosenBehind.length > 0 && (
            <div className={`ready-to-apply-modal__transcripts${chosenHasSample ? ' ready-to-apply-modal__sample-warning' : ''}`} role={chosenHasSample ? 'alert' : undefined}>
              {chosenHasSample ? (
                <p>
                  <strong>Part of this application uses sample results.</strong> Please upload your actual results transcript so a counsellor can check your eligibility. You can still submit without it.
                </p>
              ) : (
                <p>
                  <strong>Upload your results transcript.</strong> Optional, but it helps a counsellor check your eligibility.
                </p>
              )}
              {chosenBehind.map((l) => (
                <div key={l.levelId} className="ready-to-apply-modal__transcript-row">
                  <p className="ready-to-apply-modal__transcript-title">
                    {levelName(l.levelId)}: <span className={l.isSample ? 'sample-badge' : 'ready-to-apply-modal__actual-tag'}>{l.isSample ? `Sample results (${l.label})` : l.resultType && l.resultType !== 'actual' ? `${RESULT_TYPE_LABEL[l.resultType]} results` : 'Your own results'}</span>
                  </p>
                  <TranscriptUpload levelId={l.levelId} qualificationName={levelName(l.levelId)} />
                </div>
              ))}
              {chosenBehind.every((l) => l.hasTranscript) && <p className="ready-to-apply-modal__sample-ok">Transcript attached. A counsellor will check it against your results.</p>}
            </div>
          )}
          <button type="button" className="ready-to-apply-modal__submit" disabled={!anyChecked} onClick={submit}>
            Submit
          </button>
          <p className="ready-to-apply-modal__note">Once you submit, our counsellors will contact and assist you!</p>
        </div>
      <ModalDoneFooter onClose={onClose} />
</div>
    </div>
  );
}
