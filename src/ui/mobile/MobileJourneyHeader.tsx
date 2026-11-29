import { useCallback, useEffect, useRef, useState } from 'react';
import { useClickOutside } from '../../hooks/useClickOutside';
import { activePathwayChildId, chainFromTop, defaultPathwayLabel, ownPathwayCount, pathwayLabelFor, pathwayTopIds } from '../../graph/pathwayBranches';
import type { GraphIndex } from '../../graph/traversal';
import type { PathwayActions } from '../../hooks/useGraphState';
import { useSavedPathways } from '../../hooks/useSavedPathways';
import type { Pathway } from '../../types/pathway';
import { AskCounsellorMenu } from '../layout/AskCounsellorMenu';
import { PathwaySaveControl } from '../graph/PathwaySaveControl';
import { ShareMenu } from '../layout/ShareMenu';
import { CostSummaryButton } from '../graph/CostSummaryButton';
import { CourseDetailsButton } from '../graph/CourseDetailsButton';
import { AddPathwaySheet, ClosePathwaySheet } from './MobileSheets';
import { ASSIGNED_COUNSELLOR } from '../../data/assignedCounsellor';

const CLOSE_X = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);
const CHEVRON = (
  <svg className="m-switch__chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 9l6 6 6-6" />
  </svg>
);
const CHECK = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);
const PLUS = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);
const icon = (path: string) => (
  <svg
    width="17"
    height="17"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={path} />
  </svg>
);
const ICONS = {
  // A bold "i": the dot and the stem.
  info: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
      <path d="M12 7.2v.1M12 11v6.5" />
    </svg>
  ),
  // A university building: pediment, four columns, base.
  uni: icon('M3 9.5L12 4l9 5.5M5 10v8M9.7 10v8M14.3 10v8M19 10v8M3 20.5h18'),
  // One bold dollar sign, as text so it reads at a glance.
  dollars: <span className="m-tool__dollars" aria-hidden="true">$</span>,
  // A small table: header row, two rows, a column divider.
  table: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 9.5h18M3 14.75h18M10 4v16" />
    </svg>
  ),
};

type Tile = 'counsellor' | 'info' | 'cost' | 'compare';
const TILE_TRIGGER: Partial<Record<Tile, string>> = {
  info: '.course-details-trigger__button',
  cost: '.cost-summary-trigger__button',
};

/**
 * The pinned top of the mobile journey, one section: a pathway switcher on the left (a button with the pathway on show that drops
 * down a list of all of them, then + to add one and Save and Share as icons) and the Discover More icons in a row on the right for the pathway on show. "Uni, Course, Life" and Cost Summary are the
 * same buttons desktop uses, mounted out of sight and pressed by the icon; Ask Counsellor opens the counsellor panel through its own
 * `forceOpenNonce`; Save & Compare opens the saved-pathways list.
 */
