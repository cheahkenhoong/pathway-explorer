import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { GraphNode } from '../../types/graph';
import type { GraphIndex, StepOption } from '../../graph/traversal';
import type { Pathway, PathwayTreeNode } from '../../types/pathway';
import type { PathwayActions } from '../../hooks/useGraphState';
import { useWallGarden } from '../../hooks/useWallGarden';
import { OPEN_PROGRAMME_INFO_EVENT, openUniversitiesCoursesPopup } from './scrollToCard';
import { ModalDoneFooter } from '../layout/ModalDoneFooter';
import { ProgrammeInfoPanel } from './ProgrammeInfoPanel';
import { StudentLifePane, useStudentLife } from './StudentLifePane';

interface ProgrammeInfoButtonProps {
  treeNodeId: string;
  treeNode: PathwayTreeNode;
  graphNode: GraphNode;
  institutions: StepOption[];
  creditTransferMonths: number;
  /** Needed for the Life tab: the student-life story is told for the pathway from the starting card down to this card. */
  pathway: Pathway;
  index: GraphIndex;
  actions: PathwayActions;
}

type InfoTab = 'university' | 'programme' | 'life';

/**
 * The Programme & University Details pop-up of one card. It has no icon of its own any more: clicking the programme card
 * (once a university or course is chosen) asks it to open (see scrollToCard.ts's OPEN_PROGRAMME_INFO_EVENT). Always mounted
 * per card; renders nothing wherever "2. Choose Uni & Course" itself would (no institutions to choose from — e.g. the root card).
 * Once a university is chosen it has three tabs, University, Course and Life; the Life tab is the same student-life story as in
 * "Uni, Course, Life" (see StudentLifePane.tsx), needing a university and course at every stage and a (simulated) account.
 * See ProgrammeInfoPanel.tsx for what the University and Course tabs show at each stage.
 */
export function ProgrammeInfoButton({
  treeNodeId,
  treeNode,
  graphNode,
  institutions,
  creditTransferMonths,
  pathway,
  index,
  actions,
}: ProgrammeInfoButtonProps) {
  const { requireAccount } = useWallGarden();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<InfoTab>('university');
  const hasChosen = treeNode.selectedInstitutionId !== null || treeNode.customInstitutionName !== null;
  const life = useStudentLife({ open: open && hasChosen, tabIsLife: tab === 'life', pathway, index, actions, treeNodeId });

  // Clicking the programme card itself opens this same popup (see scrollToCard.ts's OPEN_PROGRAMME_INFO_EVENT).
  useEffect(() => {
    const handleOpenRequest = (event: Event) => {
      if ((event as CustomEvent<string>).detail === treeNodeId) {
        setTab('university');
        setOpen(true);
      }
    };
    window.addEventListener(OPEN_PROGRAMME_INFO_EVENT, handleOpenRequest);
    return () => window.removeEventListener(OPEN_PROGRAMME_INFO_EVENT, handleOpenRequest);
  }, [treeNodeId]);

  if (institutions.length === 0) return null;

  const close = () => setOpen(false);
  const chooseTab = (next: InfoTab) => {
    // Student Life is for account holders, as before: no account opens the sign-up prompt and the tab stays put.
    if (next === 'life' && life.lifeReady && !requireAccount('studentLife')) return;
    setTab(next);
  };
  const TABS: { id: InfoTab; icon: string; label: string }[] = [
    { id: 'university', icon: '🏫', label: 'University' },
    { id: 'programme', icon: '📖', label: 'Course' },
    { id: 'life', icon: life.lifeReady && (tab !== 'life' || life.story) ? '✨' : '🔒', label: 'Life' },
  ];
  const showingLife = hasChosen && tab === 'life';

  return (
    <>
      {open &&
        createPortal(
          <div className="modal-overlay" onClick={close}>
            <div
              className={`modal-surface programme-info-modal${showingLife && life.story ? ' course-details-modal course-details-modal--life' : ''}`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-surface__header">
                <span className="modal-surface__title">University &amp; Courses Information</span>
                <button type="button" className="modal-surface__close" onClick={close} aria-label="Close">
                  ✕
                </button>
              </div>
              {hasChosen && (
                <div className="programme-info-modal__tabs" role="tablist">
                  {TABS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={tab === t.id}
                      className={`programme-info-modal__tab${tab === t.id ? ' programme-info-modal__tab--active' : ''}`}
                      onClick={() => chooseTab(t.id)}
                    >
                      <span aria-hidden="true">{t.icon}</span> {t.label}
                    </button>
                  ))}
                </div>
              )}
              {showingLife ? (
                <StudentLifePane lifeReady={life.lifeReady} story={life.story} onBack={() => setTab('university')} />
              ) : (
                <ProgrammeInfoPanel
                  treeNode={treeNode}
                  graphNode={graphNode}
                  institutions={institutions}
                  creditTransferMonths={creditTransferMonths}
                  tab={hasChosen ? (tab === 'programme' ? 'programme' : 'university') : undefined}
                  onChooseUniAndCourse={() => {
                    close();
                    openUniversitiesCoursesPopup(treeNodeId);
                  }}
                />
              )}
              {!showingLife && <ModalDoneFooter onClose={close} />}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
