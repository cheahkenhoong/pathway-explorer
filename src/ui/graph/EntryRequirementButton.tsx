import { SampleResultsNote } from '../panels/SampleResultsNote';
import { useSampleLevels } from '../../hooks/useSampleLevels';
import { useEffect, useRef, useState } from 'react';
import type { Edge, GraphNode } from '../../types/graph';
import type { EligibilityState } from '../../types/eligibility';
import type { Pathway } from '../../types/pathway';
import type { GraphIndex } from '../../graph/traversal';
import { RESULT_TYPE_LABEL } from '../../types/eligibility';
import { useEligibilityDescription, useEligibilityExplanation, useLeveledResults, useSecondaryPrerequisiteCheck } from '../../hooks/useEligibility';
import { nearestRealAncestor } from '../../graph/summary';
import { resultsConfirmedOn } from '../../graph/confirmedResults';
import { summarizeResults } from '../../graph/resultsSummary';
import { enterResultsLabel, shortQualificationName } from '../../graph/qualificationLabel';
import { resultsStepCounts } from '../../graph/cardSteps';
import { computeEffectiveProperties } from '../../graph/effectiveProperties';
import { ADMISSION_BLOCKING_CONDITIONS } from '../../eligibility/admissionConditions';
import { EligibilityGapList } from '../panels/EligibilityGapList';
import { SecondaryPrerequisiteCheck } from '../panels/SecondaryPrerequisiteCheck';
import { ResultsEntryModal } from '../panels/ResultsEntryModal';
import type { PathwayTreeNode } from '../../types/pathway';
import { resultInputKindFor } from '../../eligibility/resultInputKind';
import { OPEN_ENTRY_REQUIREMENT_EVENT, takeReturnAfterPopup } from './scrollToCard';
import { useSpotlightShine } from '../../hooks/useSpotlight';
import { ModalDoneFooter } from '../layout/ModalDoneFooter';

/** Independent duplicate of NodeCard.tsx's/CompareTable's own ELIGIBILITY_LABEL/badgeClass (see
 * this codebase's "independent literal copies over coupling" convention). */
const ELIGIBILITY_LABEL: Record<EligibilityState, string> = {
  ELIGIBLE: '✓ Eligible',
  CONDITIONALLY_ELIGIBLE: '~ Conditionally eligible',
  POTENTIAL: '~ Potentially eligible',
  INELIGIBLE: '✗ Not currently eligible',
  UNKNOWN: '? Requirements unknown',
};

function badgeClass(state: EligibilityState): string {
  return state.toLowerCase().replace(/_/g, '-');
}

type FillState = 'empty' | 'partial' | 'full';

/** Fill-completion state for the tile's background tint and N/M badge — 0 filled is always red,
 * even when a not-yet-complete group has some individual subject checks entered internally (per
 * explicit user request: 0/1, 0/2, 0/3 must read as "not fulfilled at all", not gold). Independent
 * duplicate of UniversitiesCoursesButton.tsx's / FeesScholarshipsButton.tsx's own identical
 * fillState — see this codebase's "independent literal copies over coupling" convention. */
function fillState(filled: number, total: number): FillState {
  if (filled <= 0) return 'empty';
  if (filled >= total) return 'full';
  return 'partial';
}

/** Independent duplicate of DetailPanel's own (now-deleted) TRANSFER_ORIGIN_LABEL/
 * TRANSFER_COST_BASIS_NOTE — distinct from ELIGIBILITY_LABEL on purpose, since a synthesized
 * transfer node is never eligibility-gated (see graph/summary.ts's nearestRealAncestor), so this
 * communicates admission/cost CONFIDENCE instead of an academic verdict. */
