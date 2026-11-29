import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import type { GraphIndex } from '../../graph/traversal';
import type { Pathway } from '../../types/pathway';
import type { PathwayActions } from '../../hooks/useGraphState';
import { getAncestorChain } from '../../graph/summary';
import { stageTypeLabel } from '../../graph/buildSavedPathwaySnapshot';
import { useWallGarden } from '../../hooks/useWallGarden';
import { ModalDoneFooter } from '../layout/ModalDoneFooter';
import { ProgrammeInfoPanel } from './ProgrammeInfoPanel';
import { StudentLifePane, useStudentLife } from './StudentLifePane';
import { UniLogo } from '../media/UniLogo';
import { openUniversitiesCoursesPopup } from './scrollToCard';
import { DiscoverTitleIcon } from './DiscoverTitleIcon';

type InfoTab = 'university' | 'programme' | 'life';

/**
 * "Uni, Course, Life": everything about the end of a pathway in one pop-up, in three tabs.
 * - University and Course: a strip of numbered stage chips (one per stage, showing its type and university) picks the
 *   stage, and underneath is the same University / Course detail the ℹ️ above that card opens.
 * - Life: the whole pathway's student-life story, then its accommodation, as one run of slides (it used to be the
 *   separate My Student Life pop-up). It needs a university and course at every stage, and a (simulated) account, as
 *   before; without an account the sign-up prompt opens and the tab stays where it was.
 * Worked out afresh from the pathway each time it opens, so stages added, removed or re-picked show up straight away.
 */
