import type { GraphIndex } from '../../graph/traversal';
import type { PathwayActions } from '../../hooks/useGraphState';
import type { Pathway } from '../../types/pathway';
import { shortQualificationName } from '../../graph/qualificationLabel';
import { rootInstitutionState } from '../../graph/rootInstitution';
import { openUniversitiesCoursesPopup } from './scrollToCard';
import { UniversitiesCoursesButton } from './UniversitiesCoursesButton';
import { useStageCardData } from './useStageCardData';

/**
 * Under the starting card, when the student starts from somewhere they study at an institution (A-Level, IB, a Foundation, a Diploma…):
 * instead of the three-step box, ONE question with two answers: pick the institution and course, or stay generic (no institution named).
 * Results and fees are not asked here: the next stage's own steps ask for results. UEC and STPM (school curricula) are never asked.
 * The real "Choose uni & course" picker is mounted out of sight and opened from the button, so it is the same pop-up as everywhere else.
 */
export function RootInstitutionPrompt({ pathway, index, actions, variant = 'desktop' }: { pathway: Pathway; index: GraphIndex; actions: PathwayActions; variant?: 'desktop' | 'mobile' }) {
  const rootId = pathway.rootId;
  const data = useStageCardData(rootId, pathway, index, actions);
  if (!data) return null;
  const { treeNode, graphNode, institutions, exemptMonths, meritTier, ukAuScholarshipPercent, instantStudent } = data;
  const state = rootInstitutionState(graphNode.id, institutions.length, treeNode);
  if (state === 'none') return null;
  // A non-breaking hyphen keeps "A-Level" on one line.
  const name = shortQualificationName(graphNode.id, graphNode).replace(/-/g, '\u2011');
  const open = () => openUniversitiesCoursesPopup(rootId);

  const picker = (
    <div className="root-prompt__host" aria-hidden="true">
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
  );
  // Once answered there is nothing to show: the card names the institution, and clicking the card opens the starting-point window, which has an "Institution" row to change it.
  if (state !== 'ask') return picker;

  return (
    <div className={`root-prompt root-prompt--ask root-prompt--${variant}`}>
      <p className="root-prompt__question">Where are you studying your {name}?</p>
      <div className="root-prompt__actions">
        <button type="button" className="root-prompt__choose" onClick={open}>
          Choose institution &amp; course
        </button>
        <button type="button" className="root-prompt__generic" onClick={() => actions.setInstitutionSkipped(rootId, true)}>
          Keep it generic
        </button>
      </div>
      <p className="root-prompt__hint">Generic means no institution or programme is named.</p>
      {picker}
    </div>
  );
}