const TRANSFER_ORIGIN_LABEL: Record<'official' | 'custom', string> = {
  official: '🎓 Official twinning arrangement',
  custom: '~ Not confirmed — subject to counsellor review',
};
const TRANSFER_COST_BASIS_NOTE: Record<'real-rate' | 'package-fallback', string | null> = {
  'real-rate': null,
  'package-fallback':
    "This is one package price. We've split it evenly by year — not the real local/UK breakdown.",
};

interface EntryRequirementButtonProps {
  treeNodeId: string;
  pathway: Pathway;
  index: GraphIndex;
  graphNode: GraphNode;
  edge: Edge | undefined;
  eligibility: EligibilityState | null;
  treeNode: PathwayTreeNode;
  /** Step 2 done (Done pressed in the results box): this card's saved results now count. */
  onConfirmResults: () => void;
}

/**
 * Floating pill below the Programme Card showing this node's entry-requirement status (grey =
 * unknown, red = ineligible, green = eligible/conditionally eligible) — click opens a popup with
 * a results editor for the *prior* qualification (nearestRealAncestor) FIRST, then the full
 * checklist for entering THIS node right below it. Results lead (not the checklist) per explicit
 * user request — putting the thing the student needs to actually DO at the top draws them
 * straight into filling it in, with the checklist right underneath updating live as they go,
 * rather than making them scroll past a requirements list first. Keeps the "what do I need" and
 * "here's what I've got" in one place instead of splitting them across two cards. Never rendered
 * on the root/starting-point card: there's no ancestor to check against there, and the root's own
 * results are entered one card down instead (on whichever card comes right after it).
 */
