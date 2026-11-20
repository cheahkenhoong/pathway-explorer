import { useMemo } from 'react';
import type { GraphIndex } from '../../graph/traversal';
import type { Pathway } from '../../types/pathway';
import type { PathwayActions } from '../../hooks/useGraphState';
import { studentLifePathwayReadiness } from '../../myStudentLife/pathwayReadiness';
import { buildRealPathwayStages } from '../../myStudentLife/mapRealPathway';
import { assemblePathway } from '../../myStudentLife/atoms/assemblePathway';
import { accommodationForPathway } from '../../myStudentLife/accommodation/forPathway';
import { StudentLifeStory } from '../../myStudentLife/components/StudentLifeStory';

/**
 * The Life tab's content, shared by the pathway-wide "Uni, Course, Life" pop-up (CourseDetailsButton.tsx) and the single-card
 * University & Courses Information pop-up (ProgrammeInfoButton.tsx). The student-life story needs a university and course at every
 * stage from the starting card down to `treeNodeId` (`lifeReady`); it is only put together while the Life tab is on show.
 */
export function useStudentLife({
  open,
  tabIsLife,
  pathway,
  index,
  actions,
  treeNodeId,
}: {
  open: boolean;
  tabIsLife: boolean;
  pathway: Pathway;
  index: GraphIndex;
  actions: PathwayActions;
  treeNodeId: string;
}) {
  const lifeReady = open && studentLifePathwayReadiness(pathway, index, actions, treeNodeId);
  const story = useMemo(() => {
    if (!open || !tabIsLife || !lifeReady) return null;
    const mapped = buildRealPathwayStages(pathway, index, treeNodeId);
    if (!mapped) return null;
    const lastStage = mapped.stages[mapped.stages.length - 1];
    return {
      assembled: assemblePathway(mapped.stages, mapped.student),
      disciplineCode: lastStage && (lastStage.level === 'degree' || lastStage.level === 'diploma') ? lastStage.programmeCode : null,
      accommodation: accommodationForPathway(pathway, index, treeNodeId),
    };
  }, [open, tabIsLife, lifeReady, pathway, index, treeNodeId]);
  return { lifeReady, story };
}

export type StudentLifeData = ReturnType<typeof useStudentLife>;

/** The Life tab body: the story and accommodation when ready, else a short note on what is missing and a way back to University. */
export function StudentLifePane({ lifeReady, story, onBack }: StudentLifeData & { onBack: () => void }) {
  if (story) return <StudentLifeStory assembled={story.assembled} disciplineCode={story.disciplineCode} accommodation={story.accommodation} />;
  return (
    <div className="modal-surface__body course-details__life-locked">
      <span className="course-details__life-locked-icon" aria-hidden="true">
        🔒
      </span>
      {lifeReady ? (
        // Every stage is chosen, but this route has no student-life story yet (the story is built from the routes and universities it knows; see myStudentLife/mapRealPathway.ts).
        <p className="detail-panel__description">Student life stories aren&apos;t ready for this route yet. Try the University and Course tabs for now.</p>
      ) : (
        <p className="detail-panel__description">Choose a university and course for every stage to see your student life there, and where you could live.</p>
      )}
      <button type="button" className="course-details__step" onClick={onBack}>
        Go to University →
      </button>
    </div>
  );
}