export function CourseDetailsButton({ treeNodeId, pathway, index, actions }: { treeNodeId: string; pathway: Pathway; index: GraphIndex; actions: PathwayActions }) {
  const { requireAccount } = useWallGarden();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<InfoTab>('university');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const stages = useMemo(() => {
    if (!open) return [];
    return getAncestorChain(pathway, treeNodeId)
      .filter((n) => n.parentId !== null)
      .flatMap((treeNode) => {
        const graphNode = index.graph.nodes[treeNode.graphNodeId];
        if (!graphNode) return [];
        const edge = treeNode.edgeId ? index.graph.edges.find((e) => e.id === treeNode.edgeId) : undefined;

        // A transfer stage has no university picked on its own card: its university is the transfer's target, and its
        // priced offering (the part of the programme spent there) is the edge leading into it.
        if (treeNode.transfer) {
          const target = index.graph.nodes[treeNode.transfer.targetInstitutionId];
          if (!target || !edge) return [];
          return [
            {
              treeNode: { ...treeNode, selectedInstitutionId: target.id },
              graphNode: { ...graphNode, name: edge.offeringCourseName ?? graphNode.name },
              institutions: [{ node: target, edge }],
              creditTransferMonths: 0,
              universityName: target.name,
              isTransfer: true,
            },
          ];
        }

        const institutions = actions.institutionsFor(treeNode.id);
        if (institutions.length === 0) return [];
        const universityName = treeNode.customInstitutionName ?? (treeNode.selectedInstitutionId ? (index.graph.nodes[treeNode.selectedInstitutionId]?.name ?? null) : null);
        return [{ treeNode, graphNode, institutions, creditTransferMonths: edge?.advancedStandingMonths ?? 0, universityName, isTransfer: false }];
      });
  }, [open, pathway, index, treeNodeId, actions]);

  const { lifeReady, story } = useStudentLife({ open, tabIsLife: tab === 'life', pathway, index, actions, treeNodeId });

  const currentIndex = Math.max(0, stages.findIndex((s) => s.treeNode.id === selectedId));
  // Where the chosen university chip sits, so the tabs under it can point up at it.
  const chipsRef = useRef<HTMLDivElement>(null);
  const [notchX, setNotchX] = useState<number | null>(null);
  useLayoutEffect(() => {
    const row = chipsRef.current;
    if (!open || !row) return;
    const measure = () => {
      const chip = row.querySelector<HTMLElement>('[data-active="true"]');
      if (!chip) return setNotchX(null);
      const rowBox = row.getBoundingClientRect();
      const chipBox = chip.getBoundingClientRect();
      setNotchX(chipBox.left - rowBox.left + chipBox.width / 2);
    };
    measure();
    row.addEventListener('scroll', measure);
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    return () => {
      row.removeEventListener('scroll', measure);
      observer.disconnect();
    };
  }, [open, currentIndex, stages.length]);
  const current = stages[currentIndex];
  const close = () => setOpen(false);
  const go = (offset: number) => {
    const next = stages[currentIndex + offset];
    if (next) setSelectedId(next.treeNode.id);
  };
  const chooseTab = (next: InfoTab) => {
    // Student Life is for account holders, as before: no account opens the sign-up prompt and the tab stays put.
    if (next === 'life' && lifeReady && !requireAccount('studentLife')) return;
    setTab(next);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const TABS: { id: InfoTab; icon: string; label: string }[] = [
    { id: 'university', icon: '🏫', label: 'University' },
    { id: 'programme', icon: '📖', label: 'Course' },
    { id: 'life', icon: lifeReady && (tab !== 'life' || story) ? '✨' : '🔒', label: 'Life' },
  ];

  return (
    <div className="course-details-trigger">
      <button
        type="button"
        className="course-details-trigger__button"
        onClick={() => {
          setTab('university');
          setOpen(true);
        }}
      >
        <span className="trigger-badge trigger-badge--amber" aria-hidden="true">
          {/* A university building, the same icon as the mobile tile. */}
          <svg viewBox="0 0 24 24" className="trigger-badge__icon">
            <path d="M3 9.5L12 4l9 5.5M5 10v8M9.7 10v8M14.3 10v8M19 10v8M3 20.5h18" />
          </svg>
        </span>
        Uni, Course, Life
      </button>
      {open &&
        createPortal(
          <div className="modal-overlay" onClick={close}>
            <div
              className={`modal-surface programme-info-modal course-details-modal${tab === 'life' && story ? ' course-details-modal--life' : ''}`}
              role="dialog"
              aria-modal="true"
              aria-label="Uni, Course, Life"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-surface__header">
                <span className="modal-surface__title discover-title">
                  <DiscoverTitleIcon kind="info" />
                  Uni, Course, Life
                </span>
                <button type="button" className="modal-surface__close" onClick={close} aria-label="Close">
                  ✕
                </button>
              </div>

              {/* The universities on the pathway across the top; the chosen one opens into University, Course and Life. */}
              {stages.length > 0 && (
                <div className="course-details__stages" role="tablist" aria-label="Pathway stages" ref={chipsRef}>
                  {stages.map((stage, i) => (
                    <button
                      key={stage.treeNode.id}
                      type="button"
                      role="tab"
                      aria-selected={i === currentIndex}
                      className={`course-details__chip${i === currentIndex ? ' course-details__chip--active' : ''}${stage.universityName ? '' : ' course-details__chip--pending'}`}
                      onClick={() => setSelectedId(stage.treeNode.id)}
                      data-active={i === currentIndex ? 'true' : undefined}
                    >
                      <span className="course-details__chip-type">
                        {i + 1}. {stage.isTransfer ? 'Transfer' : stageTypeLabel(stage.graphNode)}
                      </span>
                      <span className="course-details__chip-uni">
                        <UniLogo name={stage.universityName} size="sm" />
                        <span className="course-details__chip-uni-name">{stage.universityName ?? 'Uni not chosen yet'}</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
              <div className="programme-info-modal__tabs course-details__tabs" role="tablist" aria-label={current?.universityName ?? 'Uni, Course, Life'} style={notchX !== null ? ({ '--notch-x': `${notchX}px` } as CSSProperties) : undefined}>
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

              {tab === 'life' ? (
                <StudentLifePane lifeReady={lifeReady} story={story} onBack={() => setTab('university')} />
              ) : stages.length === 0 || !current ? (
                <div className="modal-surface__body">
                  <p className="detail-panel__description">Add a programme to this pathway to see its course and university details.</p>
                </div>
              ) : (
                <ProgrammeInfoPanel
                    key={current.treeNode.id}
                    treeNode={current.treeNode}
                    graphNode={current.graphNode}
                    institutions={current.institutions}
                    creditTransferMonths={current.creditTransferMonths}
                    tab={tab}
                    onChooseUniAndCourse={() => {
                      close();
                      openUniversitiesCoursesPopup(current.treeNode.id);
                    }}
                  />
              )}
              {tab !== 'life' && (
                <ModalDoneFooter onClose={close}>
                  {stages.length > 1 && current && (
                    <>
                      <button type="button" className="course-details__step" disabled={currentIndex === 0} onClick={() => go(-1)}>
                        ← Previous
                      </button>
                      <button type="button" className="course-details__step" disabled={currentIndex === stages.length - 1} onClick={() => go(1)}>
                        Next →
                      </button>
                    </>
                  )}
                </ModalDoneFooter>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