export function EntryRequirementButton({ treeNodeId, pathway, index, graphNode, edge, eligibility, onConfirmResults }: EntryRequirementButtonProps) {
  const [open, setOpen] = useState(false);
  const [entryOpen, setEntryOpen] = useState(false);
  // Set when the Cost Summary opened this box: closing it brings the Cost Summary back (see scrollToCard.ts).
  const returnAfterClose = useRef<(() => void) | null>(null);
  const closeBox = () => {
    setOpen(false);
    const returnTo = returnAfterClose.current;
    returnAfterClose.current = null;
    returnTo?.();
  };
  const eligibilityDescription = useEligibilityDescription(treeNodeId);
  const eligibilityExplanation = useEligibilityExplanation(treeNodeId);
  const secondaryPrerequisite = useSecondaryPrerequisiteCheck(treeNodeId);
  // "Courses & Scholarships Qualified" in the Your Progress dropdown points here — called
  // unconditionally, before this component's own isRoot/!ancestor early return below, so every
  // instance that DOES render subscribes and shines together (Rules of Hooks: this must run every
  // render regardless of what the early return decides).
  const spotlightShining = useSpotlightShine('entry-requirements');
  const { resultsByLevel, aggregateResultsByLevel, resultsSourceByLevel } = useLeveledResults();
  const sampleLevels = useSampleLevels(treeNodeId);

  // Lets another button on THIS SAME card (see FeesScholarshipsButton.tsx's "fill in your X
  // results" link) open this popup remotely — each button only owns its own open/closed state, so
  // this is how a sibling button's click reaches in here.
  useEffect(() => {
    const handleOpenRequest = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== treeNodeId) return;
      returnAfterClose.current = takeReturnAfterPopup();
      setOpen(true);
    };
    window.addEventListener(OPEN_ENTRY_REQUIREMENT_EVENT, handleOpenRequest);
    return () => window.removeEventListener(OPEN_ENTRY_REQUIREMENT_EVENT, handleOpenRequest);
  }, [treeNodeId]);

  const isRoot = treeNodeId === pathway.rootId;
  const ancestor = isRoot ? null : nearestRealAncestor(pathway, treeNodeId);
  if (isRoot || !ancestor) return null;
  const ancestorGraphNode = index.graph.nodes[ancestor.graphNodeId];
  // Confirmed on this card, or on the starting card when the qualification before this one is the starting programme.
  const confirmedHere = resultsConfirmedOn(pathway, treeNodeId);

  const exemptMonths = edge?.advancedStandingMonths ?? 0;
  const { advancedStandingNote } = computeEffectiveProperties(graphNode, exemptMonths);
  // Step 1 of the 3-button sequence (see UniversitiesCoursesButton/FeesScholarshipsButton for
  // steps 2/3), and always open: enter the results of the qualification that comes BEFORE this card ("Enter SPM Results" on the
  // card after SPM, "Enter Diploma Results" on the card after a Diploma). The popup also shows this card's
  // requirement checklist, but the action asked of the student is entering those results.
  const buttonLabel = enterResultsLabel(ancestor.graphNodeId, ancestorGraphNode);

  // One item per QUALIFICATION checked (SPM, A-Level, a flat CGPA, ...), not per individual
  // subject/subrule — see groupedRequirementCounts' own doc comment. Falls back to a single item
  // when this node has no itemized checks at all (e.g. the simple pre-U BM/Sejarah gate — see
  // useEligibilityExplanation's own doc comment).
  const savedResultCount = resultsByLevel[ancestor.graphNodeId]?.length ?? 0;
  const savedAggregate = aggregateResultsByLevel[ancestor.graphNodeId];
  const hasSavedResults = savedResultCount > 0 || Boolean(savedAggregate);
  const requirementCounts = resultsStepCounts(eligibilityExplanation, eligibility, confirmedHere && hasSavedResults);
  const requirementFillState = fillState(requirementCounts.filled, requirementCounts.total);
  // Saved grades only count once confirmed on this card; before that, say they are waiting to be confirmed.
  const sampleHere = sampleLevels.find((l) => l.levelId === ancestor.graphNodeId);
  // Once confirmed, the button says what was entered ("5A 2B", "CGPA 3.50") instead of just that something was.
  const resultsSummary =
    confirmedHere && hasSavedResults ? summarizeResults(ancestor.graphNodeId, resultsByLevel[ancestor.graphNodeId], savedAggregate) : null;
  const sourceHere = resultsSourceByLevel[ancestor.graphNodeId];
  const ownResultType = sourceHere?.kind === 'actual' ? sourceHere.resultType : undefined;
  const resultsEntered = !hasSavedResults
    ? null
    : confirmedHere
      ? savedResultCount > 0
        ? `${savedResultCount} subject${savedResultCount === 1 ? '' : 's'} entered`
        : 'Overall result entered'
      : 'Saved results found. Open the box, check them and press Done to use them.';

  return (
    <div className="card-popup-button">
      <button
        type="button"
        className={`card-popup-button__trigger card-popup-button__trigger--${requirementFillState}${spotlightShining ? ' spotlight-shine' : ''}`}
        onClick={() => setOpen(true)}
      >
        <span className="card-popup-button__label">
          <span>{buttonLabel}</span>
          {resultsSummary && (
            <span className="card-popup-button__summary">
              {resultsSummary}
              {sampleHere ? ' (sample)' : ''}
            </span>
          )}
        </span>
        <span className={`card-popup-button__status card-popup-button__status--${requirementFillState}`} aria-hidden="true">
          {requirementCounts.filled}/{requirementCounts.total}
        </span>
      </button>
      {entryOpen && (
        <ResultsEntryModal levelId={ancestor.graphNodeId} qualificationName={shortQualificationName(ancestor.graphNodeId, ancestorGraphNode)} treeNodeId={treeNodeId} onClose={() => setEntryOpen(false)} onConfirmed={onConfirmResults} />
      )}
      {open && (
        <div className="modal-overlay" onClick={closeBox}>
          <div className="modal-surface entry-requirement-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-surface__header">
              <span className="modal-surface__title">{buttonLabel}</span>
              <button type="button" className="modal-surface__close" onClick={closeBox} aria-label="Close">
                ✕
              </button>
            </div>
            <div className="modal-surface__body">
              <div className="detail-panel__hint detail-panel__hint--callout entry-results-intro">
                <p className="entry-results-intro__lead">
                  Fill in your <strong>{shortQualificationName(ancestor.graphNodeId, ancestorGraphNode)}</strong> results below to
                </p>
                <ul>
                  <li>
                    Check if you meet <strong>Entry Requirements</strong>.
                  </li>
                  <li>
                    Find your <strong>Merit Scholarship</strong> in step 3, once you have chosen a university (each one has its own scheme).
                  </li>
                </ul>
              </div>
              {resultInputKindFor(ancestor.graphNodeId) !== 'none' && (
                <div className="results-cta">
                  <button type="button" className="results-cta__button" onClick={() => setEntryOpen(true)}>
                    Enter My {shortQualificationName(ancestor.graphNodeId, ancestorGraphNode)} Results
                  </button>
                  {resultsEntered && (
                    <p className="results-cta__status">
                      ✓ {resultsEntered}
                      {sampleHere && confirmedHere && (
                        <>
                          {' '}
                          <span className="sample-badge" title="These are sample results, not your own">Sample: {sampleHere.label}</span>
                        </>
                      )}
                      {ownResultType && ownResultType !== 'actual' && (
                        <>
                          {' '}
                          <span className="sample-badge sample-badge--type">{RESULT_TYPE_LABEL[ownResultType]} results</span>
                        </>
                      )}
                    </p>
                  )}
                </div>
              )}
              {graphNode.transferMeta && (
                <div className="transfer-note">
                  <span className={`transfer-badge transfer-badge--${graphNode.transferMeta.origin}`}>
                    {TRANSFER_ORIGIN_LABEL[graphNode.transferMeta.origin]}
                  </span>
                  {TRANSFER_COST_BASIS_NOTE[graphNode.transferMeta.costBasis] && (
                    <p className="transfer-note__text">{TRANSFER_COST_BASIS_NOTE[graphNode.transferMeta.costBasis]}</p>
                  )}
                  {graphNode.transferMeta.warning && <p className="transfer-note__warning">⚠ {graphNode.transferMeta.warning}</p>}
                </div>
              )}
              {advancedStandingNote && <p className="detail-panel__advanced-standing-note">🎓 {advancedStandingNote}</p>}
              <SampleResultsNote treeNodeId={treeNodeId} />
              {eligibility && <h4 className="entry-popup-heading">Entry Requirements</h4>}
              {eligibility && (
                <div className="detail-panel__eligibility">
                  <div className={`eligibility-badge eligibility-badge--${badgeClass(eligibility)}`}>
                    {ELIGIBILITY_LABEL[eligibility]}
                  </div>
                  {/* The checklist below is the requirement. The long indicative sentence only appears when there is no
                    * checklist to show, so a card never has a verdict with no reason at all. */}
                  {eligibilityDescription && !eligibilityExplanation && <p className="detail-panel__eligibility-note">{eligibilityDescription}</p>}
                  {eligibility === 'CONDITIONALLY_ELIGIBLE' && graphNode.field && ADMISSION_BLOCKING_CONDITIONS[graphNode.field] && (
                    <div>
                      <p className="detail-panel__eligibility-note">
                        Academic requirements are met, but admission also depends on:
                      </p>
                      <ul className="eligibility-gap-list">
                        {ADMISSION_BLOCKING_CONDITIONS[graphNode.field].map((condition) => (
                          <li key={condition} className="eligibility-gap-list__item eligibility-gap-list__item--missing">
                            ○ {condition}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {eligibilityExplanation && <EligibilityGapList checks={eligibilityExplanation.checks} />}
                </div>
              )}
              {secondaryPrerequisite && <SecondaryPrerequisiteCheck info={secondaryPrerequisite} />}
            </div>
          <ModalDoneFooter onClose={closeBox} />
</div>
        </div>
      )}
    </div>
  );
}
