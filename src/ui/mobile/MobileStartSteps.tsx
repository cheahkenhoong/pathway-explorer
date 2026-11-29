import type { GraphIndex } from '../../graph/traversal';
import type { PathwayActions } from '../../hooks/useGraphState';
import type { Pathway } from '../../types/pathway';
import { shortQualificationName } from '../../graph/qualificationLabel';
import { resultInputKindFor } from '../../eligibility/resultInputKind';
import { useLeveledResults } from '../../hooks/useEligibility';
import { StartingResultsButton, isProgrammeStart } from '../graph/StartingResultsButton';
import { UniversitiesCoursesButton } from '../graph/UniversitiesCoursesButton';
import { useStageCardData } from '../graph/useStageCardData';
import { summarizeResults } from '../../graph/resultsSummary';

const TICK = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7" />
  </svg>
);
const CHEVRON = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 5l7 7-7 7" />
  </svg>
);

/**
 * The starting card's two steps on mobile, when the starting point is a programme the student is already in (Diploma, Degree, ...):
 * enter its results (what every next stage is checked against) and choose the university they are at. No fees step: the student
 * is already there. The rows press the same real buttons the desktop card shows, kept out of sight here.
 */
export function MobileStartSteps({ pathway, index, actions }: { pathway: Pathway; index: GraphIndex; actions: PathwayActions }) {
  const rootId = pathway.rootId;
  const data = useStageCardData(rootId, pathway, index, actions);
  const { resultsByLevel, aggregateResultsByLevel } = useLeveledResults();
  if (!data || !isProgrammeStart(data.graphNode)) return null;
  const { treeNode, graphNode, institutions, exemptMonths, meritTier, ukAuScholarshipPercent, instantStudent, uniStepComplete, institutionName } = data;
  const name = shortQualificationName(graphNode.id, graphNode);
  const hasResultsStep = resultInputKindFor(graphNode.id) !== 'none';
  const hasSaved = (resultsByLevel[graphNode.id]?.length ?? 0) > 0 || aggregateResultsByLevel[graphNode.id] !== undefined;
  const resultsDone = treeNode.resultsConfirmed === true && hasSaved;

  const rows = [
    ...(hasResultsStep
      ? [
          {
            key: 'results',
            label: `Enter ${name} results`,
            sub: resultsDone
              ? (summarizeResults(graphNode.id, resultsByLevel[graphNode.id], aggregateResultsByLevel[graphNode.id]) ?? 'Results saved')
              : 'Decides which next stages you can enter',
            done: resultsDone,
          },
        ]
      : []),
    ...(institutions.length > 0
      ? [{ key: 'uni', label: 'Choose uni & course', sub: uniStepComplete ? (institutionName ?? 'Chosen') : "Where you're studying now", done: uniStepComplete }]
      : []),
  ];
  if (rows.length === 0) return null;

  const press = (key: string) => (e: React.MouseEvent<HTMLElement>) => {
    const host = e.currentTarget.closest('.m-start-steps')?.querySelector(`[data-start-step="${key}"] .card-popup-button__trigger`) as HTMLButtonElement | null;
    host?.click();
  };

  return (
    <div className="m-start-steps">
      <div className="m-steps">
        {rows.map((r, i) => (
          <button key={r.key} type="button" className={`m-step m-step--${r.done ? 'done' : 'current'}`} onClick={press(r.key)}>
            <span className="m-step__circle">{r.done ? TICK : i + 1}</span>
            <span className="m-step__text">
              <span className="m-step__label">{r.label}</span>
              <span className="m-step__sub">{r.sub}</span>
            </span>
            <span className="m-step__right">
              {r.done ? 'Done' : 'Start'}
              {CHEVRON}
            </span>
          </button>
        ))}
      </div>
      <div className="m-hidden-host" aria-hidden="true">
        <div data-start-step="results">
          <StartingResultsButton treeNode={treeNode} graphNode={graphNode} onConfirm={() => actions.confirmResults(rootId)} />
        </div>
        <div data-start-step="uni">
          <UniversitiesCoursesButton
            treeNodeId={rootId}
            actions={actions}
            treeNode={treeNode}
            graphNode={graphNode}
            institutions={institutions}
            creditTransferMonths={exemptMonths}
            meritTier={meritTier}
            ukAuScholarshipPercent={ukAuScholarshipPercent}
            instantStudent={instantStudent}
            locked={false}
            hideFees
          />
        </div>
      </div>
    </div>
  );
}