export function MobileJourneyHeader({
  pathway,
  index,
  actions,
  workspace,
  onApply,
}: {
  pathway: Pathway;
  index: GraphIndex;
  actions: PathwayActions;
  workspace: 'student' | 'counsellor';
  onApply: () => void;
}) {
  const tops = pathwayTopIds(pathway);
  const active = activePathwayChildId(pathway);
  // A pathway being started has no tab in the app until its first stage exists; show it here straight away as the next "Pathway N".
  const pendingName = defaultPathwayLabel(ownPathwayCount(pathway) + 1);
  const activeName = active ? pathwayLabelFor(pathway, active) : pendingName;
  const copyTargetId = active ?? tops.at(-1) ?? null;
  const leafId = active ? (chainFromTop(pathway, active).at(-1)?.id ?? null) : null;
  // Like desktop, the pathway on show can always be closed, even the only one (the mock-up kept one, the app does not).
  const canClose = active !== null;

  const [sheet, setSheet] = useState<'add' | 'close' | null>(null);
  const [askNonce, setAskNonce] = useState(0);
  const [hint, setHint] = useState<string | null>(null);
  const { snapshots, setLibraryOpen } = useSavedPathways();

  // The pathway switcher: one button with the pathway on show, opening a short list of all of them.
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  useClickOutside(menuRef, menuOpen, closeMenu);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);
  const stagesLabel = (n: number) => (n === 1 ? '1 stage' : `${n} stages`);
  const entries: { id: string | null; name: string; sub: string; on: boolean }[] = [
    ...tops.map((id) => ({
      id,
      name: pathwayLabelFor(pathway, id),
      sub: stagesLabel(chainFromTop(pathway, id).length),
      on: id === active,
    })),
    ...(active === null ? [{ id: null, name: pendingName, sub: 'New, add its first stage', on: true }] : []),
  ];

  // The icon tiles press the real buttons kept out of sight below.
  const hostRef = useRef<HTMLDivElement | null>(null);
  const openTile = (tile: Tile) => () => {
    setHint(null);
    if (tile === 'compare') return setLibraryOpen(true);
    if (!leafId) return setHint('Add your first stage to unlock this.');
    if (tile === 'counsellor') return setAskNonce((n) => n + 1);
    const trigger = hostRef.current?.querySelector<HTMLButtonElement>(TILE_TRIGGER[tile] ?? '');
    if (!trigger || trigger.disabled) return setHint('Choose a university & course for each stage first.');
    trigger.click();
  };

  // Every Discover More item is a square icon (its name in the tooltip and for screen readers). Ask Counsellor is the counsellor's
  // photo, or a green "i" when there is no photo.
  const tiles: { id: Tile; label: string; icon: React.ReactNode; className: string }[] = [
    {
      id: 'counsellor',
      label: 'Ask Counsellor',
      icon: ASSIGNED_COUNSELLOR.photoUrl ? <img className="m-tool__photo" src={ASSIGNED_COUNSELLOR.photoUrl} alt="" /> : ICONS.info,
      className: 'm-tool--counsellor',
    },
    { id: 'info', label: 'Uni, Course, Life', icon: ICONS.uni, className: 'm-tool--info' },
    { id: 'cost', label: 'Cost Summary', icon: ICONS.dollars, className: 'm-tool--cost' },
    { id: 'compare', label: 'Save & Compare', icon: ICONS.table, className: 'm-tool--compare' },
  ];

  return (
    <>
      {/* One pinned section: the pathways on the left (+, Save and Share icons beside them) and the Discover More icons on the right. */}
      <div className="m-journey-header">
        <div className="m-pathbar">
          <div className="m-pathbar__switch" ref={menuRef}>
            <button
              type="button"
              className={`m-switch${menuOpen ? ' m-switch--open' : ''}`}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label={`${activeName}. Switch pathway`}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <span className="m-switch__name">{activeName}</span>
              {entries.length > 1 && (
                <span className="m-switch__count" aria-hidden="true">
                  {entries.findIndex((e) => e.on) + 1}/{entries.length}
                </span>
              )}
              {CHEVRON}
            </button>
            <button type="button" className="m-chip-add" aria-label="Add a pathway" title="Add a pathway" onClick={() => setSheet('add')}>
              {PLUS}
            </button>
            {active && (
              <div className="m-pathbar__actions">
                <PathwaySaveControl pathway={pathway} actions={actions} pathwayTopId={active} workspace={workspace} />
                <ShareMenu variant="inline" className="m-share" shareLabel="pathway" triggerTitle="Share this pathway" />
              </div>
            )}
            {menuOpen && (
              <div className="m-switch__menu" role="menu" aria-label="Your pathways">
                <div className="m-switch__head">Your pathways</div>
                {entries.map((e) => (
                  <button
                    key={e.id ?? 'new'}
                    type="button"
                    role="menuitemradio"
                    aria-checked={e.on}
                    className={`m-switch__item${e.on ? ' m-switch__item--on' : ''}`}
                    onClick={() => {
                      if (!e.on && e.id) actions.selectPathway(e.id);
                      setMenuOpen(false);
                    }}
                  >
                    <span className="m-switch__radio" aria-hidden="true">
                      {e.on && CHECK}
                    </span>
                    <span className="m-switch__text">
                      <span className="m-switch__label">{e.name}</span>
                      <span className="m-switch__sub">{e.sub}</span>
                    </span>
                  </button>
                ))}
                {(canClose || (active === null && tops.length > 0)) && (
                  <>
                    <div className="m-switch__divider" role="separator" />
                    <button
                      type="button"
                      role="menuitem"
                      className="m-switch__item m-switch__item--danger"
                      onClick={() => {
                        setMenuOpen(false);
                        if (canClose) return setSheet('close');
                        const back = tops.at(-1);
                        if (back) actions.selectPathway(back);
                      }}
                    >
                      <span className="m-switch__radio" aria-hidden="true">
                        {CLOSE_X}
                      </span>
                      <span className="m-switch__label">{canClose ? `Close ${activeName}` : `Cancel ${activeName}`}</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
          <div className="m-pathbar__tools" role="group" aria-label={`Discover more for ${activeName}`}>
            {tiles.map((t) => {
              // Save & Compare carries how many pathways are saved, like desktop's "Save & Compare (2)".
              const count = t.id === 'compare' ? snapshots.length : 0;
              const label = t.id === 'compare' ? `${t.label} (${snapshots.length} saved)` : t.label;
              return (
                <button key={t.id} type="button" className={`m-tool ${t.className}`} onClick={openTile(t.id)} aria-label={label} title={label}>
                  {t.icon}
                  {count > 0 && (
                    <span className="m-tool__count" aria-hidden="true">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {hint && (
            <div className="m-pathbar__hint" role="status">
              {hint}
            </div>
          )}
        </div>
      </div>

      {/* The real buttons behind the tiles, out of sight: they own the pop-ups. Only the end of the pathway on show has them. */}
      {leafId && (
        <div className="m-hidden-host" ref={hostRef} aria-hidden="true">
          <CourseDetailsButton treeNodeId={leafId} pathway={pathway} index={index} actions={actions} />
          <CostSummaryButton treeNodeId={leafId} pathway={pathway} index={index} actions={actions} />
          <AskCounsellorMenu
            variant="compact"
            tone="positive"
            label="Ask Counsellor"
            panelPosition="below-left"
            prefilledMessage={`Hi, could a counsellor check if my pathway "${activeName}" is workable?`}
            subject={`Please check my pathway: ${activeName}`}
            panelTitle="Ask a Counsellor"
            panelNote="Ask us any questions or let us check if your pathway is workable."
            onReadyToApplyClick={onApply}
            forceOpenNonce={askNonce}
          />
        </div>
      )}
      {!leafId && (
        <div className="m-hidden-host" aria-hidden="true">
          <AskCounsellorMenu
            variant="compact"
            tone="positive"
            label="Ask Counsellor"
            panelPosition="below-left"
            prefilledMessage="Hi, I'd like to speak with a counsellor about my pathway options."
            panelTitle="Ask a Counsellor"
            panelNote="Ask us any questions or let us check if your pathway is workable."
            onReadyToApplyClick={onApply}
            forceOpenNonce={askNonce}
          />
        </div>
      )}

      {sheet === 'add' && (
        <AddPathwaySheet
          copyLabel={copyTargetId ? `Copy ${pathwayLabelFor(pathway, copyTargetId)}` : 'Copy a pathway'}
          canCopy={copyTargetId !== null}
          onNew={() => {
            actions.selectPathway(null);
            setSheet(null);
          }}
          onCopy={() => {
            if (copyTargetId) actions.copyPathway(copyTargetId);
            setSheet(null);
          }}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'close' && active && (
        <ClosePathwaySheet
          name={activeName}
          onConfirm={() => {
            actions.removeBranch(active);
            setSheet(null);
          }}
          onClose={() => setSheet(null)}
        />
      )}
    </>
  );
}
