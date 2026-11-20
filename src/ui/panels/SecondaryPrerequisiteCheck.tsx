import { useState } from 'react';
import type { AcademicResult } from '../../types/eligibility';
import type { SpmFloor } from '../../engines/types';
import { checkMypFloor, checkSpmFloor } from '../../engines/eligibility';
import type { SecondaryPrerequisiteInfo } from '../../hooks/useEligibility';
import { useLeveledResults } from '../../hooks/useEligibility';
import { useGraphIndex } from '../../hooks/useGraphState';
import { SECONDARY_QUALIFICATION_IDS } from '../../eligibility/secondaryPrerequisite';
import { AggregateResultInput, SubjectResultsEditor } from './ResultsEditor';
import { EligibilityGapList } from './EligibilityGapList';

function floorSummary(floor: SpmFloor): string {
  const subjects = floor.subjects?.length ? ` incl. ${floor.subjects.join(', ')}` : '';
  const english = floor.english ? ' + English credit' : '';
  return `${floor.credits}${subjects}${english}`;
}

/** IB MYP is on its own per-subject 1-7 scale (checkMypFloor), everyone else on the shared
 * letter-grade scale (checkSpmFloor) — see engines/eligibility.ts. */
function checkFloorFor(qualificationId: string, results: AcademicResult[], floor: SpmFloor) {
  return qualificationId === 'ibmyp' ? checkMypFloor(results, floor) : checkSpmFloor(results, floor);
}

/**
 * A compound requirement tied to an *earlier* qualification than whatever immediately precedes
 * this degree node in the student's tree (e.g. Medicine's Foundation route still needs the SPM
 * 5B floor). When a secondary-qualification ancestor already exists in the tree, this shows a
 * read-only status referencing those already-entered results; otherwise (a pathway rooted past
 * secondary school, with nothing to reference) it offers an inline picker so the student can
 * declare which secondary qualification they hold and enter results for it directly.
 */
export function SecondaryPrerequisiteCheck({ info }: { info: SecondaryPrerequisiteInfo }) {
  const { resultsByLevel } = useLeveledResults();

  if (info.ancestorId) {
    const results = resultsByLevel[info.ancestorId] ?? [];
    const checks = checkFloorFor(info.ancestorId, results, info.floor);
    return (
      <div className="detail-panel__section secondary-prerequisite">
        <h3 className="detail-panel__section-title">Secondary qualification check</h3>
        <p className="detail-panel__hint">
          This programme also requires {floorSummary(info.floor)} — based on your {info.ancestorName ?? 'secondary'} results.
        </p>
        <EligibilityGapList checks={checks} />
      </div>
    );
  }

  return <EditableSecondaryPrerequisiteCheck floor={info.floor} />;
}

function EditableSecondaryPrerequisiteCheck({ floor }: { floor: SpmFloor }) {
  const { resultsByLevel, aggregateResultsByLevel } = useLeveledResults();
  const index = useGraphIndex();
  const [chosenId, setChosenId] = useState(
    () =>
      SECONDARY_QUALIFICATION_IDS.find(
        (id) => (resultsByLevel[id]?.length ?? 0) > 0 || aggregateResultsByLevel[id] !== undefined,
      ) ?? 'spm',
  );

  const results = resultsByLevel[chosenId] ?? [];
  const checks = checkFloorFor(chosenId, results, floor);
  const chosenName = index.graph.nodes[chosenId]?.name ?? chosenId;

  return (
    <div className="detail-panel__section secondary-prerequisite">
      <h3 className="detail-panel__section-title">Secondary qualification check</h3>
      <p className="detail-panel__hint">
        This programme also requires {floorSummary(floor)} from your secondary qualification — pick which one you hold and
        enter your results.
      </p>
      <div className="secondary-prerequisite__chips">
        {SECONDARY_QUALIFICATION_IDS.map((id) => (
          <button
            key={id}
            type="button"
            className={`secondary-prerequisite__chip${id === chosenId ? ' secondary-prerequisite__chip--active' : ''}`}
            onClick={() => setChosenId(id)}
          >
            {index.graph.nodes[id]?.name ?? id}
          </button>
        ))}
      </div>
      {chosenId === 'ibmyp' && <AggregateResultInput key={`${chosenId}-agg`} levelId={chosenId} kind="myp_points" />}
      <SubjectResultsEditor key={chosenId} levelId={chosenId} levelName={chosenName} bare />
      <EligibilityGapList checks={checks} />
    </div>
  );
}
