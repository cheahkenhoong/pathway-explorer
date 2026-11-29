import { useState } from 'react';
import type { GraphNode } from '../../types/graph';
import type { PathwayTreeNode } from '../../types/pathway';
import { enterResultsLabel, shortQualificationName } from '../../graph/qualificationLabel';
import { resultInputKindFor } from '../../eligibility/resultInputKind';
import { useLeveledResults } from '../../hooks/useEligibility';
import { ResultsEntryModal } from '../panels/ResultsEntryModal';
import { summarizeResults } from '../../graph/resultsSummary';

/** A starting point that is a programme the student is already in (Foundation, Diploma, Degree, Master's), not a school
 * qualification. Its fees are already settled, so its card only asks for its results and where they study. */
export function isProgrammeStart(graphNode: Pick<GraphNode, 'id'> | undefined): boolean {
  // By id, not by type: a Foundation or Diploma node is typed 'qualification' like SPM.
  return Boolean(graphNode && /^(foundation|diploma|degree|master)-/.test(graphNode.id));
}

/**
 * Step 1 on such a starting card: "1. Enter Diploma Results" (or Degree, ...). The results are the starting programme's own, and
 * they are what every next stage's entry requirements are checked against, so pressing Done here also counts as confirming them
 * on the next stage's card (see graph/confirmedResults.ts). Only the student's actual results are asked for: the sample picker
 * judges a sample against a card's scholarships, and a starting card has none.
 */
export function StartingResultsButton({ treeNode, graphNode, onConfirm }: { treeNode: PathwayTreeNode; graphNode: GraphNode; onConfirm: () => void }) {
  const [open, setOpen] = useState(false);
  const { resultsByLevel, aggregateResultsByLevel } = useLeveledResults();
  if (resultInputKindFor(graphNode.id) === 'none') return null;
  const hasSaved = (resultsByLevel[graphNode.id]?.length ?? 0) > 0 || aggregateResultsByLevel[graphNode.id] !== undefined;
  const done = treeNode.resultsConfirmed === true && hasSaved;
  const state = done ? 'full' : 'empty';
  const summary = done ? summarizeResults(graphNode.id, resultsByLevel[graphNode.id], aggregateResultsByLevel[graphNode.id]) : null;
  return (
    <div className="card-popup-button">
      <button
        type="button"
        className={`card-popup-button__trigger card-popup-button__trigger--${state}`}
        onClick={() => setOpen(true)}
        title="Your results decide which next stages you can enter"
      >
        <span className="card-popup-button__label">
          <span>{enterResultsLabel(graphNode.id, graphNode)}</span>
          {summary && <span className="card-popup-button__summary">{summary}</span>}
        </span>
        <span className={`card-popup-button__status card-popup-button__status--${state}`} aria-hidden="true">
          {done ? 1 : 0}/1
        </span>
      </button>
      {open && (
        <ResultsEntryModal
          levelId={graphNode.id}
          qualificationName={shortQualificationName(graphNode.id, graphNode)}
          onClose={() => setOpen(false)}
          onConfirmed={onConfirm}
        />
      )}
    </div>
  );
}
